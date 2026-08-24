// 基础响应类型
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
}

// 分页响应
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// 管理员用户
export interface AdminUser {
  id: string;
  username: string;
  email: string;
  roleId: string;
  roleName?: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

// 管理员角色
export interface AdminRole {
  id: string;
  name: string;
  description?: string;
  permissions: string[];
  createdAt: string;
}

// 登录请求
export interface LoginRequest {
  username: string;
  password: string;
}

// 登录响应
export interface LoginResponse {
  token: string;
  user: AdminUser;
}

// 用户信息
export interface User {
  id: string;
  username?: string;
  email?: string;
  walletAddress?: string;
  did?: string;
  kycStatus: 'not_started' | 'pending' | 'approved' | 'rejected';
  userLevel: 1 | 2 | 3 | 4;
  isActive: boolean;
  createdAt: string;
}

// 内容类型
export interface Content {
  id: string;
  title: string;
  type: 'animation' | 'drama' | 'heritage';
  status: 'draft' | 'pending' | 'published' | 'offline';
  description?: string;
  coverUrl?: string;
  creatorId: string;
  oid?: string;
  createdAt: string;
  updatedAt: string;
}

// NFT类型
export interface NFT {
  id: string;
  tokenId?: string;
  name: string;
  description?: string;
  imageUrl?: string;
  metadataUrl?: string;
  status: 'minting' | 'minted' | 'traded' | 'offline';
  ownerId: string;
  creatorId: string;
  oid?: string;
  createdAt: string;
}

// 交易类型
export interface Transaction {
  id: string;
  type: 'nft_trade' | 'content_purchase' | 'deposit' | 'withdraw';
  status: 'success' | 'failed' | 'pending';
  amount: number;
  currency: string;
  fromUserId?: string;
  toUserId?: string;
  nftId?: string;
  contentId?: string;
  txHash?: string;
  createdAt: string;
}

// 操作日志
export interface AuditLog {
  id: string;
  adminUserId: string;
  adminUsername?: string;
  action: string;
  module: string;
  resourceId?: string;
  oldValues?: any;
  newValues?: any;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

// 视频管理
export interface Video {
  id: number;
  title: string;
  description?: string;
  coverUrl?: string;
  videoUrl?: string;
  duration?: number; // 秒
  size?: number; // 字节
  status: 'uploading' | 'transcoding' | 'pending_review' | 'published' | 'rejected' | 'offline';
  category?: string;
  tags?: string[];
  views: number;
  likes: number;
  shares: number;
  comments: number;
  uploaderId: number;
  uploaderName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoCategory {
  id: number;
  name: string;
  description?: string;
  parentId?: number;
  sort: number;
  videoCount: number;
  createdAt: string;
}

// 自媒体管理
export interface MediaPost {
  id: number;
  platform: 'douyin' | 'xiaohongshu' | 'wechat' | 'weibo' | 'bilibili' | 'tiktok' | 'youtube' | 'twitter';
  title: string;
  content?: string;
  coverUrl?: string;
  mediaType: 'video' | 'image' | 'text' | 'article';
  status: 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed';
  publishTime?: string;
  scheduledTime?: string;
  stats?: {
    views: number;
    likes: number;
    comments: number;
    shares: number;
    followers: number;
  };
  authorId: number;
  authorName?: string;
  createdAt: string;
  updatedAt: string;
}

// 文档管理
export interface Document {
  id: number;
  title: string;
  content?: string;
  fileUrl?: string;
  fileSize?: number;
  fileType: 'pdf' | 'doc' | 'xls' | 'ppt' | 'txt' | 'md' | 'other';
  version: string;
  categoryId?: number;
  categoryName?: string;
  authorId: number;
  authorName?: string;
  permission: 'public' | 'internal' | 'private' | 'role_based';
  status: 'draft' | 'published' | 'archived';
  downloadCount: number;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersion {
  id: number;
  documentId: number;
  version: string;
  changeLog?: string;
  fileUrl?: string;
  createdBy: number;
  createdByName?: string;
  createdAt: string;
}

export interface DocumentCategory {
  id: number;
  name: string;
  description?: string;
  parentId?: number;
  sort: number;
  documentCount: number;
  children?: DocumentCategory[];
}

// 直播管理
export interface LiveRoom {
  id: number;
  name: string;
  description?: string;
  coverUrl?: string;
  platformId: number;
  platformName?: string;
  anchorId: number;
  anchorName?: string;
  status: 'idle' | 'live' | 'ended' | 'banned';
  streamUrl?: string;
  pushStreamKey?: string;
  viewerCount: number;
  likeCount: number;
  category?: string;
  tags?: string[];
  startTime?: string;
  endTime?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LiveAnchor {
  id: number;
  name: string;
  avatarUrl?: string;
  phone?: string;
  email?: string;
  platform?: string;
  platformAccountId?: string;
  status: 'active' | 'inactive' | 'banned';
  followerCount: number;
  totalLiveCount: number;
  totalDuration: number; // 分钟
  roomId?: number;
  roomName?: string;
  createdAt: string;
}

export interface LiveStats {
  totalRooms: number;
  liveRooms: number;
  totalAnchors: number;
  activeAnchors: number;
  todayStreams: number;
  totalViewers: number;
  avgViewerCount: number;
  peakViewerCount: number;
  totalLikes: number;
  totalComments: number;
  platformStats: {
    platform: string;
    rooms: number;
    viewers: number;
    likes: number;
  }[];
  trendData: {
    date: string;
    viewers: number;
    likes: number;
    comments: number;
  }[];
}
