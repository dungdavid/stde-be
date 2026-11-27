import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AssignmentSubmissionStatus,
  LearningStatus,
  QuizAttemptStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyAnalytics(userId: string) {
    const [gamification, progressGroups, submissionGroups, quizAgg] = await Promise.all([
      this.prisma.userGamificationProfile.findUnique({ where: { userId } }),
      this.prisma.learningProgress.groupBy({
        by: ['status'],
        where: { userId },
        _count: true,
      }),
      this.prisma.assignmentSubmission.groupBy({
        by: ['status'],
        where: { studentId: userId },
        _count: true,
      }),
      this.prisma.quizAttempt.aggregate({
        where: { studentId: userId, status: QuizAttemptStatus.SUBMITTED },
        _avg: { score: true },
        _count: true,
      }),
    ]);

    const progressByStatus = Object.fromEntries(
      Object.values(LearningStatus).map((status) => [
        status,
        progressGroups.find((g) => g.status === status)?._count ?? 0,
      ]),
    );
    const assignmentsByStatus = Object.fromEntries(
      Object.values(AssignmentSubmissionStatus).map((status) => [
        status,
        submissionGroups.find((g) => g.status === status)?._count ?? 0,
      ]),
    );

    return {
      xp: gamification?.totalXp ?? 0,
      level: gamification?.level ?? 1,
      currentStreak: gamification?.currentStreak ?? 0,
      longestStreak: gamification?.longestStreak ?? 0,
      learningProgress: progressByStatus,
      assignments: assignmentsByStatus,
      quizzes: {
        attempted: quizAgg._count,
        averageScore: quizAgg._avg.score ?? 0,
      },
    };
  }

  private async assertOwnsClassroom(classroomId: string, currentUser: AuthenticatedUser) {
    const classroom = await this.prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom) {
      throw new NotFoundException('Classroom not found');
    }
    if (currentUser.role !== UserRole.ADMIN && classroom.teacherId !== currentUser.id) {
      throw new ForbiddenException('You do not own this classroom');
    }
    return classroom;
  }

  async getClassroomAnalytics(classroomId: string, currentUser: AuthenticatedUser) {
    await this.assertOwnsClassroom(classroomId, currentUser);

    const [memberCount, assignmentCount, submissionAgg, completedAgg] = await Promise.all([
      this.prisma.classroomMember.count({ where: { classroomId, isActive: true } }),
      this.prisma.assignment.count({ where: { classroomId } }),
      this.prisma.assignmentSubmission.count({
        where: { assignment: { classroomId } },
      }),
      this.prisma.assignmentSubmission.aggregate({
        where: {
          assignment: { classroomId },
          status: AssignmentSubmissionStatus.COMPLETED,
        },
        _count: true,
        _avg: { score: true },
      }),
    ]);

    return {
      memberCount,
      assignmentCount,
      totalSubmissions: submissionAgg,
      completedSubmissions: completedAgg._count,
      completionRate: submissionAgg > 0 ? completedAgg._count / submissionAgg : 0,
      averageScore: completedAgg._avg.score ?? 0,
    };
  }

  async getClassroomStudentsAnalytics(classroomId: string, currentUser: AuthenticatedUser) {
    await this.assertOwnsClassroom(classroomId, currentUser);

    const [members, assignmentCount, submissionGroups] = await Promise.all([
      this.prisma.classroomMember.findMany({
        where: { classroomId, isActive: true },
        include: { student: { include: { profile: true, gamificationProfile: true } } },
      }),
      this.prisma.assignment.count({ where: { classroomId } }),
      this.prisma.assignmentSubmission.groupBy({
        by: ['studentId', 'status'],
        where: { assignment: { classroomId } },
        _count: true,
        _avg: { score: true },
      }),
    ]);

    return members.map((member) => {
      const completed = submissionGroups.find(
        (g) =>
          g.studentId === member.studentId && g.status === AssignmentSubmissionStatus.COMPLETED,
      );
      return {
        studentId: member.studentId,
        fullName: member.student.profile?.fullName ?? '',
        xp: member.student.gamificationProfile?.totalXp ?? 0,
        level: member.student.gamificationProfile?.level ?? 1,
        totalAssignments: assignmentCount,
        completedAssignments: completed?._count ?? 0,
        averageScore: completed?._avg.score ?? 0,
      };
    });
  }
}
