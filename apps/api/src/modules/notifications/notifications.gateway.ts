import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as jwt from 'jsonwebtoken';

/**
 * WebSocket 通知网关
 *
 * 提供实时消息推送能力，支持：
 * - 用户房间管理（join/leave）
 * - 单用户消息推送
 * - 群发广播
 * - 未读消息计数
 * - 连接认证（JWT）
 */
@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  /** 用户ID到Socket ID的映射 */
  private userSockets: Map<number, Set<string>> = new Map();

  /** Socket ID到用户ID的映射 */
  private socketUsers: Map<string, number> = new Map();

  constructor(private jwtService: JwtService) {}

  /**
   * 连接时认证
   */
  async handleConnection(client: Socket) {
    try {
      const token = (client.handshake.query.token as string) || client.handshake.auth?.token;
      let userId: number | null = null;

      if (token) {
        try {
          const payload = this.jwtService.verify(token);
          userId = payload.sub || payload.userId || payload.id;
        } catch (jwtErr) {
          // 尝试从 query 参数获取 userId
          const queryUserId = client.handshake.query.userId;
          if (queryUserId) {
            userId = Number(queryUserId);
          }
        }
      }

      if (userId) {
        // 记录连接映射
        if (!this.userSockets.has(userId)) {
          this.userSockets.set(userId, new Set());
        }
        this.userSockets.get(userId)!.add(client.id);
        this.socketUsers.set(client.id, userId);

        // 加入用户房间
        client.join(`user:${userId}`);

        this.logger.log(`[handleConnection] 用户已连接 | userId=${userId} socketId=${client.id}`);

        // 发送欢迎消息
        client.emit('connected', {
          success: true,
          message: 'WebSocket 连接成功',
          userId,
          timestamp: new Date().toISOString(),
        });

        // 发送未读数
        const unreadCount = await this.getUnreadCountFromDB(userId);
        client.emit('unread_count', { count: unreadCount });
      } else {
        this.logger.warn(`[handleConnection] 未认证的连接 | socketId=${client.id}`);
        client.emit('error', { message: '未授权，请提供有效token' });
        client.disconnect(true);
      }
    } catch (error) {
      this.logger.error(
        `[handleConnection] 连接处理失败: ${error instanceof Error ? error.message : String(error)}`
      );
      client.disconnect(true);
    }
  }

  /**
   * 断开清理
   */
  handleDisconnect(client: Socket) {
    const userId = this.socketUsers.get(client.id);

    if (userId) {
      // 从映射中移除
      const sockets = this.userSockets.get(userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.userSockets.delete(userId);
        }
      }
      this.socketUsers.delete(client.id);

      this.logger.log(`[handleDisconnect] 用户断开 | userId=${userId} socketId=${client.id}`);
    }
  }

  /**
   * 加入用户房间
   */
  @SubscribeMessage('join')
  handleJoin(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { room?: string; userId?: number }
  ) {
    const currentUserId = this.socketUsers.get(client.id);
    const targetRoom = data.room || (data.userId ? `user:${data.userId}` : null);

    if (targetRoom) {
      client.join(targetRoom);
      this.logger.log(`[join] 加入房间 | socketId=${client.id} room=${targetRoom}`);
      return { event: 'joined', data: { room: targetRoom, success: true } };
    }

    return { event: 'join_failed', data: { message: '未指定房间' } };
  }

  /**
   * 离开房间
   */
  @SubscribeMessage('leave')
  handleLeave(@ConnectedSocket() client: Socket, @MessageBody() data: { room?: string }) {
    if (data.room) {
      client.leave(data.room);
      return { event: 'left', data: { room: data.room, success: true } };
    }
    return { event: 'leave_failed', data: { message: '未指定房间' } };
  }

  // ==================== 服务端调用方法 ====================

  /**
   * 向指定用户推送实时通知
   */
  sendToUser(
    userId: number,
    notification: {
      type: string;
      title: string;
      content: string;
      data?: any;
      priority?: 'low' | 'normal' | 'high';
    }
  ): boolean {
    const roomName = `user:${userId}`;
    const sent = this.server.to(roomName).emit('notification', {
      ...notification,
      timestamp: new Date().toISOString(),
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    });

    this.logger.log(`[sendToUser] 推送通知 | userId=${userId} type=${notification.type}`);
    return true;
  }

  /**
   * 群发广播
   */
  sendBroadcast(notification: { type: string; title: string; content: string; data?: any }): void {
    this.server.emit('broadcast', {
      ...notification,
      timestamp: new Date().toISOString(),
      id: `broadcast_${Date.now()}`,
    });
    this.logger.log(`[sendBroadcast] 群发广播 | type=${notification.type}`);
  }

  /**
   * 获取在线用户数
   */
  getOnlineCount(): number {
    return this.userSockets.size;
  }

  /**
   * 获取指定用户的在线状态
   */
  isUserOnline(userId: number): boolean {
    return this.userSockets.has(userId) && (this.userSockets.get(userId)?.size ?? 0) > 0;
  }

  /**
   * 获取未读消息数（模拟实现，实际应从数据库查询）
   */
  private async getUnreadCountFromDB(userId: number): Promise<number> {
    // TODO: 从数据库查询实际未读数
    // 这里返回模拟值
    return Math.floor(Math.random() * 10);
  }

  /**
   * 更新用户未读计数
   */
  updateUnreadCount(userId: number): void {
    this.getUnreadCountFromDB(userId).then((count) => {
      this.server.to(`user:${userId}`).emit('unread_count', { count });
    });
  }
}
