import { Test, TestingModule } from '@nestjs/testing';

/**
 * 快速构建测试模块的工具函数
 */
export async function createTestingModule(metadata: any): Promise<TestingModule> {
  return Test.createTestingModule({
    ...metadata,
  }).compile();
}

/**
 * Mock Prisma Service for unit tests
 */
export const mockPrismaService = {
  $transaction: jest.fn((fn) => fn({})),
  user: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  company: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  ledgerEntry: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  walletBalance: {
    findUnique: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
  },
  paymentOrder: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  paymentWebhook: {
    findUnique: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
  },
};

/**
 * Mock Redis Service for unit tests
 */
export const mockRedisService = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  expire: jest.fn(),
  ttl: jest.fn(),
  incr: jest.fn(),
  decr: jest.fn(),
  raw: {
    setex: jest.fn(),
    get: jest.fn(),
    del: jest.fn(),
    ping: jest.fn(),
  },
};

/**
 * 创建模拟的 HTTP 请求对象
 */
export function createMockRequest(overrides: Record<string, any> = {}): any {
  return {
    method: 'GET',
    url: '/api/v1/test',
    originalUrl: '/api/v1/test',
    headers: {},
    requestId: 'test-request-id',
    ...overrides,
  };
}

/**
 * 创建模拟的 HTTP 响应对象
 */
export function createMockResponse(): any {
  const res: any = {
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
  return res;
}

/**
 * 创建模拟的 ExecutionContext
 */
export function createMockExecutionContext(
  requestOverrides?: Record<string, any>,
  handlerMetadata?: Record<string, any>,
  classMetadata?: Record<string, any>,
): any {
  const request = createMockRequest(requestOverrides);

  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => createMockResponse(),
    }),
    getHandler: () => (handlerMetadata ? handlerMetadata : {}),
    getClass: () => (classMetadata ? classMetadata : {}),
  };
}
