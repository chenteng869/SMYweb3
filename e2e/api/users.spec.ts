import { test, expect } from '@playwright/test';

test.describe('User API (Authenticated)', () => {
  let authToken: string;

  test.beforeAll(async ({ request }) => {
    // Try to login - may fail if no test user exists
    const response = await request.post('/api/v1/auth/login', {
      data: { phone: '13800138000', password: 'TestPassword123!' },
    });
    if (response.status() === 200) {
      const body = await response.json();
      authToken = body.data.accessToken;
    }
  });

  test('get current user profile requires authentication', async ({ request }) => {
    const response = await request.get('/api/v1/users/me', {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    });

    if (!authToken) {
      expect(response.status()).toBe(401);
    } else {
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
    }
  });

  test('update user profile validates input', async ({ request }) => {
    const response = await request.put('/api/v1/users/profile', {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      data: {
        nickname: '', // Empty nickname should fail validation
      },
    });

    expect([400, 401, 422]).toContain(response.status());
  });
});
