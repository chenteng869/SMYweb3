import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SbtService } from './sbt.service';
import { JwtAuthGuard, Public, CurrentUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('🎫 SBT 凭证')
@Controller('did/sbt')
export class SbtController {
  constructor(private svc: SbtService) {}

  @UseGuards(JwtAuthGuard)
  @Post('issue')
  @ApiOperation({ summary: '签发SBT凭证' })
  async issue(
    @Body()
    body: {
      userId: number;
      didId: number;
      walletAddress: string;
      credentialType: string;
      credentialLevel?: string;
      issuedBy?: number;
    },
    @CurrentUser('userId') currentUserId: number
  ) {
    return {
      success: true,
      data: await this.svc.issueCredential(
        body.userId || currentUserId,
        body.credentialType as any,
        body.credentialLevel || 'standard',
        undefined,
        body.issuedBy
      ),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/revoke')
  @ApiOperation({ summary: '撤销SBT凭证' })
  async revoke(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { reason?: string; revokedBy?: number },
    @CurrentUser('userId') userId: number
  ) {
    return {
      success: true,
      data: await this.svc.revokeCredential(id, body.reason, body.revokedBy || userId),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('list')
  @ApiOperation({ summary: '查询SBT列表' })
  async list(@Query() query: any, @CurrentUser('userId') userId: number) {
    return { success: true, data: await this.svc.listCredentials(query.userId || userId) };
  }

  @Public()
  @Get('types')
  @ApiOperation({ summary: '获取SBT类型列表' })
  async types() {
    return { success: true, data: await this.svc.getTypes() };
  }

  @Public()
  @Get('verify/:tokenId')
  @ApiOperation({ summary: '按tokenId验证凭证' })
  async verifyByToken(@Param('tokenId') tokenId: string) {
    return { success: true, data: await this.svc.verifyCredentialByToken(tokenId) };
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/verify')
  @ApiOperation({ summary: '验证凭证（含链上验证）' })
  async verify(@Param('id', ParseIntPipe) id: number, @Body() body?: { verifyOnChain?: boolean }) {
    return {
      success: true,
      data: await this.svc.verifyCredential(id, body?.verifyOnChain ?? true),
    };
  }
}
