import { DataMaskingInterceptor } from '../../../../src/common/interceptors/data-masking.interceptor';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';
import { Reflector } from '@nestjs/core';

describe('DataMaskingInterceptor', () => {
  let interceptor: DataMaskingInterceptor;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    interceptor = new DataMaskingInterceptor(reflector);
  });

  const createMockExecutionContext = (handlerMetadata: any = {}, classMetadata: any = {}): ExecutionContext => {
    return {
      getHandler: () => handlerMetadata,
      getClass: () => classMetadata,
    } as unknown as ExecutionContext;
  };

  const createMockCallHandler = (data: any): CallHandler => {
    return {
      handle: () => of(data),
    };
  };

  describe('Phone number masking', () => {
    it('should mask phone number correctly: 13812345678 -> 138****5678', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ phone: '13812345678' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.phone).toBe('138****5678');
        done();
      });
    });

    it('should mask mobile field', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ mobile: '15912345678' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.mobile).toBe('159****5678');
        done();
      });
    });

    it('should mask contactPhone field', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ contactPhone: '18612345678' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.contactPhone).toBe('186****5678');
        done();
      });
    });
  });

  describe('Email masking', () => {
    it('should mask email correctly: john@example.com -> j***@example.com', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ email: 'john@example.com' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.email).toBe('j***@example.com');
        done();
      });
    });

    it('should mask long email addresses', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ email: 'verylongemailaddress@example.com' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.email).toBe('v***@example.com');
        done();
      });
    });
  });

  describe('ID Card masking', () => {
    it('should mask ID card: 110101199001011234 -> 110***********1234', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ idCard: '110101199001011234' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.idCard).toBe('110***********1234');
        done();
      });
    });

    it('should mask idNumber field', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ idNumber: '110101199001011234' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.idNumber).toBe('110***********1234');
        done();
      });
    });

    it('should handle short ID cards (< 10 chars)', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ idCard: '12345' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.idCard).toBe('***');
        done();
      });
    });
  });

  describe('Bank Card masking', () => {
    it('should mask bank card: 6222021234567890123 -> 6222 **** **** 0123', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ bankCard: '6222021234567890123' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.bankCard).toBe('6222 **** **** 0123');
        done();
      });
    });

    it('should mask accountNumber field', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ accountNumber: '6222021234567890123' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.accountNumber).toBe('6222 **** **** 0123');
        done();
      });
    });

    it('should handle short bank cards (< 8 digits)', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ bankCard: '1234567' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.bankCard).toBe('****');
        done();
      });
    });
  });

  describe('Password and sensitive fields masking', () => {
    it('should mask password field to ******', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ password: 'mySecretPassword123' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.password).toBe('******');
        done();
      });
    });

    it('should preserve token field for authentication responses', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.token).toBe('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
        done();
      });
    });

    it('should preserve accessToken field for authentication responses', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler({ accessToken: 'access-token-xyz-123' });

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.accessToken).toBe('access-token-xyz-123');
        done();
      });
    });
  });

  describe('Non-sensitive fields preservation', () => {
    it('should preserve non-sensitive string fields unchanged', (done) => {
      const data = { name: 'John Doe', age: 30, city: 'Beijing' };
      const context = createMockExecutionContext();
      const next = createMockCallHandler(data);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.name).toBe('John Doe');
        expect(result.age).toBe(30);
        expect(result.city).toBe('Beijing');
        done();
      });
    });

    it('should preserve numeric and boolean values unchanged', (done) => {
      const data = { count: 100, isActive: true, price: 99.99 };
      const context = createMockExecutionContext();
      const next = createMockCallHandler(data);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.count).toBe(100);
        expect(result.isActive).toBe(true);
        expect(result.price).toBe(99.99);
        done();
      });
    });
  });

  describe('Nested objects handling', () => {
    it('should recursively mask nested objects', (done) => {
      const data = {
        user: {
          name: 'John',
          phone: '13812345678',
          profile: {
            email: 'john@example.com',
            idCard: '110101199001011234',
          },
        },
      };
      const context = createMockExecutionContext();
      const next = createMockCallHandler(data);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.user.name).toBe('John');
        expect(result.user.phone).toBe('138****5678');
        expect(result.user.profile.email).toBe('j***@example.com');
        expect(result.user.profile.idCard).toBe('110***********1234');
        done();
      });
    });
  });

  describe('Arrays handling', () => {
    it('should mask arrays of objects', (done) => {
      const data = [
        { name: 'User1', phone: '13811111111' },
        { name: 'User2', phone: '13922222222' },
      ];
      const context = createMockExecutionContext();
      const next = createMockCallHandler(data);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result[0].name).toBe('User1');
        expect(result[0].phone).toBe('138****1111');
        expect(result[1].name).toBe('User2');
        expect(result[1].phone).toBe('139****2222');
        done();
      });
    });

    it('should handle arrays within objects', (done) => {
      const data = {
        users: [
          { name: 'Alice', email: 'alice@test.com' },
          { name: 'Bob', email: 'bob@test.com' },
        ],
      };
      const context = createMockExecutionContext();
      const next = createMockCallHandler(data);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.users[0].email).toBe('a***@test.com');
        expect(result.users[1].email).toBe('b***@test.com');
        done();
      });
    });
  });

  describe('Null/Undefined handling', () => {
    it('should return null for null input', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler(null);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result).toBeNull();
        done();
      });
    });

    it('should return undefined for undefined input', (done) => {
      const context = createMockExecutionContext();
      const next = createMockCallHandler(undefined);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result).toBeUndefined();
        done();
      });
    });
  });

  describe('Complex object masking', () => {
    it('should mask multiple sensitive fields in one object', (done) => {
      const data = {
        username: 'john_doe',
        phone: '13812345678',
        email: 'john@example.com',
        idCard: '110101199001011234',
        bankCard: '6222021234567890123',
        password: 'secret123',
        role: 'admin',
      };
      const context = createMockExecutionContext();
      const next = createMockCallHandler(data);

      interceptor.intercept(context, next).subscribe((result) => {
        expect(result.username).toBe('john_doe');
        expect(result.phone).toBe('138****5678');
        expect(result.email).toBe('j***@example.com');
        expect(result.idCard).toBe('110***********1234');
        expect(result.bankCard).toBe('6222 **** **** 0123');
        expect(result.password).toBe('******');
        expect(result.role).toBe('admin');
        done();
      });
    });
  });
});
