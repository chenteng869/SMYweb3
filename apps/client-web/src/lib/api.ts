import axios from 'axios';

const clientApi = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor - attach JWT
clientApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('client-auth')
    ? JSON.parse(localStorage.getItem('client-auth') || '{}').state?.token
    : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor - handle 401
clientApi.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('client-auth');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export const api = {
  // Auth
  auth: {
    login: (data: { username: string; password: string }) => clientApi.post('/auth/login', data),
    profile: () => clientApi.get('/auth/profile'),
    updateProfile: (data: Record<string, unknown>) => clientApi.put('/users/profile', data),
  },

  // VMOS Cloud
  vmos: {
    devices: {
      list: (params?: Record<string, string>) => clientApi.get('/vmos/devices', { params }),
      detail: (id: string) => clientApi.get(`/vmos/devices/${id}`),
      start: (id: string) => clientApi.post(`/vmos/devices/${id}/start`),
      stop: (id: string) => clientApi.post(`/vmos/devices/${id}/stop`),
      reboot: (id: string) => clientApi.post(`/vmos/devices/${id}/reboot`),
    },
    status: () => clientApi.get('/vmos/status'),
    consoleUrl: () => clientApi.get('/vmos/console-url'),
  },

  // Video Upload (customer uploads their own videos)
  video: {
    upload: (formData: FormData) => clientApi.post('/videos/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
    myList: (params?: Record<string, unknown>) => clientApi.get('/videos/my', { params }),
    detail: (id: string) => clientApi.get(`/videos/${id}`),
    delete: (id: string) => clientApi.delete(`/videos/${id}`),
  },

  // Live Streaming (customer manages their own live rooms)
  live: {
    myRooms: () => clientApi.get('/live/my-rooms'),
    startStream: (roomId: string, data: Record<string, unknown>) => clientApi.post(`/live/${roomId}/start`, data),
    stopStream: (roomId: string) => clientApi.post(`/live/${roomId}/stop`),
    streamStatus: (roomId: string) => clientApi.get(`/live/${roomId}/status`),
    streamKey: (roomId: string) => clientApi.get(`/live/${roomId}/stream-key`),
  },

  // DLC Level System (customer views their own level/points)
  dlc: {
    profile: () => clientApi.get('/dlc/profile'),
    levels: () => clientApi.get('/dlc/levels'),
    tasks: () => clientApi.get('/dlc/tasks'),
    completeTask: (taskId: string) => clientApi.post(`/dlc/tasks/${taskId}/complete`),
    transactions: () => clientApi.get('/dlc/transactions'),
    privileges: () => clientApi.get('/dlc/privileges'),
  },

  // AI Assistant + Token Usage
  ai: {
    chat: (message: string) => clientApi.post('/ai/chat', { message }),
    history: () => clientApi.get('/ai/history'),
    tokenUsage: () => clientApi.get('/ai/tokens/usage'),
    tokenBalance: () => clientApi.get('/ai/tokens/balance'),
    models: () => clientApi.get('/ai/models'), // available models for customer
  },

  // DVSF Dividend (customer views their own dividends)
  dvsf: {
    myRecords: () => clientApi.get('/dvsf/my-records'),
    pendingPayouts: () => clientApi.get('/dvsf/pending-payouts'),
    summary: () => clientApi.get('/dvsf/my-summary'),
  },

  // Orders
  order: {
    list: (params?: Record<string, unknown>) => clientApi.get('/orders', { params }),
    detail: (id: string) => clientApi.get(`/orders/${id}`),
  },

  // Payments & Banks
  payment: {
    channels: () => clientApi.get('/payments/channels'),
    transactions: (params?: Record<string, unknown>) => clientApi.get('/payments/transactions', { params }),
  },
  bank: {
    list: () => clientApi.get('/banks'),
  },

  // Documents
  document: {
    list: () => clientApi.get('/documents'),
    upload: (formData: FormData) => clientApi.post('/documents/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
    download: (id: string) => clientApi.get(`/documents/${id}/download`),
  },

  // Notifications
  notification: {
    list: () => clientApi.get('/notifications'),
    markRead: (ids: string[]) => clientApi.put('/notifications/read', { ids }),
    markAllRead: () => clientApi.put('/notifications/read-all'),
  },

  // Dashboard / Workspace stats
  dashboard: {
    stats: () => clientApi.get('/dashboard/stats'),
    activities: () => clientApi.get('/dashboard/activities'),
  },
};

export default clientApi;
