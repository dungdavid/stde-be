import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { toUserResponseDto } from './users.mapper';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: { page: number; limit: number; skip: number }) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { profile: true },
      }),
      this.prisma.user.count(),
    ]);
    // Never return the raw Prisma row here -- it includes passwordHash.
    return new PaginatedResponseDto(items.map(toUserResponseDto), total, query.page, query.limit);
  }

  async updateStatus(userId: string, dto: UpdateUserStatusDto) {
    await this.findByIdOrThrow(userId);
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status: dto.status },
      include: { profile: true },
    });
    return toUserResponseDto(updated);
  }

  async findByIdOrThrow(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateProfile(userId: string, dto: UpdateUserDto) {
    await this.findByIdOrThrow(userId);

    await this.prisma.userProfile.upsert({
      where: { userId },
      update: {
        ...(dto.fullName !== undefined && { fullName: dto.fullName }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
        ...(dto.dateOfBirth !== undefined && { dateOfBirth: new Date(dto.dateOfBirth) }),
        ...(dto.gradeLevel !== undefined && { gradeLevel: dto.gradeLevel }),
        ...(dto.school !== undefined && { school: dto.school }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
      },
      create: {
        userId,
        fullName: dto.fullName ?? 'Unnamed user',
        avatarUrl: dto.avatarUrl,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        gradeLevel: dto.gradeLevel,
        school: dto.school,
        bio: dto.bio,
      },
    });

    return this.findByIdOrThrow(userId);
  }
}
