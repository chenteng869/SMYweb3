import { APIRequestContext, expect } from '@playwright/test';
import type { FullConfig } from '@playwright/test';

let apiContext: APIRequestContext;

export async function APIHelper(config: FullConfig) {
  apiContext = await config.request.newContext({
    baseURL: 'http://localhost:3001',
    extraHTTPHeaders: {
      'Content-Type': 'application/json',
    },
  });
}

// Helper methods for authenticated requests
async function loginAndGetToken(phone: string, password: string): Promise<string> {
  const response = await apiContext.post('/api/v1/auth/login', {
    data: { phone, password },
  });
  const body = await response.json();
  expect(body).toHaveProperty('data.accessToken');
  return body.data.accessToken;
}

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export { apiContext, APIHelper, loginAndGetToken, authHeaders };
