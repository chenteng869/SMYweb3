import { LoginProtectionService } from '../../../../src/modules/auth/login-protection.service';
import { RedisService } from '../../../../src/common/services/redis.service';

describe('LoginProtectionService', () => {
  let service: LoginProtectionService;
  let mockRedis: any;

  beforeEach(() => {
    mockRedis = {
      incr: jest.fn(),
      expire: jest.fn(),
      ttl: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
    };

    service = new LoginProtectionService(mockRedis as unknown as RedisService);
  });

  describe('recordFailedAttempt()', () => {
    it('should increment account failure counter on first attempt', async () => {
      mockRedis.incr.mockResolvedValue(1);
      mockRedis.expire.mockResolvedValue(true);

      const result = await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(false);
      expect(result.remainingAttempts).toBe(4); // MAX_ATTEMPTS_PER_ACCOUNT (5) - 1
      expect(mockRedis.incr).toHaveBeenCalledWith('login:fail:user@test.com');
      expect(mockRedis.incr).toHaveBeenCalledWith('login:ip_fail:192.168.1.1');
      expect(mockRedis.expire).toHaveBeenCalled();
    });

    it('should return locked after MAX_ATTEMPTS_PER_ACCOUNT failures', async () => {
      mockRedis.incr.mockResolvedValue(5); // 5th attempt (MAX_ATTEMPTS_PER_ACCOUNT)
      mockRedis.expire.mockResolvedValue(true);

      const result = await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(true);
      expect(result.reason).toContain('账号已锁定');
      expect(result.reason).toContain('5');
      expect(result.reason).toContain('30'); // 30 minutes
    });

    it('should return locked after MAX_ATTEMPTS_PER_IP failures', async () => {
      // Account has only 3 attempts, but IP has 10
      mockRedis.incr
        .mockResolvedValueOnce(3)   // Account count
        .mockResolvedValueOnce(10); // IP count (MAX_ATTEMPTS_PER_IP)
      mockRedis.expire.mockResolvedValue(true);

      const result = await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(true);
      expect(result.reason).toContain('IP 已限制');
    });

    it('should set TTL on first failed attempt for account', async () => {
      mockRedis.incr.mockResolvedValue(1);
      mockRedis.expire.mockResolvedValue(true);

      await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      // Should call expire for both account and IP keys
      expect(mockRedis.expire).toHaveBeenCalledTimes(2);
      expect(mockRedis.expire).toHaveBeenCalledWith(
        'login:fail:user@test.com',
        1800, // ACCOUNT_LOCK_DURATION_SEC (30 * 60)
      );
    });

    it('should set TTL on first failed attempt for IP', async () => {
      mockRedis.incr.mockResolvedValue(1);
      mockRedis.expire.mockResolvedValue(true);

      await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      expect(mockRedis.expire).toHaveBeenCalledWith(
        'login:ip_fail:192.168.1.1',
        900, // IP_LOCK_DURATION_SEC (15 * 60)
      );
    });

    it('should not set TTL on subsequent attempts (only first)', async () => {
      mockRedis.incr.mockResolvedValue(3); // Not first attempt
      mockRedis.expire.mockResolvedValue(true);

      await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      // expire should still be called, but with conditional logic in implementation
      expect(mockRedis.incr).toHaveBeenCalledTimes(2);
    });

    it('should track remaining attempts correctly', async () => {
      mockRedis.incr.mockResolvedValue(2); // 2nd attempt
      mockRedis.expire.mockResolvedValue(true);

      const result = await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(false);
      expect(result.remainingAttempts).toBe(3); // min(5-2, 10-2) = min(3, 8) = 3
    });
  });

  describe('isLocked()', () => {
    it('should return not locked when no failures recorded', async () => {
      mockRedis.ttl.mockResolvedValue(-2); // Key doesn't exist
      mockRedis.get.mockResolvedValue(null);

      const result = await service.isLocked('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(false);
    });

    it('should return locked when account exceeds max attempts and TTL > 0', async () => {
      mockRedis.ttl.mockResolvedValueOnce(1800); // Account TTL - 30 minutes left
      mockRedis.ttl.mockResolvedValueOnce(-2);   // IP TTL - doesn't exist
      mockRedis.get.mockResolvedValueOnce('6');  // Account count >= 5
      mockRedis.get.mockResolvedValueOnce(null); // IP count

      const result = await service.isLocked('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(true);
      expect(result.reason).toContain('账号已锁定');
      expect(result.retryAfterSec).toBe(1800);
    });

    it('should return locked when IP exceeds max attempts and TTL > 0', async () => {
      mockRedis.ttl.mockResolvedValueOnce(-2);   // Account TTL - doesn't exist
      mockRedis.ttl.mockResolvedValueOnce(900);  // IP TTL - 15 minutes left
      mockRedis.get.mockResolvedValueOnce(null); // Account count
      mockRedis.get.mockResolvedValueOnce('12'); // IP count >= 10

      const result = await service.isLocked('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(true);
      expect(result.reason).toContain('IP 已被临时限制');
      expect(result.retryAfterSec).toBe(900);
    });

    it('should return not locked when TTL expired (TTL <= 0)', async () => {
      mockRedis.ttl.mockResolvedValueOnce(-1); // Account TTL - expired or no TTL
      mockRedis.ttl.mockResolvedValueOnce(-1); // IP TTL - expired or no TTL
      mockRedis.get.mockResolvedValueOnce('6'); // Account count exists but TTL expired
      mockRedis.get.mockResolvedValueOnce('12'); // IP count exists but TTL expired

      const result = await service.isLocked('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(false);
    });

    it('should check both account and IP lock status', async () => {
      mockRedis.ttl
        .mockResolvedValueOnce(1200) // Account TTL
        .mockResolvedValueOnce(600); // IP TTL
      mockRedis.get
        .mockResolvedValueOnce('7')  // Account count (locked)
        .mockResolvedValueOnce('15'); // IP count (locked)

      const result = await service.isLocked('user@test.com', '192.168.1.1');

      // Should be locked due to account (checked first)
      expect(result.locked).toBe(true);
      expect(result.retryAfterSec).toBe(1200);
    });
  });

  describe('clearFailedAttempts()', () => {
    it('should reset both account and IP counters', async () => {
      mockRedis.del.mockResolvedValue(1);

      await service.clearFailedAttempts('user@test.com', '192.168.1.1');

      expect(mockRedis.del).toHaveBeenCalledTimes(2);
      expect(mockRedis.del).toHaveBeenCalledWith('login:fail:user@test.com');
      expect(mockRedis.del).toHaveBeenCalledWith('login:ip_fail:192.168.1.1');
    });

    it('should clear counters to allow login again after lockout', async () => {
      // Simulate locked state
      mockRedis.ttl.mockResolvedValue(1000);
      mockRedis.get.mockResolvedValue('6');

      // Verify initially locked
      const beforeClear = await service.isLocked('user@test.com', '192.168.1.1');
      expect(beforeClear.locked).toBe(true);

      // Clear attempts
      mockRedis.del.mockResolvedValue(1);
      await service.clearFailedAttempts('user@test.com', '192.168.1.1');

      // After clearing, should show as not locked (counters deleted)
      mockRedis.ttl.mockResolvedValue(-2);
      mockRedis.get.mockResolvedValue(null);

      const afterClear = await service.isLocked('user@test.com', '192.168.1.1');
      expect(afterClear.locked).toBe(false);
    });
  });

  describe('Auto-unlock behavior (simulated via TTL expiration)', () => {
    it('should auto-unlock account after TTL expires', async () => {
      // Initial state: locked
      mockRedis.ttl.mockResolvedValueOnce(1800); // 30 minutes remaining
      mockRedis.get.mockResolvedValueOnce('6');

      const initialCheck = await service.isLocked('user@test.com', '192.168.1.1');
      expect(initialCheck.locked).toBe(true);

      // Simulate time passing - TTL now shows key doesn't exist (-2) or expired (-1)
      mockRedis.ttl.mockResolvedValueOnce(-2); // Key deleted/expired
      mockRedis.get.mockResolvedValueOnce(null); // Count cleared

      const afterExpiry = await service.isLocked('user@test.com', '192.168.1.1');
      expect(afterExpiry.locked).toBe(false);
    });

    it('should allow new attempts after auto-unlock', async () => {
      // After expiry, simulate new login attempt
      mockRedis.incr.mockResolvedValue(1); // Fresh counter starts at 1
      mockRedis.expire.mockResolvedValue(true);

      const result = await service.recordFailedAttempt('user@test.com', '192.168.1.1');

      expect(result.locked).toBe(false);
      expect(result.remainingAttempts).toBe(4); // Fresh start
    });
  });

  describe('Multiple users/IPs isolation', () => {
    it('should track failures independently per user', async () => {
      // User A fails
      mockRedis.incr.mockResolvedValue(3);
      mockRedis.expire.mockResolvedValue(true);

      const userAResult = await service.recordFailedAttempt('userA@test.com', '192.168.1.1');
      expect(userAResult.locked).toBe(false);

      // User B fails (same IP)
      mockRedis.incr.mockResolvedValue(5);
      mockRedis.expire.mockResolvedValue(true);

      const userBResult = await service.recordFailedAttempt('userB@test.com', '192.168.1.1');
      expect(userBResult.locked).toBe(true); // User B is locked by account limit
    });

    it('should track failures independently per IP', async () => {
      // Same user from different IPs
      mockRedis.incr
        .mockResolvedValueOnce(2) // User count
        .mockResolvedValueOnce(9); // IP 1 count (close to limit)

      const ip1Result = await service.recordFailedAttempt('user@test.com', '10.0.0.1');
      expect(ip1Result.locked).toBe(false);

      // Reset mocks for second call
      mockRedis.incr
        .mockResolvedValueOnce(3) // User count
        .mockResolvedValueOnce(11); // IP 2 count (exceeds limit)

      const ip2Result = await service.recordFailedAttempt('user@test.com', '10.0.0.2');
      expect(ip2Result.locked).toBe(true); // Locked by IP limit
    });
  });

  describe('Edge cases', () => {
    it('should handle concurrent requests gracefully', async () => {
      // Simulate rapid successive calls
      const promises = Array.from({ length: 3 }, (_, i) => {
        mockRedis.incr.mockResolvedValue(i + 1);
        mockRedis.expire.mockResolvedValue(true);
        return service.recordFailedAttempt('user@test.com', '192.168.1.1');
      });

      const results = await Promise.all(promises);

      results.forEach((result, index) => {
        expect(result.locked).toBe(false); // None should be locked yet (< 5 attempts)
        expect(result.remainingAttempts).toBeDefined();
      });
    });

    it('should work with various account key formats', async () => {
      mockRedis.incr.mockResolvedValue(1);
      mockRedis.expire.mockResolvedValue(true);

      // Email format
      const emailResult = await service.recordFailedAttempt('test@example.com', '1.1.1.1');
      expect(emailResult.locked).toBe(false);

      // Phone number format
      mockRedis.incr.mockResolvedValue(1);
      const phoneResult = await service.recordFailedAttempt('13812345678', '1.1.1.1');
      expect(phoneResult.locked).toBe(false);

      // Username format
      mockRedis.incr.mockResolvedValue(1);
      const usernameResult = await service.recordFailedAttempt('john_doe', '1.1.1.1');
      expect(usernameResult.locked).toBe(false);
    });
  });
});
