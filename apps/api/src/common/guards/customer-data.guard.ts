import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';

/**
 * 客户数据隔离守卫 (Customer Data Guard)
 *
 * 功能：
 * 1. 管理员角色(admin/operator/auditor) → 放行，可看到全部数据
 * 2. 客户角色(customer/individual/enterprise_admin) → 注入 userId/companyId 过滤条件
 * 3. 其他角色 → 拒绝访问
 *
 * 使用方式：在 Controller 或 Method 级别添加 @UseGuards(CustomerDataGuard)
 */
@Injectable()
export class CustomerDataGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // 未认证用户拒绝
    if (!user) {
      return false;
    }

    // 管理员 / 运营人员 / 审计员 — 放行（可访问全部数据）
    if (user.role === 'admin' || user.role === 'operator' || user.role === 'auditor') {
      return true;
    }

    // 客户角色 — 注入数据过滤条件
    if (
      user.role === 'customer' ||
      user.role === 'individual' ||
      user.role === 'enterprise_admin'
    ) {
      // 在 query 中注入 userId，Service 层自动读取并过滤
      request.query._customerId = user.id;

      // 如果有关联公司，也注入 companyId
      if (user.companyId) {
        request.query._companyId = user.companyId;
      }

      return true;
    }

    // 其他未知角色 — 拒绝
    return false;
  }
}
