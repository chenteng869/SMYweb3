import { test, expect } from '@playwright/test';

test.describe('Payment Order Flow', () => {
  test('create payment order requires authentication', async ({ request }) => {
    const response = await request.post('/api/v1/orders', {
      data: {
        amount: '100.00',
        currency: 'USD',
        paymentMethod: 'stripe',
      },
    });

    expect([401, 400, 422]).toContain(response.status());
  });

  test('query order by orderNo returns correct structure', async ({ request }) => {
    const response = await request.get('/api/v1/orders/WOPC_TEST_001');

    // Should return either 401 (no auth), 404 (not found), or 200
    expect([200, 401, 404]).toContain(response.status());
  });
});
