import { LedgerService } from '../../../../src/modules/ledger/ledger.service';
import { PrismaService } from '../../../../src/common/prisma.service';
import { BadRequestException } from '@nestjs/common';

describe('LedgerService', () => {
  let service: LedgerService;
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      $transaction: jest.fn((fn) => fn({
        ledgerEntry: {
          findUnique: jest.fn(),
          create: jest.fn(),
        },
        walletBalance: {
          findUnique: jest.fn(),
          upsert: jest.fn(),
          update: jest.fn(),
        },
      })),
      ledgerEntry: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      walletBalance: {
        findUnique: jest.fn(),
      },
    };

    service = new LedgerService(prismaMock as unknown as PrismaService);
  });

  describe('credit()', () => {
    it('should create credit entry and increase balance atomically', async () => {
      const mockEntry = { id: 'entry-1', userId: 1, direction: 'CREDIT', amount: '100.00' };
      const mockBalance = { id: 'balance-1', available: '100.00', frozen: '0', version: 1 };

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue(mockEntry),
          },
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(null),
            upsert: jest.fn().mockResolvedValue(mockBalance),
          },
        };
        return fn(tx);
      });

      const result = await service.credit({
        userId: 1,
        amount: '100.00',
        type: 'deposit',
        refType: 'payment',
        refId: 'pay-1',
        idempotencyKey: 'credit-test-1',
      });

      expect(result.entryId).toBe('entry-1');
      expect(result.newBalance).toBe('100.00');
    });

    it('should throw DUPLICATE_LEDGER_ENTRY for duplicate idempotency key', async () => {
      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue({ id: 'existing-entry' }),
            create: jest.fn(),
          },
          walletBalance: {
            findUnique: jest.fn(),
            upsert: jest.fn(),
          },
        };
        return fn(tx);
      });

      await expect(
        service.credit({
          userId: 1,
          amount: '100.00',
          type: 'deposit',
          refType: 'payment',
          refId: 'pay-1',
          idempotencyKey: 'duplicate-key',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('debit()', () => {
    it('should check balance before deducting', async () => {
      const mockBalance = { id: 'balance-1', available: '200.00', frozen: '0', version: 1 };
      const mockEntry = { id: 'debit-1', direction: 'DEBIT', amount: '50.00' };
      const updatedBalance = { ...mockBalance, available: '150.00', version: 2 };

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue(mockEntry),
          },
          walletBalance: {
            findUnique: jest.fn()
              .mockResolvedValueOnce(mockBalance)
              .mockResolvedValueOnce(mockBalance),
            update: jest.fn().mockResolvedValue(updatedBalance),
          },
        };
        return fn(tx);
      });

      const result = await service.debit({
        userId: 1,
        amount: '50.00',
        type: 'payment',
        refType: 'order',
        refId: 'order-1',
        idempotencyKey: 'debit-test-1',
      });

      expect(result.entryId).toBe('debit-1');
      expect(result.newBalance).toBe('150.00');
    });

    it('should throw INSUFFICIENT_BALANCE when not enough funds', async () => {
      const mockBalance = { id: 'balance-1', available: '30.00', frozen: '0', version: 1 };

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue(null),
          },
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(mockBalance),
          },
        };
        return fn(tx);
      });

      await expect(
        service.debit({
          userId: 1,
          amount: '50.00',
          type: 'payment',
          refType: 'order',
          refId: 'order-1',
          idempotencyKey: 'insufficient-test',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw WALLET_NOT_FOUND when no balance exists', async () => {
      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue(null),
          },
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(null),
          },
        };
        return fn(tx);
      });

      await expect(
        service.debit({
          userId: 999,
          amount: '50.00',
          type: 'payment',
          refType: 'order',
          refId: 'order-1',
          idempotencyKey: 'no-wallet-test',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should prevent duplicate debit entries via idempotency key', async () => {
      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue({ id: 'existing-debit' }),
          },
          walletBalance: {
            findUnique: jest.fn(),
          },
        };
        return fn(tx);
      });

      await expect(
        service.debit({
          userId: 1,
          amount: '50.00',
          type: 'payment',
          refType: 'order',
          refId: 'order-1',
          idempotencyKey: 'duplicate-debit-key',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('freeze()', () => {
    it('should move amount from available to frozen', async () => {
      const mockBalance = { id: 'balance-1', available: '200.00', frozen: '0', version: 1 };

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(mockBalance),
            update: jest.fn().mockResolvedValue({
              ...mockBalance,
              available: '150.00',
              frozen: '50.00',
              version: 2,
            }),
          },
          ledgerEntry: {
            create: jest.fn().mockResolvedValue({ id: 'freeze-entry' }),
          },
        };
        await fn(tx);
        return;
      });

      await expect(
        service.freeze({
          userId: 1,
          amount: '50.00',
          refType: 'order',
          refId: 'order-1',
          idempotencyKey: 'freeze-test-1',
        }),
      ).resolves.toBeUndefined();
    });

    it('should throw INSUFFICIENT_BALANCE when freezing more than available', async () => {
      const mockBalance = { id: 'balance-1', available: '30.00', frozen: '0', version: 1 };

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(mockBalance),
          },
          ledgerEntry: {
            create: jest.fn(),
          },
        };
        return fn(tx);
      });

      await expect(
        service.freeze({
          userId: 1,
          amount: '50.00',
          refType: 'order',
          refId: 'order-1',
          idempotencyKey: 'freeze-insufficient',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('unfreeze()', () => {
    it('should reverse freeze operation - move from frozen to available', async () => {
      const mockBalance = { id: 'balance-1', available: '150.00', frozen: '50.00', version: 1 };

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(mockBalance),
            update: jest.fn().mockResolvedValue({
              ...mockBalance,
              available: '200.00',
              frozen: '0',
              version: 2,
            }),
          },
          ledgerEntry: {
            create: jest.fn().mockResolvedValue({ id: 'unfreeze-entry' }),
          },
        };
        await fn(tx);
        return;
      });

      await expect(
        service.unfreeze({
          userId: 1,
          amount: '50.00',
          refType: 'order',
          refId: 'order-1',
          idempotencyKey: 'unfreeze-test-1',
        }),
      ).resolves.toBeUndefined();
    });

    it('should throw INSUFFICIENT_FROZEN when unfreezing more than frozen', async () => {
      const mockBalance = { id: 'balance-1', available: '150.00', frozen: '20.00', version: 1 };

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(mockBalance),
          },
          ledgerEntry: {
            create: jest.fn(),
          },
        };
        return fn(tx);
      });

      await expect(
        service.unfreeze({
          userId: 1,
          amount: '50.00',
          refType: 'order',
          refId: 'order-1',
          idempotencyKey: 'unfreeze-excess',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('reverse()', () => {
    it('should create opposite-direction entry for CREDIT reversal', async () => {
      const originalEntry = {
        id: 'original-1',
        userId: 1,
        direction: 'CREDIT',
        amount: '100.00',
        currency: 'USD',
      };
      const mockBalance = { id: 'balance-1', available: '200.00', frozen: '0', version: 1 };

      prismaMock.ledgerEntry.findUnique.mockResolvedValue(originalEntry);

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            create: jest.fn().mockResolvedValue({ id: 'reverse-entry' }),
          },
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(mockBalance),
            update: jest.fn().mockResolvedValue({
              ...mockBalance,
              available: '100.00',
              version: 2,
            }),
          },
        };
        await fn(tx);
        return;
      });

      await expect(service.reverse('original-1', 'User request')).resolves.toBeUndefined();
    });

    it('should create opposite-direction entry for DEBIT reversal', async () => {
      const originalEntry = {
        id: 'original-2',
        userId: 1,
        direction: 'DEBIT',
        amount: '50.00',
        currency: 'USD',
      };
      const mockBalance = { id: 'balance-1', available: '100.00', frozen: '0', version: 1 };

      prismaMock.ledgerEntry.findUnique.mockResolvedValue(originalEntry);

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            create: jest.fn().mockResolvedValue({ id: 'reverse-entry-2' }),
          },
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(mockBalance),
            update: jest.fn().mockResolvedValue({
              ...mockBalance,
              available: '150.00',
              version: 2,
            }),
          },
        };
        await fn(tx);
        return;
      });

      await expect(service.reverse('original-2', 'Payment cancelled')).resolves.toBeUndefined();
    });

    it('should throw ENTRY_NOT_FOUND when original entry does not exist', async () => {
      prismaMock.ledgerEntry.findUnique.mockResolvedValue(null);

      await expect(service.reverse('non-existent', 'Test reason')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getBalance()', () => {
    it('should return available + frozen + total balance', async () => {
      const mockBalance = {
        available: '150.00',
        frozen: '50.00',
        currency: 'USD',
      };

      prismaMock.walletBalance.findUnique.mockResolvedValue(mockBalance);

      const result = await service.getBalance(1, 'USD');

      expect(result).toEqual({
        available: '150.00',
        frozen: '50.00',
        total: '200.00',
      });
    });

    it('should return null when no balance exists', async () => {
      prismaMock.walletBalance.findUnique.mockResolvedValue(null);

      const result = await service.getBalance(999, 'USD');

      expect(result).toBeNull();
    });

    it('should use USD as default currency', async () => {
      const mockBalance = { available: '100.00', frozen: '0' };
      prismaMock.walletBalance.findUnique.mockResolvedValue(mockBalance);

      await service.getBalance(1);

      expect(prismaMock.walletBalance.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_currency: { userId: 1, currency: 'USD' } },
        }),
      );
    });
  });

  describe('idempotencyKey validation', () => {
    it('should reject duplicate credit with same idempotency key', async () => {
      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue({ id: 'existing' }),
          },
          walletBalance: {
            upsert: jest.fn(),
          },
        };
        return fn(tx);
      });

      await expect(
        service.credit({
          userId: 1,
          amount: '100.00',
          type: 'deposit',
          refType: 'test',
          refId: 'ref-1',
          idempotencyKey: 'same-key',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow different operations with different idempotency keys', async () => {
      let callCount = 0;

      (prismaMock.$transaction as jest.Mock).mockImplementation(async (fn) => {
        callCount++;
        const tx = {
          ledgerEntry: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({ id: `entry-${callCount}` }),
          },
          walletBalance: {
            findUnique: jest.fn().mockResolvedValue(
              callCount === 1 ? null : { available: '100.00', version: 1 },
            ),
            upsert: jest.fn().mockResolvedValue({ available: '100.00', version: 1 }),
            update: jest.fn().mockResolvedValue({ available: '50.00', version: 2 }),
          },
        };
        return fn(tx);
      });

      const creditResult = await service.credit({
        userId: 1,
        amount: '100.00',
        type: 'deposit',
        refType: 'test',
        refId: 'ref-1',
        idempotencyKey: 'unique-credit-key',
      });

      const debitResult = await service.debit({
        userId: 1,
        amount: '50.00',
        type: 'payment',
        refType: 'order',
        refId: 'order-1',
        idempotencyKey: 'unique-debit-key',
      });

      expect(creditResult.entryId).toBeDefined();
      expect(debitResult.entryId).toBeDefined();
      expect(callCount).toBe(2);
    });
  });
});
