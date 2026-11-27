import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PublicationStatus, UserRole, Visibility } from '@prisma/client';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { AddCardDto } from './dto/add-card.dto';
import { CreateVocabularySetDto } from './dto/create-vocabulary-set.dto';
import { UpdateVocabularySetDto } from './dto/update-vocabulary-set.dto';
import { VocabularySetQueryDto } from './dto/vocabulary-set-query.dto';

const setWithCardsInclude = {
  grade: true,
  topic: true,
  setCards: {
    orderBy: { order: 'asc' as const },
    include: { vocabularyCard: true },
  },
};

@Injectable()
export class VocabularySetsService {
  constructor(private readonly prisma: PrismaService) {}

  private visibilityScope(currentUser: AuthenticatedUser): Prisma.VocabularySetWhereInput {
    if (currentUser.role === UserRole.ADMIN) {
      return {};
    }
    return {
      OR: [
        { visibility: Visibility.PUBLIC, status: PublicationStatus.PUBLISHED },
        { ownerId: currentUser.id },
      ],
    };
  }

  async findAll(query: VocabularySetQueryDto, currentUser: AuthenticatedUser) {
    const where: Prisma.VocabularySetWhereInput = {
      deletedAt: null,
      AND: [
        this.visibilityScope(currentUser),
        {
          ...(query.gradeId && { gradeId: query.gradeId }),
          ...(query.topicId && { topicId: query.topicId }),
          ...(query.status && { status: query.status }),
          ...(query.visibility && { visibility: query.visibility }),
          ...(query.search && {
            title: { contains: query.search, mode: 'insensitive' },
          }),
        },
      ],
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.vocabularySet.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: query.sortOrder },
        include: { grade: true, topic: true, _count: { select: { setCards: true } } },
      }),
      this.prisma.vocabularySet.count({ where }),
    ]);

    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async findOneOrThrow(id: string, currentUser: AuthenticatedUser) {
    const set = await this.prisma.vocabularySet.findFirst({
      where: { id, deletedAt: null },
      include: setWithCardsInclude,
    });
    if (!set) {
      throw new NotFoundException('Vocabulary set not found');
    }
    this.assertCanView(set, currentUser);
    return set;
  }

  private assertCanView(
    set: { visibility: Visibility; status: PublicationStatus; ownerId: string },
    currentUser: AuthenticatedUser,
  ) {
    if (currentUser.role === UserRole.ADMIN) return;
    if (set.ownerId === currentUser.id) return;
    const isPublic =
      set.visibility === Visibility.PUBLIC && set.status === PublicationStatus.PUBLISHED;
    if (!isPublic) {
      throw new ForbiddenException('You do not have access to this vocabulary set');
    }
  }

  private assertCanModify(ownerId: string, currentUser: AuthenticatedUser) {
    if (currentUser.role === UserRole.ADMIN) return;
    if (ownerId !== currentUser.id) {
      throw new ForbiddenException('You do not have permission to modify this vocabulary set');
    }
  }

  create(dto: CreateVocabularySetDto, currentUser: AuthenticatedUser) {
    return this.prisma.vocabularySet.create({
      data: {
        title: dto.title,
        description: dto.description,
        gradeId: dto.gradeId,
        topicId: dto.topicId,
        visibility: dto.visibility ?? Visibility.PRIVATE,
        ownerId: currentUser.id,
      },
    });
  }

  async update(id: string, dto: UpdateVocabularySetDto, currentUser: AuthenticatedUser) {
    const set = await this.prisma.vocabularySet.findFirst({
      where: { id, deletedAt: null },
      include: { _count: { select: { setCards: true } } },
    });
    if (!set) {
      throw new NotFoundException('Vocabulary set not found');
    }
    this.assertCanModify(set.ownerId, currentUser);

    if (dto.status === PublicationStatus.PUBLISHED && set._count.setCards === 0) {
      throw new BadRequestException('Cannot publish a vocabulary set with no cards');
    }

    return this.prisma.vocabularySet.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        gradeId: dto.gradeId,
        topicId: dto.topicId,
        visibility: dto.visibility,
        status: dto.status,
      },
    });
  }

  async remove(id: string, currentUser: AuthenticatedUser) {
    const set = await this.prisma.vocabularySet.findFirst({ where: { id, deletedAt: null } });
    if (!set) {
      throw new NotFoundException('Vocabulary set not found');
    }
    this.assertCanModify(set.ownerId, currentUser);
    await this.prisma.vocabularySet.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async addCard(setId: string, dto: AddCardDto, currentUser: AuthenticatedUser) {
    const set = await this.prisma.vocabularySet.findFirst({
      where: { id: setId, deletedAt: null },
    });
    if (!set) {
      throw new NotFoundException('Vocabulary set not found');
    }
    this.assertCanModify(set.ownerId, currentUser);

    const card = await this.prisma.vocabularyCard.findFirst({
      where: { id: dto.vocabularyCardId, deletedAt: null },
    });
    if (!card) {
      throw new NotFoundException('Vocabulary card not found');
    }

    const maxOrder = await this.prisma.vocabularySetCard.count({
      where: { vocabularySetId: setId },
    });

    try {
      return await this.prisma.vocabularySetCard.create({
        data: {
          vocabularySetId: setId,
          vocabularyCardId: dto.vocabularyCardId,
          order: maxOrder,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This card is already in the set');
      }
      throw error;
    }
  }

  async removeCard(setId: string, cardId: string, currentUser: AuthenticatedUser) {
    const set = await this.prisma.vocabularySet.findFirst({
      where: { id: setId, deletedAt: null },
    });
    if (!set) {
      throw new NotFoundException('Vocabulary set not found');
    }
    this.assertCanModify(set.ownerId, currentUser);

    const deleted = await this.prisma.vocabularySetCard.deleteMany({
      where: { vocabularySetId: setId, vocabularyCardId: cardId },
    });
    if (deleted.count === 0) {
      throw new NotFoundException('Card is not part of this set');
    }
  }
}
