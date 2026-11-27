import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateVocabularyCardDto } from './dto/create-vocabulary-card.dto';
import { UpdateVocabularyCardDto } from './dto/update-vocabulary-card.dto';
import { VocabularyCardQueryDto } from './dto/vocabulary-card-query.dto';

@Injectable()
export class VocabularyCardsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: VocabularyCardQueryDto) {
    const where: Prisma.VocabularyCardWhereInput = {
      deletedAt: null,
      ...(query.search && {
        word: { contains: query.search, mode: 'insensitive' },
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.vocabularyCard.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: query.sortOrder },
      }),
      this.prisma.vocabularyCard.count({ where }),
    ]);

    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async findOneOrThrow(id: string) {
    const card = await this.prisma.vocabularyCard.findFirst({
      where: { id, deletedAt: null },
    });
    if (!card) {
      throw new NotFoundException('Vocabulary card not found');
    }
    return card;
  }

  create(dto: CreateVocabularyCardDto, currentUser: AuthenticatedUser) {
    return this.prisma.vocabularyCard.create({
      data: { ...dto, createdById: currentUser.id },
    });
  }

  async update(id: string, dto: UpdateVocabularyCardDto, currentUser: AuthenticatedUser) {
    const card = await this.findOneOrThrow(id);
    this.assertCanModify(card.createdById, currentUser);
    return this.prisma.vocabularyCard.update({ where: { id }, data: dto });
  }

  async remove(id: string, currentUser: AuthenticatedUser) {
    const card = await this.findOneOrThrow(id);
    this.assertCanModify(card.createdById, currentUser);
    await this.prisma.vocabularyCard.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  private assertCanModify(createdById: string | null, currentUser: AuthenticatedUser) {
    if (currentUser.role === UserRole.ADMIN) {
      return;
    }
    if (createdById !== currentUser.id) {
      throw new ForbiddenException('You do not have permission to modify this vocabulary card');
    }
  }
}
