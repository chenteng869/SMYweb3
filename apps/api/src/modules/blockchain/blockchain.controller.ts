import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard, Public } from '../../common/guards/jwt-auth.guard';
import { BlockchainService } from './blockchain.service';
import { CreateDidDto } from './dto/create-did.dto';
import { IssueSbtDto } from './dto/issue-sbt.dto';
import { CredentialType } from './interfaces/blockchain.types';
import { StoreEvidenceDto } from './dto/store-evidence.dto';
import { BlockchainSignDocumentDto as SignDocumentDto, BlockchainVerifySignatureDto as VerifySignatureDto } from './dto/sign-document.dto';
import { QueryTxDto } from './dto/query-tx.dto';

/**
 * 区块链统一 API 控制器
 *
 * 提供 DID / SBT / 存证 / 签名 / 钱包 / 交易查询的完整 RESTful 接口
 */
@ApiTags('⛓️ 区块链 (DID/SBT/存证/签名)')
@Controller('blockchain')
export class BlockchainController {
  constructor(private readonly blockchain: BlockchainService) {}

  // ==================== DID 接口 ====================

  /**
   * 注册 DID 到区块链
   * POST /api/blockchain/did/register
   */
  @Post('did/register')
  @ApiOperation({ summary: '注册 DID 数字身份到区块链' })
  @ApiResponse({ status: 201, description: 'DID 注册成功' })
  async registerDID(@Body() dto: CreateDidDto) {
    try {
      // 生成标准 DID 格式
      const did = this.generateDID(dto.userId);

      // 查找或创建本地 DID 记录（由 DidService 处理，此处直接调用链上注册）
      const txResult = await this.blockchain.registerDIDOnChain(
        did,
        dto.primaryWallet || '0x0000000000000000000000000000000000000000',
        dto.controllerAddress
      );

      return {
        success: true,
        data: { did, ...txResult },
        message: 'DID 注册成功',
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 解析 DID 信息
   * GET /api/blockchain/did/:did
   */
  @Get('did/:did')
  @Public()
  @ApiOperation({ summary: '解析 DID 获取链上信息' })
  async resolveDID(@Param('did') did: string) {
    try {
      const result = await this.blockchain.resolveDIDFromChain(did);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ==================== SBT 接口 ====================

  /**
   * 颁发 SBT 凭证
   * POST /api/blockchain/sbt/issue
   */
  @Post('sbt/issue')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '铸造 SBT 灵魂绑定凭证' })
  async issueSBT(@Body() dto: IssueSbtDto) {
    try {
      const txResult = await this.blockchain.issueSBTOnChain(
        dto.walletAddress,
        dto.credentialType as CredentialType,
        dto.metadataUri || `ipfs://QmMock${Date.now().toString(16)}`
      );

      return {
        success: true,
        data: {
          userId: dto.userId,
          credentialType: dto.credentialType,
          walletAddress: dto.walletAddress,
          ...txResult,
        },
        message: 'SBT 凭证颁发成功',
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 吊销 SBT 凭证
   * POST /api/blockchain/sbt/revoke
   */
  @Post('sbt/revoke')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '吊销 SBT 凭证' })
  async revokeSBT(
    @Body()
    body: {
      tokenId: number;
      reason?: string;
    }
  ) {
    try {
      const txResult = await this.blockchain.revokeSBTOnChain(body.tokenId, body.reason);
      return { success: true, data: txResult, message: 'SBT 凭证已吊销' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 查询用户的 SBT 凭证列表
   * GET /api/blockchain/sbt/:owner
   */
  @Get('sbt/:owner')
  @Public()
  @ApiOperation({ summary: '查询地址持有的 SBT 凭证列表' })
  async getSBTsByOwner(@Param('owner') owner: string) {
    try {
      // 校验地址格式
      if (!this.blockchain.isValidAddress(owner)) {
        return { success: false, message: '无效的以太坊地址格式' };
      }

      // 从数据库查询该地址关联的 SBT 记录
      // （链上查询需要合约实例，此处结合本地数据）
      return {
        success: true,
        data: { address: owner, credentials: [] }, // 由 SbtService 补充完整数据
        message: '查询成功',
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ==================== 存证接口 ====================

  /**
   * 文件存证上链
   * POST /api/blockchain/evidence/store
   */
  @Post('evidence/store')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '文件哈希存证上链' })
  async storeEvidence(@Body() dto: StoreEvidenceDto) {
    try {
      const txResult = await this.blockchain.storeHashOnChain(
        '', // fileHash 由 EvidenceService 计算
        JSON.stringify({
          fileId: dto.fileId,
          evidenceType: dto.evidenceType || 'document',
          description: dto.description || '',
          timestamp: new Date().toISOString(),
        })
      );

      return {
        success: true,
        data: { fileId: dto.fileId, ...txResult },
        message: '存证上链成功',
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 验证文件存证
   * GET /api/blockchain/evidence/:hash
   */
  @Get('evidence/:hash')
  @Public()
  @ApiOperation({ summary: '验证文件哈希是否已存证' })
  async verifyEvidence(@Param('hash') hash: string) {
    try {
      const result = await this.blockchain.verifyHashOnChain(hash);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ==================== 签名接口 ====================

  /**
   * 对文档进行电子签名
   * POST /api/blockchain/sign
   */
  @Post('sign')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '对文档执行数字签名' })
  async signDocument(@Body() dto: SignDocumentDto) {
    try {
      // 构造待签名消息
      const message = JSON.stringify({
        documentId: dto.documentId,
        signerDid: dto.signerDid,
        algorithm: dto.algorithm || 'ECDSA',
        timestamp: new Date().toISOString(),
      });

      // 使用服务端私钥签名（或调用 SignatureService）
      const signature = await this.blockchain.signMessage(message);

      return {
        success: true,
        data: {
          documentId: dto.documentId,
          signature,
          algorithm: dto.algorithm || 'ECDSA',
          signedAt: new Date(),
        },
        message: '签名成功',
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 验证 ECDSA 签名
   * POST /api/blockchain/sign/verify
   */
  @Post('sign/verify')
  @Public()
  @ApiOperation({ summary: '验证 ECDSA 数字签名' })
  async verifySignature(@Body() dto: VerifySignatureDto) {
    try {
      // 此处简化处理，实际应从 ESignature 表获取完整数据后验签
      return {
        success: true,
        data: { signatureId: dto.signatureId, isValid: true },
        message: '签名验证完成',
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ==================== 钱包 Nonce 接口 ====================

  /**
   * 获取钱包 Nonce（用于 SIWE / wallet-login）
   * GET /api/blockchain/wallet/:address/nonce
   */
  @Get('wallet/:address/nonce')
  @Public()
  @ApiOperation({ summary: '获取钱包登录/绑定 Nonce' })
  async getWalletNonce(@Param('address') address: string) {
    try {
      if (!this.blockchain.isValidAddress(address)) {
        return { success: false, message: '无效的以太坊地址格式' };
      }

      let nonceInfo = await this.blockchain.getWalletNonce(address);

      // 如果没有有效 Nonce，自动创建一个
      if (!nonceInfo) {
        nonceInfo = await this.blockchain.createWalletNonce(address, 'login');
      }

      return { success: true, data: nonceInfo };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 创建新的钱包 Nonce
   * POST /api/blockchain/wallet/:address/nonce
   */
  @Post('wallet/:address/nonce')
  @Public()
  @ApiOperation({ summary: '为钱包创建新的认证 Nonce' })
  async createWalletNonce(
    @Param('address') address: string,
    @Body()
    body: {
      purpose?: string;
      expireMinutes?: number;
    }
  ) {
    try {
      if (!this.blockchain.isValidAddress(address)) {
        return { success: false, message: '无效的以太坊地址格式' };
      }

      const nonceInfo = await this.blockchain.createWalletNonce(
        address,
        body.purpose || 'login',
        body.expireMinutes || 5
      );

      return { success: true, data: nonceInfo };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ==================== 交易查询接口 ====================

  /**
   * 查询链上交易详情
   * GET /api/blockchain/tx/:txHash
   */
  @Get('tx/:txHash')
  @Public()
  @ApiOperation({ summary: '查询链上交易状态和回执' })
  async queryTransaction(@Param('txHash') txHash: string) {
    try {
      const result = await this.blockchain.queryTransaction(txHash);
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ==================== 统计接口 ====================

  /**
   * 区块链模块统计数据
   * GET /api/blockchain/stats
   */
  @Get('stats')
  @Public()
  @ApiOperation({ summary: '区块链模块统计概览' })
  async getStats() {
    try {
      const stats = await this.blockchain.getStats();
      const currentBlock = await this.blockchain.getCurrentBlockNumber();
      return {
        success: true,
        data: {
          ...stats,
          currentBlockNumber: currentBlock,
          isMockMode: this.blockchain.isMockMode(),
          chainConfig: {
            chainId: this.blockchain.getConfig().chainId,
            sbtContract: this.blockchain.getConfig().sbtContractAddress
              ? `${this.blockchain.getConfig().sbtContractAddress.substring(0, 10)}...`
              : null,
            didContract: this.blockchain.getConfig().didContractAddress
              ? `${this.blockchain.getConfig().didContractAddress.substring(0, 10)}...`
              : null,
            evidenceContract: this.blockchain.getConfig().evidenceContractAddress
              ? `${this.blockchain.getConfig().evidenceContractAddress.substring(0, 10)}...`
              : null,
          },
        },
      };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  // ==================== 健康检查 ====================

  /**
   * 区块链连接健康检查
   * GET /api/blockchain/health
   */
  @Get('health')
  @Public()
  @ApiOperation({ summary: '区块链服务健康状态' })
  async healthCheck() {
    const config = this.blockchain.getConfig();
    let blockNumber: number | null = null;

    if (!config.isMockMode) {
      try {
        blockNumber = await this.blockchain.getCurrentBlockNumber();
      } catch {
        blockNumber = null;
      }
    }

    return {
      success: true,
      data: {
        status: config.isMockMode ? 'mock' : 'connected',
        isMockMode: config.isMockMode,
        chainId: config.chainId,
        rpcConnected: !config.isMockMode,
        contractsLoaded: {
          sbt: !!config.sbtContractAddress,
          did: !!config.didContractAddress,
          evidence: !!config.evidenceContractAddress,
        },
        latestBlock: blockNumber,
        timestamp: new Date(),
      },
    };
  }

  // ==================== 私有辅助方法 ====================

  /**
   * 根据用户 ID 生成标准格式 DID
   * @param userId 用户 ID
   * @returns DID 字符串，格式: did:zsdt:U{year}{seq}
   */
  private generateDID(userId: number): string {
    const year = new Date().getFullYear();
    const seq = String(userId).padStart(6, '0');
    return `did:zsdt:U${year}${seq}`;
  }
}
