import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { SubmitAnswerDto } from './dto/submit-answer.dto';
import { QuizAttemptsService } from './quiz-attempts.service';

@ApiTags('quiz-attempts')
@Controller('quiz-attempts')
export class QuizAttemptsController {
  constructor(private readonly quizAttemptsService: QuizAttemptsService) {}

  @Roles(UserRole.STUDENT)
  @Post(':id/answers/:questionId')
  @ApiOperation({ summary: 'Submit (or replace) my answer for a question in this attempt' })
  submitAnswer(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @Body() dto: SubmitAnswerDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.quizAttemptsService.submitAnswer(id, questionId, dto, user);
  }

  @Roles(UserRole.STUDENT)
  @Post(':id/submit')
  @ApiOperation({ summary: 'Finalize and score my quiz attempt' })
  submit(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizAttemptsService.submit(id, user);
  }

  @Get(':id/result')
  @ApiOperation({ summary: 'Get the detailed result of a submitted quiz attempt' })
  getResult(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizAttemptsService.getResult(id, user);
  }
}
