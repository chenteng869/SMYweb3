import axios from 'axios';
import type {
  ApiResponse,
  PaginatedResponse,
  LoginRequest,
  LoginResponse,
  AdminUser,
  User,
  Content,
  NFT,
  Transaction,
  AuditLog,
  Video,
  VideoCategory,
  MediaPost,
  Document,
  DocumentVersion,
  DocumentCategory,
  LiveRoom,
  LiveAnchor,
  LiveStats,
} from '@/types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001/api';

// 创建axios实例
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('admin_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 响应拦截器
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('admin_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// 认证相关API
export const authApi = {
  login: (data: LoginRequest): Promise<ApiResponse<LoginResponse>> =>
    api.post('/admin/auth/login', data).then((res) => res.data),
  logout: (): Promise<ApiResponse> => api.post('/admin/auth/logout').then((res) => res.data),
  getProfile: (): Promise<ApiResponse<AdminUser>> =>
    api.get('/admin/auth/profile').then((res) => res.data),
};

// 用户管理API
export const userApi = {
  getUsers: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    userLevel?: number;
    kycStatus?: string;
  }): Promise<ApiResponse<PaginatedResponse<User>>> =>
    api.get('/admin/users', { params }).then((res) => res.data),
  getUser: (id: string): Promise<ApiResponse<User>> =>
    api.get(`/admin/users/${id}`).then((res) => res.data),
  updateUserStatus: (id: string, isActive: boolean): Promise<ApiResponse> =>
    api.put(`/admin/users/${id}/status`, { isActive }).then((res) => res.data),
  updateUserLevel: (id: string, userLevel: number): Promise<ApiResponse> =>
    api.put(`/admin/users/${id}/level`, { userLevel }).then((res) => res.data),
};

// 内容管理API
export const contentApi = {
  getContents: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    type?: string;
    status?: string;
  }): Promise<ApiResponse<PaginatedResponse<Content>>> =>
    api.get('/admin/content', { params }).then((res) => res.data),
  getContent: (id: string): Promise<ApiResponse<Content>> =>
    api.get(`/admin/content/${id}`).then((res) => res.data),
  updateContentStatus: (id: string, status: string): Promise<ApiResponse> =>
    api.put(`/admin/content/${id}/status`, { status }).then((res) => res.data),
};

// NFT管理API
export const nftApi = {
  getNFTs: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    status?: string;
  }): Promise<ApiResponse<PaginatedResponse<NFT>>> =>
    api.get('/admin/nfts', { params }).then((res) => res.data),
  getNFT: (id: string): Promise<ApiResponse<NFT>> =>
    api.get(`/admin/nfts/${id}`).then((res) => res.data),
  updateNFTStatus: (id: string, status: string): Promise<ApiResponse> =>
    api.put(`/admin/nfts/${id}/status`, { status }).then((res) => res.data),
};

// 交易管理API
export const transactionApi = {
  getTransactions: (params?: {
    page?: number;
    pageSize?: number;
    type?: string;
    status?: string;
  }): Promise<ApiResponse<PaginatedResponse<Transaction>>> =>
    api.get('/admin/transactions', { params }).then((res) => res.data),
  getTransaction: (id: string): Promise<ApiResponse<Transaction>> =>
    api.get(`/admin/transactions/${id}`).then((res) => res.data),
};

// 操作日志API
export const auditLogApi = {
  getAuditLogs: (params?: {
    page?: number;
    pageSize?: number;
    module?: string;
    action?: string;
  }): Promise<ApiResponse<PaginatedResponse<AuditLog>>> =>
    api.get('/admin/audit-logs', { params }).then((res) => res.data),
};

// 仪表盘API
export const dashboardApi = {
  getStats: (params?: { startDate?: string; endDate?: string }): Promise<ApiResponse<any>> =>
    api.get('/admin/dashboard/stats', { params }).then((res) => res.data),
  getRecentActivities: (params?: {
    startDate?: string;
    endDate?: string;
    limit?: number;
  }): Promise<ApiResponse<any[]>> =>
    api.get('/admin/dashboard/recent-activities', { params }).then((res) => res.data),
  getChartData: (params?: {
    startDate?: string;
    endDate?: string;
    type?: 'user-growth' | 'transactions' | 'revenue';
  }): Promise<ApiResponse<any>> =>
    api.get('/admin/dashboard/chart-data', { params }).then((res) => res.data),
};

// KYC审核API
export const kycApi = {
  getQueue: (params?: { page?: number; pageSize?: number; status?: string }): Promise<ApiResponse<any>> =>
    api.get('/did/kyc/queue', { params }).then((res) => res.data),
  approve: (id: string | number, reviewerId: number): Promise<ApiResponse<any>> =>
    api.post(`/did/kyc/${id}/approve`, { reviewerId }).then((res) => res.data),
  reject: (id: string | number, reviewerId: number, reason: string): Promise<ApiResponse<any>> =>
    api.post(`/did/kyc/${id}/reject`, { reviewerId, reason }).then((res) => res.data),
};

// AI对话API
export const aiApi = {
  getAgents: (params?: { search?: string; status?: string }): Promise<ApiResponse<any[]>> =>
    api.get('/ai/agents', { params }).then((res) => res.data),
  getMessages: (params?: { page?: number; pageSize?: number; agentId?: string | number }): Promise<ApiResponse<any>> =>
    api.get('/ai/messages', { params }).then((res) => res.data),
  chat: (agentId: string | number, message: string): Promise<ApiResponse<any>> =>
    api.post('/ai/chat', { agentId, message }).then((res) => res.data),
  getHistory: (agentId?: string): Promise<ApiResponse<any>> =>
    api.get('/ai/history', { params: agentId ? { agentId } : {} }).then((res) => res.data),
};

// DID管理API
export const didApi = {
  getList: (params?: { page?: number; pageSize?: number; status?: string; kycStatus?: string; search?: string }): Promise<ApiResponse<any>> =>
    api.get('/did', { params }).then((res) => res.data),
  getStats: (): Promise<ApiResponse<any>> =>
    api.get('/did/stats').then((res) => res.data),
  getDetail: (id: string | number): Promise<ApiResponse<any>> =>
    api.get(`/did/${id}`).then((res) => res.data),
  freeze: (id: string | number, reason?: string): Promise<ApiResponse<any>> =>
    api.post(`/did/${id}/freeze`, { reason }).then((res) => res.data),
  unfreeze: (id: string | number): Promise<ApiResponse<any>> =>
    api.post(`/did/${id}/unfreeze`).then((res) => res.data),
  revoke: (id: string | number, reason?: string): Promise<ApiResponse<any>> =>
    api.post(`/did/${id}/revoke`, { reason }).then((res) => res.data),
};

// SBT凭证API
export const sbtApi = {
  issue: (data: { userId: number; didId: number; walletAddress: string; credentialType: string; credentialLevel?: string }): Promise<ApiResponse<any>> =>
    api.post('/did/sbt/issue', data).then((res) => res.data),
  revoke: (id: string | number, reason?: string, revokedBy?: number): Promise<ApiResponse<any>> =>
    api.post(`/did/sbt/${id}/revoke`, { reason, revokedBy }).then((res) => res.data),
  getList: (params?: { userId?: number; didId?: number; credentialType?: string; status?: string }): Promise<ApiResponse<any>> =>
    api.get('/did/sbt/list', { params }).then((res) => res.data),
  getTypes: (): Promise<ApiResponse<any[]>> =>
    api.get('/did/sbt/types').then((res) => res.data),
};

// AI全球获客API
export const acquisitionApi = {
  getDashboard: (params?: { start?: string; end?: string }): Promise<ApiResponse<any>> =>
    api.get('/acquisition/stats', { params }).then((res) => res.data),
  getLeads: (params?: { page?: number; pageSize?: number; platform?: string; minScore?: number; search?: string }): Promise<ApiResponse<any>> =>
    api.get('/acquisition/leads', { params }).then((res) => res.data),
  getPlatforms: (): Promise<ApiResponse<any[]>> =>
    api.get('/acquisition/platforms').then((res) => res.data),
  collect: (data: { platform: string; query: string; options?: any }): Promise<ApiResponse<any>> =>
    api.post('/acquisition/collect', data).then((res) => res.data),
  batchCollect: (data: { tasks: Array<{ platform: string; query: string; options?: any }> }): Promise<ApiResponse<any>> =>
    api.post('/acquisition/batch-collect', data).then((res) => res.data),
};

// AI电视新闻API
export const aiTvApi = {
  getDashboard: (): Promise<ApiResponse<any>> =>
    api.get('/ai-tv/dashboard').then((res) => res.data),
  getArticles: (params?: { page?: number; pageSize?: number; keyword?: string; status?: string; category?: string; priority?: string }): Promise<ApiResponse<any>> =>
    api.get('/ai-tv/articles', { params }).then((res) => res.data),
  getArticle: (id: number): Promise<ApiResponse<any>> =>
    api.get(`/ai-tv/articles/${id}`).then((res) => res.data),
  createArticle: (data: any): Promise<ApiResponse<any>> =>
    api.post('/ai-tv/articles', data).then((res) => res.data),
  updateArticle: (id: number, data: any): Promise<ApiResponse<any>> =>
    api.put(`/ai-tv/articles/${id}`, data).then((res) => res.data),
  deleteArticle: (id: number): Promise<ApiResponse<any>> =>
    api.delete(`/ai-tv/articles/${id}`).then((res) => res.data),
  approveArticle: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/ai-tv/articles/${id}/approve`).then((res) => res.data),
  rejectArticle: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/ai-tv/articles/${id}/reject`).then((res) => res.data),
  getSources: (params?: { page?: number; pageSize?: number; category?: string; sourceType?: string; isActive?: boolean }): Promise<ApiResponse<any>> =>
    api.get('/ai-tv/sources', { params }).then((res) => res.data),
  getSource: (id: number): Promise<ApiResponse<any>> =>
    api.get(`/ai-tv/sources/${id}`).then((res) => res.data),
  createSource: (data: any): Promise<ApiResponse<any>> =>
    api.post('/ai-tv/sources', data).then((res) => res.data),
  updateSource: (id: number, data: any): Promise<ApiResponse<any>> =>
    api.put(`/ai-tv/sources/${id}`, data).then((res) => res.data),
  deleteSource: (id: number): Promise<ApiResponse<any>> =>
    api.delete(`/ai-tv/sources/${id}`).then((res) => res.data),
  triggerFetch: (id: number): Promise<ApiResponse<any>> =>
    api.post(`/ai-tv/sources/${id}/fetch`).then((res) => res.data),
  getHumans: (params?: { page?: number; pageSize?: number; status?: string }): Promise<ApiResponse<any>> =>
    api.get('/ai-tv/humans', { params }).then((res) => res.data),
};

// 注册管理API
export const registerApi = {
  getDashboard: (): Promise<ApiResponse<any>> =>
    api.get('/register/dashboard').then((res) => res.data),
  getUsers: (params?: { page?: number; pageSize?: number; status?: string; keyword?: string }): Promise<ApiResponse<any>> =>
    api.get('/register/users', { params }).then((res) => res.data),
  getCompanies: (params?: { page?: number; pageSize?: number; status?: string; keyword?: string }): Promise<ApiResponse<any>> =>
    api.get('/register/companies', { params }).then((res) => res.data),
  approveUser: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/register/users/${id}/approve`).then((res) => res.data),
  rejectUser: (id: number, reason?: string): Promise<ApiResponse<any>> =>
    api.put(`/register/users/${id}/reject`, { reason }).then((res) => res.data),
  approveCompany: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/register/companies/${id}/approve`).then((res) => res.data),
  rejectCompany: (id: number, reason?: string): Promise<ApiResponse<any>> =>
    api.put(`/register/companies/${id}/reject`, { reason }).then((res) => res.data),
};

// BPM工作流API
export const bpmApi = {
  getModels: (params?: { page?: number; pageSize?: number; category?: string; status?: string }): Promise<ApiResponse<any>> =>
    api.get('/bpm/defs', { params }).then((res) => res.data),
  getModel: (id: number): Promise<ApiResponse<any>> =>
    api.get(`/bpm/defs/${id}`).then((res) => res.data),
  createModel: (data: any): Promise<ApiResponse<any>> =>
    api.post('/bpm/defs', data).then((res) => res.data),
  updateModel: (id: number, data: any): Promise<ApiResponse<any>> =>
    api.put(`/bpm/defs/${id}`, data).then((res) => res.data),
  deleteModel: (id: number): Promise<ApiResponse<any>> =>
    api.delete(`/bpm/defs/${id}`).then((res) => res.data),
  publishModel: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/bpm/defs/${id}/publish`).then((res) => res.data),
  archiveModel: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/bpm/defs/${id}/archive`).then((res) => res.data),
  getInstances: (params?: { page?: number; pageSize?: number; defId?: number; status?: string }): Promise<ApiResponse<any>> =>
    api.get('/bpm/instances', { params }).then((res) => res.data),
  getInstance: (id: number): Promise<ApiResponse<any>> =>
    api.get(`/bpm/instances/${id}`).then((res) => res.data),
  startInstance: (data: { defId: number; [key: string]: any }): Promise<ApiResponse<any>> =>
    api.post('/bpm/instances', data).then((res) => res.data),
  completeInstance: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/bpm/instances/${id}/complete`).then((res) => res.data),
  cancelInstance: (id: number, reason?: string): Promise<ApiResponse<any>> =>
    api.put(`/bpm/instances/${id}/cancel`, { reason }).then((res) => res.data),
  suspendInstance: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/bpm/instances/${id}/suspend`).then((res) => res.data),
  resumeInstance: (id: number): Promise<ApiResponse<any>> =>
    api.put(`/bpm/instances/${id}/resume`).then((res) => res.data),
  getTasks: (params?: { page?: number; pageSize?: number; instanceId?: number; status?: string }): Promise<ApiResponse<any>> =>
    api.get('/bpm/tasks', { params }).then((res) => res.data),
  getDashboard: (): Promise<ApiResponse<any>> =>
    api.get('/bpm/monitor/dashboard').then((res) => res.data),
};

// ==================== 视频管理API ====================
export const videoApi = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    status?: string;
    category?: string;
  }): Promise<ApiResponse<PaginatedResponse<Video>>> =>
    api.get('/videos/list', { params }).then((res) => res.data),

  getDetail: (id: number): Promise<ApiResponse<Video>> =>
    api.get(`/videos/${id}`).then((res) => res.data),

  create: (data: Partial<Video>): Promise<ApiResponse<Video>> =>
    api.post('/videos', data).then((res) => res.data),

  update: (id: number, data: Partial<Video>): Promise<ApiResponse<Video>> =>
    api.put(`/videos/${id}`, data).then((res) => res.data),

  delete: (id: number): Promise<ApiResponse> =>
    api.delete(`/videos/${id}`).then((res) => res.data),

  upload: (formData: FormData): Promise<ApiResponse<Video>> =>
    api.post('/videos/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((res) => res.data),

  review: (id: number, status: 'approved' | 'rejected', reason?: string): Promise<ApiResponse> =>
    api.put(`/videos/${id}/review`, { status, reason }).then((res) => res.data),

  getStats: (): Promise<ApiResponse<any>> =>
    api.get('/videos/stats').then((res) => res.data),

  getCategories: (): Promise<ApiResponse<VideoCategory[]>> =>
    api.get('/video-categories').then((res) => res.data),

  createCategory: (data: Partial<VideoCategory>): Promise<ApiResponse<VideoCategory>> =>
    api.post('/video-categories', data).then((res) => res.data),

  updateCategory: (id: number, data: Partial<VideoCategory>): Promise<ApiResponse<VideoCategory>> =>
    api.put(`/video-categories/${id}`, data).then((res) => res.data),

  deleteCategory: (id: number): Promise<ApiResponse> =>
    api.delete(`/video-categories/${id}`).then((res) => res.data),
};

// ==================== 自媒体管理API ====================
export const mediaApi = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    platform?: string;
    status?: string;
    mediaType?: string;
  }): Promise<ApiResponse<PaginatedResponse<MediaPost>>> =>
    api.get('/media/list', { params }).then((res) => res.data),

  getDetail: (id: number): Promise<ApiResponse<MediaPost>> =>
    api.get(`/media/${id}`).then((res) => res.data),

  create: (data: Partial<MediaPost>): Promise<ApiResponse<MediaPost>> =>
    api.post('/media', data).then((res) => res.data),

  update: (id: number, data: Partial<MediaPost>): Promise<ApiResponse<MediaPost>> =>
    api.put(`/media/${id}`, data).then((res) => res.data),

  delete: (id: number): Promise<ApiResponse> =>
    api.delete(`/media/${id}`).then((res) => res.data),

  getStats: (): Promise<ApiResponse<any>> =>
    api.get('/media/stats').then((res) => res.data),

  getSchedules: (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<ApiResponse<any>> =>
    api.get('/media/schedules', { params }).then((res) => res.data),

  getAnalytics: (params?: {
    platform?: string;
    days?: number;
  }): Promise<ApiResponse<any>> =>
    api.get('/media/analytics', { params }).then((res) => res.data),
};

// ==================== 文档管理API ====================
export const documentApi = {
  getList: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    categoryId?: number;
    fileType?: string;
    status?: string;
  }): Promise<ApiResponse<PaginatedResponse<Document>>> =>
    api.get('/documents/list', { params }).then((res) => res.data),

  getDetail: (id: number): Promise<ApiResponse<Document>> =>
    api.get(`/documents/${id}`).then((res) => res.data),

  create: (data: Partial<Document>): Promise<ApiResponse<Document>> =>
    api.post('/documents', data).then((res) => res.data),

  update: (id: number, data: Partial<Document>): Promise<ApiResponse<Document>> =>
    api.put(`/documents/${id}`, data).then((res) => res.data),

  delete: (id: number): Promise<ApiResponse> =>
    api.delete(`/documents/${id}`).then((res) => res.data),

  getStats: (): Promise<ApiResponse<any>> =>
    api.get('/documents/stats').then((res) => res.data),

  getVersions: (documentId: number): Promise<ApiResponse<DocumentVersion[]>> =>
    api.get(`/documents/${documentId}/versions`).then((res) => res.data),

  compareVersions: (documentId: number, version1: string, version2: string): Promise<ApiResponse<any>> =>
    api.get(`/documents/${documentId}/compare`, {
      params: { v1: version1, v2: version2 },
    }).then((res) => res.data),

  getCategories: (): Promise<ApiResponse<DocumentCategory[]>> =>
    api.get('/document-categories/tree').then((res) => res.data),

  createCategory: (data: Partial<DocumentCategory>): Promise<ApiResponse<DocumentCategory>> =>
    api.post('/document-categories', data).then((res) => res.data),

  updateCategory: (id: number, data: Partial<DocumentCategory>): Promise<ApiResponse<DocumentCategory>> =>
    api.put(`/document-categories/${id}`, data).then((res) => res.data),

  deleteCategory: (id: number): Promise<ApiResponse> =>
    api.delete(`/document-categories/${id}`).then((res) => res.data),
};

// ==================== 直播管理API ====================
export const liveApi = {
  getRooms: (params?: {
    page?: number;
    pageSize?: number;
    platformId?: number;
    status?: string;
    category?: string;
  }): Promise<ApiResponse<PaginatedResponse<LiveRoom>>> =>
    api.get('/live/rooms', { params }).then((res) => res.data),

  getRoomDetail: (id: number): Promise<ApiResponse<LiveRoom>> =>
    api.get(`/live/rooms/${id}`).then((res) => res.data),

  createRoom: (data: Partial<LiveRoom>): Promise<ApiResponse<LiveRoom>> =>
    api.post('/live/rooms', data).then((res) => res.data),

  updateRoom: (id: number, data: Partial<LiveRoom>): Promise<ApiResponse<LiveRoom>> =>
    api.put(`/live/rooms/${id}`, data).then((res) => res.data),

  deleteRoom: (id: number): Promise<ApiResponse> =>
    api.delete(`/live/rooms/${id}`).then((res) => res.data),

  startLive: (id: number): Promise<ApiResponse> =>
    api.post(`/live/rooms/${id}/start`).then((res) => res.data),

  endLive: (id: number): Promise<ApiResponse> =>
    api.post(`/live/rooms/${id}/end`).then((res) => res.data),

  getRoomStats: (): Promise<ApiResponse<any>> =>
    api.get('/live/rooms/stats').then((res) => res.data),

  getAnchors: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    status?: string;
  }): Promise<ApiResponse<PaginatedResponse<LiveAnchor>>> =>
    api.get('/live/anchors', { params }).then((res) => res.data),

  getAnchorDetail: (id: number): Promise<ApiResponse<LiveAnchor>> =>
    api.get(`/live/anchors/${id}`).then((res) => res.data),

  createAnchor: (data: Partial<LiveAnchor>): Promise<ApiResponse<LiveAnchor>> =>
    api.post('/live/anchors', data).then((res) => res.data),

  updateAnchor: (id: number, data: Partial<LiveAnchor>): Promise<ApiResponse<LiveAnchor>> =>
    api.put(`/live/anchors/${id}`, data).then((res) => res.data),

  getDashboard: (): Promise<ApiResponse<LiveStats>> =>
    api.get('/live/dashboard').then((res) => res.data),

  getPlatformComparison: (days?: number): Promise<ApiResponse<any>> =>
    api.get('/live/dashboard/platforms', { params: { days } }).then((res) => res.data),

  getTrendData: (days?: number): Promise<ApiResponse<any>> =>
    api.get('/live/dashboard/trend', { params: { days } }).then((res) => res.data),

  getStreams: (params?: {
    page?: number;
    pageSize?: number;
    roomId?: number;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<ApiResponse<any>> =>
    api.get('/live/streams', { params }).then((res) => res.data),

  getSchedules: (params?: {
    page?: number;
    pageSize?: number;
    roomId?: number;
    status?: string;
  }): Promise<ApiResponse<any>> =>
    api.get('/live/schedules', { params }).then((res) => res.data),

  getTodaySchedules: (): Promise<ApiResponse<any[]>> =>
    api.get('/live/schedules/today').then((res) => res.data),
};

export default api;
