import { IpGuard } from '../../../../src/common/guards/ip.guard';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ForbiddenException } from '@nestjs/common';

describe('IpGuard', () => {
  let guard: IpGuard;
  let configService: ConfigService;
  let reflector: Reflector;

  beforeEach(() => {
    configService = new ConfigService();
    reflector = new Reflector();

    // Mock ConfigService.get to return values from process.env
    jest.spyOn(configService, 'get').mockImplementation((key: string, defaultValue?: any) => {
      const envKey = key as string;
      return process.env[envKey] ?? defaultValue;
    });

    guard = new IpGuard(configService, reflector);
  });

  const createMockExecutionContext = (overrides: Record<string, any> = {}): any => {
    const mockRequest: any = {
      ip: '192.168.1.100',
      headers: {},
      route: { path: '/api/v1/test' },
      url: '/api/v1/test',
      socket: { remoteAddress: '192.168.1.100' },
      ...overrides.request,
    };

    return {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
        getResponse: () => ({})
      }),
      getHandler: () => overrides.handler || {},
      getClass: () => overrides.class || {},
    };
  };

  describe('Whitelist handling', () => {
    it('should allow request when whitelist is empty (*)', () => {
      process.env.ADMIN_IP_WHITELIST = '*';
      
      const context = createMockExecutionContext({
        request: { ip: '1.2.3.4' }
      });
      
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should allow request when ADMIN_IP_WHITELIST is not set', () => {
      delete process.env.ADMIN_IP_WHITELIST;
      
      const context = createMockExecutionContext({
        request: { ip: '1.2.3.4' }
      });
      
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should block IP not in whitelist when configured in production', () => {
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_IP_WHITELIST = '10.0.0.1,10.0.0.2';

      // Create a new guard instance to pick up the new config
      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: {
          ip: '192.168.1.100',
          route: { path: '/api/v1/admin/users' },
          url: '/api/v1/admin/users'
        }
      });

      expect(() => testGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should allow IP in whitelist when configured', () => {
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_IP_WHITELIST = '10.0.0.1,192.168.1.100';

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: {
          ip: '192.168.1.100',
          route: { path: '/api/v1/admin/users' },
          url: '/api/v1/admin/users'
        }
      });

      expect(testGuard.canActivate(context)).toBe(true);
    });
  });

  describe('Public routes (@Public decorator)', () => {
    it('should skip @Public() decorated routes', () => {
      const mockHandler = { [Symbol.for('metadata')]: { isPublic: true } };
      const mockClass = {};
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      
      const context = createMockExecutionContext({
        handler: mockHandler,
        class: mockClass,
        request: { ip: 'banned-ip' }
      });
      
      process.env.IP_BLACKLIST = 'banned-ip';
      
      expect(guard.canActivate(context)).toBe(true);
    });
  });

  describe('Blacklist handling', () => {
    it('should block blacklisted IPs', () => {
      process.env.IP_BLACKLIST = '1.1.1.1,2.2.2.2';

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: { ip: '1.1.1.1' }
      });

      expect(() => testGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should block second blacklisted IP', () => {
      process.env.IP_BLACKLIST = '1.1.1.1,2.2.2.2';

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: { ip: '2.2.2.2' }
      });

      expect(() => testGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should allow non-blacklisted IPs', () => {
      process.env.IP_BLACKLIST = '1.1.1.1,2.2.2.2';

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: { ip: '3.3.3.3' }
      });

      expect(testGuard.canActivate(context)).toBe(true);
    });
  });

  describe('Webhook IP handling', () => {
    it('should check webhook endpoints with separate whitelist', () => {
      process.env.PAYMENT_WEBHOOK_IPS = '4.4.4.4,5.5.5.5';

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: {
          ip: '6.6.6.6',
          route: { path: '/api/v1/payments/webhook/stripe' },
          url: '/api/v1/payments/webhook/stripe'
        }
      });

      expect(() => testGuard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should allow webhook requests from whitelisted IPs', () => {
      process.env.PAYMENT_WEBHOOK_IPS = '4.4.4.4,5.5.5.5';

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: {
          ip: '4.4.4.4',
          route: { path: '/api/v1/payment/callback' },
          url: '/api/v1/payment/callback'
        }
      });

      expect(testGuard.canActivate(context)).toBe(true);
    });

    it('should not enforce webhook whitelist when PAYMENT_WEBHOOK_IPS is empty', () => {
      delete process.env.PAYMENT_WEBHOOK_IPS;

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: {
          ip: 'any-ip',
          route: { path: '/api/v1/webhook/test' },
          url: '/api/v1/webhook/test'
        }
      });

      expect(testGuard.canActivate(context)).toBe(true);
    });
  });

  describe('Admin path detection', () => {
    it('should detect /admin paths as admin paths', () => {
      const context = createMockExecutionContext({
        request: {
          ip: '10.0.0.1',
          route: { path: '/api/v1/admin/settings' },
          url: '/api/v1/admin/settings'
        }
      });
      
      // Should apply admin whitelist logic
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_IP_WHITELIST = '10.0.0.1';
      
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should detect /system paths as admin paths', () => {
      const context = createMockExecutionContext({
        request: {
          ip: '10.0.0.1',
          route: { path: '/api/system/health' },
          url: '/api/system/health'
        }
      });
      
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_IP_WHITELIST = '10.0.0.1';
      
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should detect /security paths as admin paths', () => {
      const context = createMockExecutionContext({
        request: {
          ip: '10.0.0.1',
          route: { path: '/security/audit' },
          url: '/security/audit'
        }
      });
      
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_IP_WHITELIST = '10.0.0.1';
      
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should only enforce admin whitelist in production mode', () => {
      process.env.NODE_ENV = 'development';
      process.env.ADMIN_IP_WHITELIST = '10.0.0.1';
      
      const context = createMockExecutionContext({
        request: {
          ip: 'unauthorized-ip',
          route: { path: '/api/v1/admin/users' },
          url: '/api/v1/admin/users'
        }
      });
      
      // In non-production, should still allow even if IP is not in whitelist
      expect(guard.canActivate(context)).toBe(true);
    });
  });

  describe('IP extraction', () => {
    it('should extract IP from x-forwarded-for header', () => {
      process.env.ADMIN_IP_WHITELIST = '203.0.113.50';
      
      const context = createMockExecutionContext({
        request: {
          ip: '192.168.1.1',
          headers: { 'x-forwarded-for': '203.0.113.50, 10.0.0.1' },
          route: { path: '/api/v1/admin/test' },
          url: '/api/v1/admin/test'
        }
      });
      
      process.env.NODE_ENV = 'production';
      
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should fallback to request.ip when no x-forwarded-for header', () => {
      process.env.ADMIN_IP_WHITELIST = '10.0.0.5';
      
      const context = createMockExecutionContext({
        request: {
          ip: '10.0.0.5',
          headers: {},
          route: { path: '/api/v1/admin/test' },
          url: '/api/v1/admin/test'
        }
      });
      
      process.env.NODE_ENV = 'production';
      
      expect(guard.canActivate(context)).toBe(true);
    });
  });

  describe('Priority order', () => {
    it('should prioritize blacklist over whitelist', () => {
      process.env.ADMIN_IP_WHITELIST = '5.5.5.5';
      process.env.IP_BLACKLIST = '5.5.5.5';

      const testGuard = new IpGuard(configService, reflector);

      const context = createMockExecutionContext({
        request: { ip: '5.5.5.5' }
      });

      // Blacklist should take priority - should throw ForbiddenException
      expect(() => testGuard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  afterEach(() => {
    // Clean up environment variables
    delete process.env.ADMIN_IP_WHITELIST;
    delete process.env.IP_BLACKLIST;
    delete process.env.PAYMENT_WEBHOOK_IPS;
    delete process.env.NODE_ENV;
    
    jest.restoreAllMocks();
  });
});
