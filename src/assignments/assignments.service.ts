import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentSubmissionStatus,
  NotificationType,
  Prisma,
  PublicationStatus,
  QuizAttemptStatus,
  UserRole,
  Visibility,
  XpReason,
} from '@prisma/client';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { GamificationService } from '../gamification/gamification.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ASSIGNMENT_COMPLETION_XP } from '../gamification/gamification.constants';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';

interface ListQuery {
  page: number;
  limit: number;
  skip: number;
}

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateAssignmentDto, teacher: AuthenticatedUser) {
    const classroom = await this.prisma.classroom.findUnique({ where: { id: dto.classroomId } });
    if (!classroom) {
      throw new NotFoundException('Classroom not found');
    }
    if (teacher.role !== UserRole.ADMIN && classroom.teacherId !== teacher.id) {
      throw new ForbiddenException('You do not own this classroom');
    }
    if (classroom.isArchived) {
      throw new BadRequestException('Cannot assign work to an archived classroom');
    }

    const vocabularySet = await this.prisma.vocabularySet.findFirst({
      where: { id: dto.vocabularySetId, deletedAt: null },
    });
    if (!vocabularySet) {
      throw new NotFoundException('Vocabulary set not found');
    }
    const setIsUsable =
      vocabularySet.ownerId === teacher.id ||
      teacher.role === UserRole.ADMIN ||
      (vocabularySet.visibility === Visibility.PUBLIC &&
        vocabularySet.status === PublicationStatus.PUBLISHED);
    if (!setIsUsable) {
      throw new ForbiddenException('You do not have permission to assign this vocabulary set');
    }

    const members = await this.prisma.classroomMember.findMany({
      where: { classroomId: dto.classroomId, isActive: true },
      select: { studentId: true },
    });

    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.assignment.create({
        data: {
          classroomId: dto.classroomId,
          vocabularySetId: dto.vocabularySetId,
          teacherId: classroom.teacherId,
          title: dto.title,
          startAt: dto.startAt ? new Date(dto.startAt) : undefined,
          dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
        },
      });

      if (members.length > 0) {
        await tx.assignmentSubmission.createMany({
          data: members.map((m) => ({ assignmentId: assignment.id, studentId: m.studentId })),
        });
      }

      await this.notificationsService.notifyMany(
        tx,
        members.map((m) => m.studentId),
        {
          type: NotificationType.ASSIGNMENT_CREATED,
          title: `New assignment: ${assignment.title}`,
          body: dto.dueAt ? `Due ${new Date(dto.dueAt).toISOString()}` : undefined,
        },
      );

      return assignment;
    });
  }

  private async assertCanView(assignmentId: string, currentUser: AuthenticatedUser) {
    const assignment = await this.prisma.assignment.findUnique({ where: { id: assignmentId } });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }
    if (currentUser.role === UserRole.ADMIN || assignment.teacherId === currentUser.id) {
      return assignment;
    }
    const membership = await this.prisma.classroomMember.findUnique({
      where: {
        classroomId_studentId: { classroomId: assignment.classroomId, studentId: currentUser.id },
      },
    });
    if (!membership || !membership.isActive) {
      throw new ForbiddenException('You do not have access to this assignment');
    }
    return assignment;
  }

  async findAll(query: ListQuery, currentUser: AuthenticatedUser) {
    const where: Prisma.AssignmentWhereInput =
      currentUser.role === UserRole.ADMIN
        ? {}
        : currentUser.role === UserRole.TEACHER
          ? { teacherId: currentUser.id }
          : { classroom: { members: { some: { studentId: currentUser.id, isActive: true } } } };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.assignment.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { vocabularySet: true, classroom: true },
      }),
      this.prisma.assignment.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async findOneOrThrow(id: string, currentUser: AuthenticatedUser) {
    await this.assertCanView(id, currentUser);
    return this.prisma.assignment.findUnique({
      where: { id },
      include: { vocabularySet: true, classroom: true },
    });
  }

  async update(id: string, dto: UpdateAssignmentDto, currentUser: AuthenticatedUser) {
    const assignment = await this.prisma.assignment.findUnique({ where: { id } });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }
    if (currentUser.role !== UserRole.ADMIN && assignment.teacherId !== currentUser.id) {
      throw new ForbiddenException('You do not own this assignment');
    }
    return this.prisma.assignment.update({
      where: { id },
      data: {
        title: dto.title,
        startAt: dto.startAt ? new Date(dto.startAt) : undefined,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
      },
    });
  }

  async getSubmissions(assignmentId: string, query: ListQuery, currentUser: AuthenticatedUser) {
    const assignment = await this.prisma.assignment.findUnique({ where: { id: assignmentId } });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }
    if (currentUser.role !== UserRole.ADMIN && assignment.teacherId !== currentUser.id) {
      throw new ForbiddenException('You do not own this assignment');
    }

    const where = { assignmentId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.assignmentSubmission.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'asc' },
        include: {
          // select (not include) on the nested relation to keep passwordHash out.
          student: { select: { id: true, email: true, role: true, profile: true } },
        },
      }),
      this.prisma.assignmentSubmission.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  private assertWithinWindow(assignment: { startAt: Date | null; dueAt: Date | null }) {
    const now = new Date();
    if (assignment.startAt && now < assignment.startAt) {
      throw new BadRequestException('This assignment has not started yet');
    }
    if (assignment.dueAt && now > assignment.dueAt) {
      throw new BadRequestException('This assignment is past its due date');
    }
  }

  async start(assignmentId: string, student: AuthenticatedUser) {
    const assignment = await this.assertCanView(assignmentId, student);
    this.assertWithinWindow(assignment);

    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId: student.id } },
    });
    if (!submission) {
      throw new ForbiddenException('You do not have a submission for this assignment');
    }
    if (submission.status === AssignmentSubmissionStatus.COMPLETED) {
      return submission;
    }

    return this.prisma.assignmentSubmission.update({
      where: { id: submission.id },
      data: {
        status: AssignmentSubmissionStatus.IN_PROGRESS,
        startedAt: submission.startedAt ?? new Date(),
      },
    });
  }

  async complete(assignmentId: string, student: AuthenticatedUser) {
    await this.assertCanView(assignmentId, student);

    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId: student.id } },
    });
    if (!submission) {
      throw new ForbiddenException('You do not have a submission for this assignment');
    }
    if (submission.status === AssignmentSubmissionStatus.COMPLETED) {
      return submission; // idempotent: already completed, XP already awarded once
    }

    const latestAttempt = await this.prisma.quizAttempt.findFirst({
      where: {
        assignmentSubmissionId: submission.id,
        status: QuizAttemptStatus.SUBMITTED,
      },
      orderBy: { submittedAt: 'desc' },
    });
    if (!latestAttempt || latestAttempt.score === null) {
      throw new BadRequestException(
        'Submit the quiz for this assignment before marking it complete',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const awarded = await this.gamificationService.awardXp(tx, {
        userId: student.id,
        amount: ASSIGNMENT_COMPLETION_XP,
        reason: XpReason.ASSIGNMENT_COMPLETION,
        sourceType: 'assignment_submission',
        sourceId: submission.id,
      });

      if (awarded) {
        await this.gamificationService.recordDailyActivity(tx, student.id);
        await this.gamificationService.evaluateStreakAchievements(tx, student.id);
      }

      return tx.assignmentSubmission.update({
        where: { id: submission.id },
        data: {
          status: AssignmentSubmissionStatus.COMPLETED,
          completedAt: new Date(),
          score: latestAttempt.score,
          xpAwarded: awarded,
        },
      });
    });
  }
}
