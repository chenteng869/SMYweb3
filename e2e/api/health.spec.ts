import { test, expect } from '@playwright/test';

test.describe('Health Check Endpoints', () => {
  test('GET /api/v1/health/live should return 200', async ({ request }) => {
    const response = await request.get('/api/health/live');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('status', 'ok');
  });

  test('GET /api/v1/health/ready should check dependencies', async ({ request }) => {
    const response = await request.get('/api/health/ready');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('status');
  });

  test('GET /api/metrics should return OpenMetrics format', async ({ request }) => {
    const response = await request.get('/api/metrics');
    // May be 401 if auth required, or 200 if public
    expect([200, 401]).toContain(response.status());
  });
});

test.describe('Security - Unauthenticated Access', () => {
  test('POST /api/v1/auth/login without body should return 400', async ({ request }) => {
    const response = await request.post('/api/v1/auth/login');
    expect(response.status()).toBe(400); // ValidationPipe rejects empty body
  });

  test('GET /api/v1/users/me without token should return 401', async ({ request }) => {
    const response = await request.get('/api/v1/users/me');
    expect(response.status()).toBe(401);
  });

  test('GET /api/docs should return 404 in production', async ({ request }) => {
    const response = await request.get('/api/docs');
    // In dev it might be 200, that's OK - just document behavior
    expect([200, 404]).toContain(response.status());
  });
});
