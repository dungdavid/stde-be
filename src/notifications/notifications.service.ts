import { Injectable } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { PrismaService } from '../database/prisma.service';

type Tx = Prisma.TransactionClient;

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async notify(
    tx: Tx,
    params: { userId: string; type: NotificationType; title: string; body?: string },
  ) {
    await tx.notification.create({ data: params });
  }

  async notifyMany(
    tx: Tx,
    userIds: string[],
    params: { type: NotificationType; title: string; body?: string },
  ) {
    if (userIds.length === 0) return;
    await tx.notification.createMany({
      data: userIds.map((userId) => ({ userId, ...params })),
    });
  }

  async findMyNotifications(userId: string, query: { page: number; limit: number; skip: number }) {
    const where = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async markAsRead(userId: string, notificationId: string) {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
  }
}
