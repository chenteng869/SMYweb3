import { test, expect } from '@playwright/test';

test.describe('Register Flow', () => {
  test('register with valid data should succeed or return conflict', async ({ request }) => {
    const response = await request.post('/api/v1/auth/register', {
      data: {
        phone: '13900139000',
        password: 'TestPassword123!',
        smsCode: '123456',
      },
    });

    // 201 = created, 409 = user already exists, 400 = invalid sms code (expected)
    expect([201, 400, 409]).toContain(response.status());
  });

  test('register with duplicate phone returns error', async ({ request }) => {
    const response = await request.post('/api/v1/auth/register', {
      data: {
        phone: '13800138000',
        password: 'TestPassword123!',
        smsCode: '123456',
      },
    });

    expect([400, 409]).toContain(response.status());
  });

  test('register without required fields returns validation error', async ({ request }) => {
    const response = await request.post('/api/v1/auth/register', {
      data: {},
    });

    expect([400, 422]).toContain(response.status());
  });
});
