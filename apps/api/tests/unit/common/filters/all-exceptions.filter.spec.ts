import { AllExceptionsFilter } from '../../../../src/common/filters/all-exceptions.filter';
import { HttpException, HttpStatus, ArgumentsHost } from '@nestjs/common';
import { BusinessException } from '../../../../src/common/exceptions/business.exception';

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;

  beforeEach(() => {
    filter = new AllExceptionsFilter();
  });

  const createMockArgumentsHost = (requestOverrides: Record<string, any> = {}): ArgumentsHost => {
    const mockRequest: any = {
      method: 'GET',
      url: '/api/v1/test',
      originalUrl: '/api/v1/test',
      headers: {},
      requestId: 'test-request-123',
      ...requestOverrides,
    };

    const mockResponse: any = {
      statusCode: 200,
      _jsonData: null,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(data: any) {
        this._jsonData = data;
        return this;
      },
    };

    return {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
        getResponse: () => mockResponse,
      }),
    } as unknown as ArgumentsHost;
  };

  describe('HttpException handling', () => {
    it('should handle HttpException with string response correctly', () => {
      const exception = new HttpException('Not Found', HttpStatus.NOT_FOUND);
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.NOT_FOUND);
      expect(response._jsonData.success).toBe(false);
      expect(response._jsonData.code).toBe('HTTP_404');
      expect(response._jsonData.message).toBe('Not Found');
      expect(response._jsonData.requestId).toBe('test-request-123');
    });

    it('should handle HttpException with object response', () => {
      const exception = new HttpException(
        { message: 'Bad Request', code: 'BAD_REQUEST_ERROR' },
        HttpStatus.BAD_REQUEST,
      );
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.BAD_REQUEST);
      expect(response._jsonData.code).toBe('BAD_REQUEST_ERROR');
      expect(response._jsonData.message).toBe('Bad Request');
    });

    it('should handle ValidationPipe error array', () => {
      const exception = new HttpException(
        { message: ['Field is required', 'Email must be valid'] },
        HttpStatus.BAD_REQUEST,
      );
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.BAD_REQUEST);
      expect(response._jsonData.message).toBe('Field is required');
      expect(response._jsonData.details).toEqual(['Field is required', 'Email must be valid']);
    });
  });

  describe('BusinessException handling', () => {
    it('should handle BusinessException with custom code and details', () => {
      const exception = new BusinessException(
        'USER_NOT_FOUND',
        '用户不存在',
        HttpStatus.NOT_FOUND,
        { userId: 123 },
      );
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.NOT_FOUND);
      expect(response._jsonData.code).toBe('USER_NOT_FOUND');
      expect(response._jsonData.message).toBe('用户不存在');
      expect(response._jsonData.details).toEqual({ userId: 123 });
      expect(response._jsonData.success).toBe(false);
    });

    it('should handle BusinessException without details', () => {
      const exception = new BusinessException(
        'BALANCE_INSUFFICIENT',
        '余额不足',
        HttpStatus.BAD_REQUEST,
      );
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.BAD_REQUEST);
      expect(response._jsonData.code).toBe('BALANCE_INSUFFICIENT');
      expect(response._jsonData.details).toBeUndefined();
    });
  });

  describe('Unknown Error handling', () => {
    it('should handle generic Error in development mode', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const exception = new Error('Something went wrong');
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(response._jsonData.code).toBe('INTERNAL_ERROR');
      expect(response._jsonData.message).toBe('Something went wrong');

      process.env.NODE_ENV = originalEnv;
    });

    it('should hide error details in production mode', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const exception = new Error('Sensitive internal error');
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(response._jsonData.code).toBe('INTERNAL_ERROR');
      expect(response._jsonData.message).toBe('服务器内部错误');

      process.env.NODE_ENV = originalEnv;
    });

    it('should handle Prisma QueryFailedError', () => {
      const exception = new Error('Database query failed') as Error & { name: string };
      exception.name = 'QueryFailedError';
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response.statusCode).toBe(HttpStatus.BAD_REQUEST);
      expect(response._jsonData.code).toBe('DATABASE_ERROR');
      expect(response._jsonData.message).toBe('数据操作失败');
    });
  });

  describe('Request ID inclusion', () => {
    it('should include requestId from request object', () => {
      const exception = new HttpException('Test', HttpStatus.OK);
      const host = createMockArgumentsHost({
        requestId: 'custom-request-id-456',
      });

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response._jsonData.requestId).toBe('custom-request-id-456');
    });

    it('should fallback to x-request-id header when requestId not set', () => {
      const exception = new HttpException('Test', HttpStatus.OK);
      const host = createMockArgumentsHost({
        requestId: undefined,
        headers: { 'x-request-id': 'header-request-id' },
      });

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response._jsonData.requestId).toBe('header-request-id');
    });

    it('should use default "-" when no request ID available', () => {
      const exception = new HttpException('Test', HttpStatus.OK);
      const host = createMockArgumentsHost({
        requestId: undefined,
        headers: {},
      });

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response._jsonData.requestId).toBe('-');
    });
  });

  describe('Response structure', () => {
    it('should include timestamp in ISO format', () => {
      const exception = new HttpException('Test', HttpStatus.OK);
      const host = createMockArgumentsHost();

      const beforeCatch = new Date().toISOString();
      filter.catch(exception, host);
      const afterCatch = new Date().toISOString();

      const response = host.switchToHttp().getResponse<any>();
      expect(response._jsonData.timestamp).toBeDefined();
      expect(response._jsonData.timestamp >= beforeCatch).toBe(true);
      expect(response._jsonData.timestamp <= afterCatch).toBe(true);
    });

    it('should include path from request URL', () => {
      const exception = new HttpException('Test', HttpStatus.OK);
      const host = createMockArgumentsHost({
        url: '/api/v1/users/123',
        originalUrl: '/api/v1/users/123',
      });

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response._jsonData.path).toBe('/api/v1/users/123');
    });

    it('should always set success to false', () => {
      const exception = new HttpException('Test', HttpStatus.OK);
      const host = createMockArgumentsHost();

      filter.catch(exception, host);

      const response = host.switchToHttp().getResponse<any>();
      expect(response._jsonData.success).toBe(false);
    });
  });
});
