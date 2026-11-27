import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { DueReviewsQueryDto } from './dto/due-reviews-query.dto';
import { ProgressQueryDto } from './dto/progress-query.dto';
import { StartSessionDto } from './dto/start-session.dto';
import { SubmitReviewDto } from './dto/submit-review.dto';
import { LearningService } from './learning.service';

@ApiTags('learning')
@Controller('learning')
export class LearningController {
  constructor(private readonly learningService: LearningService) {}

  @Post('sessions')
  @ApiOperation({ summary: 'Start a learning session' })
  startSession(@Body() dto: StartSessionDto, @CurrentUser() user: AuthenticatedUser) {
    return this.learningService.startSession(user.id, dto);
  }

  @Get('sessions')
  @ApiOperation({ summary: 'List my learning sessions' })
  listSessions(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.learningService.listSessions(user.id, query);
  }

  @Post('sessions/:id/end')
  @ApiOperation({ summary: 'End a learning session' })
  endSession(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.learningService.endSession(user.id, id);
  }

  @Get('progress')
  @ApiOperation({ summary: 'Get my learning progress' })
  getProgress(@Query() query: ProgressQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.learningService.getProgress(user.id, query);
  }

  @Get('due-reviews')
  @ApiOperation({ summary: 'Get cards due for review now' })
  getDueReviews(@Query() query: DueReviewsQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.learningService.getDueReviews(user.id, query);
  }

  @Post('reviews')
  @ApiOperation({ summary: 'Submit the result of reviewing a card' })
  submitReview(@Body() dto: SubmitReviewDto, @CurrentUser() user: AuthenticatedUser) {
    return this.learningService.submitReview(user.id, dto);
  }

  @Get('history')
  @ApiOperation({ summary: 'Get my review history' })
  getHistory(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.learningService.getHistory(user.id, query);
  }
}
