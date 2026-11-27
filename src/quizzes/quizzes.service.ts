import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, PublicationStatus, UserRole, Visibility } from '@prisma/client';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { QuizQueryDto } from './dto/quiz-query.dto';

const OPTION_BASED_TYPES = new Set([
  'MULTIPLE_CHOICE',
  'LISTENING',
  'IMAGE_TO_WORD',
  'WORD_TO_MEANING',
]);

@Injectable()
export class QuizzesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateQuizDto, teacher: AuthenticatedUser) {
    const vocabularySet = await this.prisma.vocabularySet.findFirst({
      where: { id: dto.vocabularySetId, deletedAt: null },
    });
    if (!vocabularySet) {
      throw new NotFoundException('Vocabulary set not found');
    }
    if (teacher.role !== UserRole.ADMIN && vocabularySet.ownerId !== teacher.id) {
      throw new ForbiddenException('You do not own this vocabulary set');
    }

    if (dto.assignmentId) {
      const assignment = await this.prisma.assignment.findUnique({
        where: { id: dto.assignmentId },
      });
      if (!assignment) {
        throw new NotFoundException('Assignment not found');
      }
      if (teacher.role !== UserRole.ADMIN && assignment.teacherId !== teacher.id) {
        throw new ForbiddenException('You do not own this assignment');
      }
    }

    for (const question of dto.questions) {
      if (OPTION_BASED_TYPES.has(question.type)) {
        const correctOptions = (question.options ?? []).filter((o) => o.isCorrect);
        if (correctOptions.length !== 1) {
          throw new BadRequestException(
            `Question of type ${question.type} must have exactly one correct option`,
          );
        }
      }
    }

    return this.prisma.quiz.create({
      data: {
        title: dto.title,
        vocabularySetId: dto.vocabularySetId,
        assignmentId: dto.assignmentId,
        createdById: teacher.id,
        questions: {
          create: dto.questions.map((q, index) => ({
            vocabularyCardId: q.vocabularyCardId,
            type: q.type,
            prompt: q.prompt,
            order: index,
            options: q.options
              ? { create: q.options.map((o, oIndex) => ({ ...o, order: oIndex })) }
              : undefined,
          })),
        },
      },
      include: { questions: { include: { options: true } } },
    });
  }

  /** Also used by QuizAttemptsService to gate starting an attempt. */
  async assertCanView(quizId: string, currentUser: AuthenticatedUser) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { vocabularySet: true, assignment: true },
    });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }
    if (currentUser.role === UserRole.ADMIN || quiz.createdById === currentUser.id) {
      return quiz;
    }
    if (quiz.assignment) {
      const membership = await this.prisma.classroomMember.findUnique({
        where: {
          classroomId_studentId: {
            classroomId: quiz.assignment.classroomId,
            studentId: currentUser.id,
          },
        },
      });
      if (membership?.isActive) {
        return quiz;
      }
    } else if (
      quiz.vocabularySet.visibility === Visibility.PUBLIC &&
      quiz.vocabularySet.status === PublicationStatus.PUBLISHED
    ) {
      return quiz;
    }
    throw new ForbiddenException('You do not have access to this quiz');
  }

  async findAll(query: QuizQueryDto, currentUser: AuthenticatedUser) {
    const where: Prisma.QuizWhereInput = {
      ...(query.vocabularySetId && { vocabularySetId: query.vocabularySetId }),
      ...(query.assignmentId && { assignmentId: query.assignmentId }),
      ...(currentUser.role !== UserRole.ADMIN && {
        OR: [
          { createdById: currentUser.id },
          {
            assignment: {
              classroom: { members: { some: { studentId: currentUser.id, isActive: true } } },
            },
          },
          {
            assignmentId: null,
            vocabularySet: { visibility: Visibility.PUBLIC, status: PublicationStatus.PUBLISHED },
          },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.quiz.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.quiz.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async findOneOrThrow(id: string, currentUser: AuthenticatedUser) {
    const quiz = await this.assertCanView(id, currentUser);
    const full = await this.prisma.quiz.findUnique({
      where: { id },
      include: {
        questions: {
          orderBy: { order: 'asc' },
          include: { vocabularyCard: true, options: { orderBy: { order: 'asc' } } },
        },
      },
    });

    const canSeeAnswers =
      currentUser.role === UserRole.ADMIN || quiz.createdById === currentUser.id;
    if (!canSeeAnswers && full) {
      full.questions = full.questions.map((question) => ({
        ...question,
        options: question.options.map((option) => ({ ...option, isCorrect: false })),
      }));
    }
    return full;
  }
}
