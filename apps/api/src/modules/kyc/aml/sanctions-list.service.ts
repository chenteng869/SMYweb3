import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma.service';

/**
 * 制裁名单同步与匹配服务
 *
 * 数据源（均为公开、免费、无需 API Key）：
 * - OFAC SDN List: https://sanctionslistservice.ofac.treas.gov（美国财政部）
 * - UN Security Council Consolidated List: https://scsanctions.un.org（联合国安理会）
 *
 * 注意：这两个是免费公开名单，能覆盖大部分基础合规需求，但不等同于商业级
 * 制裁筛查服务（如 Refinitiv World-Check、ComplyAdvantage）——那些额外覆盖
 * EU/UK 名单、PEP 库、负面新闻，且有更强的模糊匹配算法。生产环境建议把这里
 * 的免费名单作为第一道免费门槛，视业务规模再升级到付费供应商。
 */

const OFAC_SDN_CSV_URL =
  'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV';
const UN_CONSOLIDATED_XML_URL = 'https://scsanctions.un.org/resources/xml/en/consolidated.xml';

export interface SanctionsMatch {
  source: string;
  name: string;
  program: string | null;
  country: string | null;
  matchType: 'exact' | 'fuzzy';
  similarity: number; // 0-1
}

@Injectable()
export class SanctionsListService {
  private readonly logger = new Logger(SanctionsListService.name);

  constructor(private prisma: PrismaService) {}

  /** 姓名标准化：大写、去除标点和多余空格，用于匹配 */
  normalizeName(name: string): string {
    return name
      .toUpperCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '') // 去掉重音符号
      .replace(/[^A-Z0-9一-龥]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  /**
   * 姓名匹配：先做规范化精确匹配，再做基于编辑距离的模糊匹配兜底。
   * 数据量级（OFAC ~1.7万条 + UN ~1万条）不适合每次全表算编辑距离，
   * 先用 SQL LIKE 粗筛候选集（取姓名中最长的词做前缀/包含过滤），
   * 再在候选集里精算相似度。
   */
  async matchName(rawName: string, threshold = 0.85): Promise<SanctionsMatch[]> {
    const normalized = this.normalizeName(rawName);
    if (!normalized) return [];

    const tokens = normalized.split(' ').filter((t) => t.length >= 3);
    if (tokens.length === 0) return [];

    // 精确匹配
    const exact = await this.prisma.sanctionsEntity.findMany({
      where: { nameNormalized: normalized },
      take: 20,
    });
    if (exact.length > 0) {
      return exact.map((e) => ({
        source: e.source,
        name: e.name,
        program: e.program,
        country: e.country,
        matchType: 'exact' as const,
        similarity: 1,
      }));
    }

    // 用最长的 token 做粗筛候选集（避免全表扫描算编辑距离）
    const longestToken = tokens.reduce((a, b) => (b.length > a.length ? b : a));
    const candidates = await this.prisma.sanctionsEntity.findMany({
      where: { nameNormalized: { contains: longestToken } },
      take: 200,
    });

    const matches: SanctionsMatch[] = [];
    for (const c of candidates) {
      const similarity = this.nameSimilarity(normalized, c.nameNormalized);
      if (similarity >= threshold) {
        matches.push({
          source: c.source,
          name: c.name,
          program: c.program,
          country: c.country,
          matchType: 'fuzzy',
          similarity,
        });
      }
    }
    return matches.sort((a, b) => b.similarity - a.similarity).slice(0, 10);
  }

  /** 基于 Levenshtein 编辑距离的归一化相似度（0-1，1为完全一致） */
  private nameSimilarity(a: string, b: string): number {
    if (a === b) return 1;
    const maxLen = Math.max(a.length, b.length);
    if (maxLen === 0) return 1;
    const dist = this.levenshtein(a, b);
    return 1 - dist / maxLen;
  }

  private levenshtein(a: string, b: string): number {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    let prev = new Array(n + 1);
    let curr = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      curr[0] = i;
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      [prev, curr] = [curr, prev];
    }
    return prev[n];
  }

  // ==================== 同步任务 ====================

  async syncAll(): Promise<{ ofac: number; un: number }> {
    const [ofac, un] = await Promise.all([
      this.syncOfacSdn().catch((e) => {
        this.logger.error(`OFAC 同步失败: ${e.message}`);
        return 0;
      }),
      this.syncUnConsolidated().catch((e) => {
        this.logger.error(`UN 同步失败: ${e.message}`);
        return 0;
      }),
    ]);
    return { ofac, un };
  }

  async syncOfacSdn(): Promise<number> {
    const log = await this.prisma.sanctionsSyncLog.create({
      data: { source: 'OFAC_SDN', status: 'running' },
    });
    try {
      this.logger.log('[syncOfacSdn] 开始下载 OFAC SDN 名单...');
      const res = await fetch(OFAC_SDN_CSV_URL, { signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const rows = this.parseOfacCsv(text);
      this.logger.log(`[syncOfacSdn] 解析出 ${rows.length} 条记录，开始批量入库...`);

      // 整份名单全量替换：先清空该来源的旧记录，再批量插入，比逐条 upsert 快一到两个数量级
      // （19000+ 条逐条 upsert 实测跑不完，容易被后续的代码热更新/进程重启打断）
      await this.prisma.sanctionsEntity.deleteMany({ where: { source: 'OFAC_SDN' } });

      const data = rows.map((row) => ({
        source: 'OFAC_SDN',
        externalId: row.entNum,
        name: row.name,
        nameNormalized: this.normalizeName(row.name),
        entityType: row.sdnType,
        program: row.program,
        remarks: row.remarks,
      }));

      const batchSize = 2000;
      let count = 0;
      for (let i = 0; i < data.length; i += batchSize) {
        const batch = data.slice(i, i + batchSize);
        // 注意：SQLite provider 下 Prisma createMany 不支持 skipDuplicates；
        // 前面已经 deleteMany 清空了该 source 的旧数据，不会有唯一键冲突，不需要它
        await this.prisma.sanctionsEntity.createMany({ data: batch });
        count += batch.length;
        this.logger.log(`[syncOfacSdn] 已入库 ${count}/${data.length}`);
      }

      await this.prisma.sanctionsSyncLog.update({
        where: { id: log.id },
        data: { status: 'success', recordCount: count, finishedAt: new Date() },
      });
      this.logger.log(`[syncOfacSdn] 完成，共同步 ${count} 条`);
      return count;
    } catch (error) {
      await this.prisma.sanctionsSyncLog.update({
        where: { id: log.id },
        data: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : String(error),
          finishedAt: new Date(),
        },
      });
      throw error;
    }
  }

  async syncUnConsolidated(): Promise<number> {
    const log = await this.prisma.sanctionsSyncLog.create({
      data: { source: 'UN_CONSOLIDATED', status: 'running' },
    });
    try {
      this.logger.log('[syncUnConsolidated] 开始下载 UN Consolidated 名单...');
      const res = await fetch(UN_CONSOLIDATED_XML_URL, { signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      const rows = this.parseUnXml(xml);
      this.logger.log(`[syncUnConsolidated] 解析出 ${rows.length} 条记录，开始批量入库...`);

      await this.prisma.sanctionsEntity.deleteMany({ where: { source: 'UN_CONSOLIDATED' } });

      const data = rows.map((row) => ({
        source: 'UN_CONSOLIDATED',
        externalId: row.dataId,
        name: row.name,
        nameNormalized: this.normalizeName(row.name),
        entityType: row.entityType,
        program: row.program,
        country: row.country,
      }));

      const batchSize = 2000;
      let count = 0;
      for (let i = 0; i < data.length; i += batchSize) {
        const batch = data.slice(i, i + batchSize);
        // 注意：SQLite provider 下 Prisma createMany 不支持 skipDuplicates；
        // 前面已经 deleteMany 清空了该 source 的旧数据，不会有唯一键冲突，不需要它
        await this.prisma.sanctionsEntity.createMany({ data: batch });
        count += batch.length;
      }

      await this.prisma.sanctionsSyncLog.update({
        where: { id: log.id },
        data: { status: 'success', recordCount: count, finishedAt: new Date() },
      });
      this.logger.log(`[syncUnConsolidated] 完成，共同步 ${count} 条`);
      return count;
    } catch (error) {
      await this.prisma.sanctionsSyncLog.update({
        where: { id: log.id },
        data: {
          status: 'failed',
          errorMessage: error instanceof Error ? error.message : String(error),
          finishedAt: new Date(),
        },
      });
      throw error;
    }
  }

  async getLastSyncStatus() {
    const [ofac, un] = await Promise.all([
      this.prisma.sanctionsSyncLog.findFirst({
        where: { source: 'OFAC_SDN' },
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.sanctionsSyncLog.findFirst({
        where: { source: 'UN_CONSOLIDATED' },
        orderBy: { startedAt: 'desc' },
      }),
    ]);
    const total = await this.prisma.sanctionsEntity.count();
    return { ofac, un, totalEntities: total };
  }

  // ==================== 解析器 ====================

  /**
   * OFAC SDN.CSV 是无表头的标准 CSV（字段带双引号，内部引号用 "" 转义），
   * 列顺序固定：ent_num, SDN_Name, SDN_Type, Program, Title, Call_Sign,
   * Vess_type, Tonnage, GRT, Vess_flag, Vess_owner, Remarks
   */
  private parseOfacCsv(
    text: string
  ): Array<{ entNum: string; name: string; sdnType: string; program: string; remarks: string }> {
    const rows: Array<{
      entNum: string;
      name: string;
      sdnType: string;
      program: string;
      remarks: string;
    }> = [];
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      const fields = this.parseCsvLine(line);
      if (fields.length < 4) continue;
      const [entNum, name, sdnType, program, , , , , , , , remarks] = fields;
      if (!entNum || !name) continue;
      rows.push({
        entNum: entNum.trim(),
        name: name.trim(),
        sdnType: (sdnType || '').replace(/^-0-\s*$/, '').trim(),
        program: (program || '').replace(/^-0-\s*$/, '').trim(),
        remarks: (remarks || '').replace(/^-0-\s*$/, '').trim(),
      });
    }
    return rows;
  }

  /** 简单的带引号 CSV 单行解析（支持 "" 转义引号） */
  private parseCsvLine(line: string): string[] {
    const fields: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cur += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          fields.push(cur);
          cur = '';
        } else {
          cur += ch;
        }
      }
    }
    fields.push(cur);
    return fields;
  }

  /**
   * UN Consolidated XML：轻量正则提取（schema 固定），覆盖 INDIVIDUALS 和 ENTITIES 两段。
   * 个人姓名由 FIRST_NAME + SECOND_NAME(+THIRD_NAME) 拼接；机构直接取 FIRST_NAME。
   */
  private parseUnXml(
    xml: string
  ): Array<{ dataId: string; name: string; entityType: string; program: string; country: string }> {
    const rows: Array<{
      dataId: string;
      name: string;
      entityType: string;
      program: string;
      country: string;
    }> = [];

    const extractBlocks = (source: string, tag: string): string[] => {
      const re = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'g');
      const out: string[] = [];
      let m;
      while ((m = re.exec(source)) !== null) out.push(m[1]);
      return out;
    };
    const extractTag = (block: string, tag: string): string => {
      const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
      return m ? this.decodeXmlEntities(m[1]).trim() : '';
    };

    for (const block of extractBlocks(xml, 'INDIVIDUAL')) {
      const dataId = extractTag(block, 'DATAID');
      const first = extractTag(block, 'FIRST_NAME');
      const second = extractTag(block, 'SECOND_NAME');
      const third = extractTag(block, 'THIRD_NAME');
      const name = [first, second, third].filter(Boolean).join(' ');
      if (!dataId || !name) continue;
      rows.push({
        dataId,
        name,
        entityType: 'Individual',
        program: extractTag(block, 'UN_LIST_TYPE'),
        country: extractTag(block, 'NATIONALITY') || extractTag(block, 'COUNTRY_OF_BIRTH'),
      });
    }

    for (const block of extractBlocks(xml, 'ENTITY')) {
      const dataId = extractTag(block, 'DATAID');
      const name = extractTag(block, 'FIRST_NAME') || extractTag(block, 'NAME_ORIGINAL_SCRIPT');
      if (!dataId || !name) continue;
      rows.push({
        dataId,
        name,
        entityType: 'Entity',
        program: extractTag(block, 'UN_LIST_TYPE'),
        country: '',
      });
    }

    return rows;
  }

  private decodeXmlEntities(s: string): string {
    return s
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  }
}
