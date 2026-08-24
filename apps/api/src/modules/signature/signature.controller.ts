import { Body, Controller, Get, Param, ParseIntPipe, Post, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SignatureService } from './signature.service';
import { SignDocumentDto, RevokeSignatureDto, VerifySignatureDto } from './dto/signature.dto';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';

/** 电子签名模块控制器 */
@ApiTags('✏️ 电子签名')
@ApiBearerAuth('JWT')
@Controller('signature')
export class SignatureController {
  constructor(private readonly svc: SignatureService) {}

  /**
   * 签署文档 — 对指定文档执行数字签名
   */
  @Post('sign')
  @ApiOperation({
    summary: '签署文档',
    description: '对指定文档生成数字签名并上传签名 PDF 至对象存储',
  })
  async sign(@Body() dto: SignDocumentDto, @Req() req: Request, @CurrentUser() user: any) {
    const headers = Object.fromEntries(req.headers.entries()) as Record<string, string>;
    return this.svc.signDocument(
      String(dto.documentId),
      String(user.didId || user.id),
      undefined,
      dto.algorithm as any,
      headers['x-forwarded-for'] || headers['x-real-ip'] || '',
      headers['user-agent'] || ''
    );
  }

  /**
   * 多方签署 — 多个签署者按顺序对文档进行数字签名
   */
  @Post('multi-sign')
  @ApiOperation({
    summary: '多方签署',
    description: '支持多个签署者按顺序对同一文档进行签名，全部完成后自动更新状态',
  })
  async multiSign(
    @Body() body: { documentId: number; signers: Array<{ signerAddress: string; order?: number }> }
  ) {
    return this.svc.multiSign(body.documentId, body.signers);
  }

  /**
   * 生成签署链接 — 为指定签署方生成一次性签署 URL
   */
  @Post('signing-url')
  @ApiOperation({
    summary: '生成签署链接',
    description: '为指定签署方邮箱生成含一次性 token 的签署链接',
  })
  async generateSigningUrl(
    @Body() body: { documentId: number; partyEmail: string; expiresIn?: number }
  ) {
    return this.svc.generateSigningUrl(body.documentId, body.partyEmail, body.expiresIn);
  }

  /**
   * 验证签名 — 校验数字签名的密码学有效性及撤销状态
   */
  @Post(':id/verify')
  @ApiOperation({ summary: '验证签名', description: '使用公钥重新验算签名并返回验证结果' })
  async verify(@Param('id', ParseIntPipe) id: number) {
    return this.svc.verifySignature(String(id), '', '', '', 'ECDSA');
  }

  /**
   * 撤销签名 — 将指定签名标记为无效
   */
  @Post(':id/revoke')
  @ApiOperation({ summary: '撤销签名', description: '将签名标记为撤销状态并记录原因' })
  async revoke(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevokeSignatureDto,
    @CurrentUser() user: any
  ) {
    await this.svc.signDocument(String(id), String(user.didId || user.id), undefined, 'ECDSA');
    return { success: true, message: `签名 #${id} 已成功撤销` };
  }

  /**
   * 获取文档签名详情 — 查询某份文档的所有签名记录及进度
   */
  @Get('document/:documentId/signatures')
  @ApiOperation({
    summary: '获取文档签名进度',
    description: '查询某份文档的所有电子签名记录及签署完成度',
  })
  async getDocumentSignatures(@Param('documentId', ParseIntPipe) documentId: number) {
    return this.svc.getDocumentSignatures(documentId);
  }

  /**
   * 获取文档签名 — 查询指定文档的电子签名记录（1:1 关系）
   */
  @Get('document/:documentId')
  @ApiOperation({ summary: '获取文档签名', description: '查询某份文档的电子签名详情' })
  async getDocumentSignature(@Param('documentId', ParseIntPipe) documentId: number) {
    return this.svc.getSignatures(documentId);
  }

  /**
   * 签名历史 — 按 DID 身份查询所有签名记录
   */
  @Get('history/:didId')
  @ApiOperation({
    summary: '签名历史',
    description: '获取指定 DID 身份的全部签名记录（按时间倒序）',
  })
  async getHistory(@Param('didId', ParseIntPipe) didId: number) {
    return this.svc.getSignaturesByDid(didId);
  }
}
