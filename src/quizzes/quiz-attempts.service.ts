import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { QuizAttemptStatus, UserRole, XpReason } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { GamificationService } from '../gamification/gamification.service';
import { QUIZ_BASE_XP, QUIZ_SCORE_BONUS_XP } from '../gamification/gamification.constants';
import { SubmitAnswerDto } from './dto/submit-answer.dto';
import { QuizzesService } from './quizzes.service';

@Injectable()
export class QuizAttemptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
    private readonly quizzesService: QuizzesService,
  ) {}

  async startAttempt(quizId: string, student: AuthenticatedUser) {
    // Enforces the same visibility/membership rules as viewing the quiz --
    // without this, any authenticated student could start an attempt on
    // any quiz by id, including private or unrelated-classroom ones.
    await this.quizzesService.assertCanView(quizId, student);

    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: true },
    });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }
    if (quiz.questions.length === 0) {
      throw new BadRequestException('This quiz has no questions yet');
    }

    let assignmentSubmissionId: string | undefined;
    if (quiz.assignmentId) {
      const submission = await this.prisma.assignmentSubmission.findUnique({
        where: {
          assignmentId_studentId: { assignmentId: quiz.assignmentId, studentId: student.id },
        },
      });
      assignmentSubmissionId = submission?.id;
    }

    return this.prisma.quizAttempt.create({
      data: {
        quizId,
        studentId: student.id,
        assignmentSubmissionId,
        totalQuestions: quiz.questions.length,
      },
    });
  }

  private async getOwnedInProgressAttempt(attemptId: string, student: AuthenticatedUser) {
    const attempt = await this.prisma.quizAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt || attempt.studentId !== student.id) {
      throw new NotFoundException('Quiz attempt not found');
    }
    if (attempt.status !== QuizAttemptStatus.IN_PROGRESS) {
      throw new BadRequestException('This quiz attempt has already been submitted');
    }
    return attempt;
  }

  async submitAnswer(
    attemptId: string,
    questionId: string,
    dto: SubmitAnswerDto,
    student: AuthenticatedUser,
  ) {
    const attempt = await this.getOwnedInProgressAttempt(attemptId, student);

    const question = await this.prisma.quizQuestion.findFirst({
      where: { id: questionId, quizId: attempt.quizId },
      include: { vocabularyCard: true, options: true },
    });
    if (!question) {
      throw new NotFoundException('Question not found in this quiz');
    }

    let isCorrect = false;
    if (dto.selectedOptionId) {
      const option = question.options.find((o) => o.id === dto.selectedOptionId);
      if (!option) {
        throw new BadRequestException('Selected option does not belong to this question');
      }
      isCorrect = option.isCorrect;
    } else if (dto.textAnswer) {
      isCorrect =
        dto.textAnswer.trim().toLowerCase() === question.vocabularyCard.word.trim().toLowerCase();
    } else {
      throw new BadRequestException('Provide either selectedOptionId or textAnswer');
    }

    return this.prisma.quizAnswer.upsert({
      where: {
        quizAttemptId_quizQuestionId: { quizAttemptId: attemptId, quizQuestionId: questionId },
      },
      update: { selectedOptionId: dto.selectedOptionId, textAnswer: dto.textAnswer, isCorrect },
      create: {
        quizAttemptId: attemptId,
        quizQuestionId: questionId,
        selectedOptionId: dto.selectedOptionId,
        textAnswer: dto.textAnswer,
        isCorrect,
      },
    });
  }

  async submit(attemptId: string, student: AuthenticatedUser) {
    const attempt = await this.getOwnedInProgressAttempt(attemptId, student);

    const correctAnswers = await this.prisma.quizAnswer.count({
      where: { quizAttemptId: attemptId, isCorrect: true },
    });
    const score = Math.round((correctAnswers / attempt.totalQuestions) * 100);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.quizAttempt.update({
        where: { id: attemptId },
        data: {
          status: QuizAttemptStatus.SUBMITTED,
          submittedAt: new Date(),
          correctAnswers,
          score,
        },
      });

      const xpAmount = QUIZ_BASE_XP + Math.round((score / 100) * QUIZ_SCORE_BONUS_XP);
      const awarded = await this.gamificationService.awardXp(tx, {
        userId: student.id,
        amount: xpAmount,
        reason: XpReason.QUIZ_COMPLETION,
        sourceType: 'quiz_attempt',
        sourceId: attemptId,
      });
      if (awarded) {
        await this.gamificationService.recordDailyActivity(tx, student.id);
      }

      return updated;
    });
  }

  async getResult(attemptId: string, currentUser: AuthenticatedUser) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: true,
        answers: {
          include: {
            question: { include: { vocabularyCard: true, options: true } },
            selectedOption: true,
          },
        },
      },
    });
    if (!attempt) {
      throw new NotFoundException('Quiz attempt not found');
    }

    const isOwner = attempt.studentId === currentUser.id;
    const isQuizOwner = attempt.quiz.createdById === currentUser.id;
    if (currentUser.role !== UserRole.ADMIN && !isOwner && !isQuizOwner) {
      throw new ForbiddenException('You do not have access to this quiz attempt');
    }

    return attempt;
  }
}
