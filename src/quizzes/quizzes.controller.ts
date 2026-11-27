import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateQuizDto } from './dto/create-quiz.dto';
import { QuizQueryDto } from './dto/quiz-query.dto';
import { QuizAttemptsService } from './quiz-attempts.service';
import { QuizzesService } from './quizzes.service';

@ApiTags('quizzes')
@Controller('quizzes')
export class QuizzesController {
  constructor(
    private readonly quizzesService: QuizzesService,
    private readonly quizAttemptsService: QuizAttemptsService,
  ) {}

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a quiz with questions and options' })
  create(@Body() dto: CreateQuizDto, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzesService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List quizzes visible to the current user' })
  findAll(@Query() query: QuizQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzesService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a quiz with its questions (answers hidden for students)' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizzesService.findOneOrThrow(id, user);
  }

  @Roles(UserRole.STUDENT)
  @Post(':id/attempts')
  @ApiOperation({ summary: 'Start a quiz attempt' })
  startAttempt(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.quizAttemptsService.startAttempt(id, user);
  }
}
