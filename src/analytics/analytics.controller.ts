import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Roles(UserRole.STUDENT)
  @Get('student/me')
  @ApiOperation({ summary: 'Get my own learning analytics' })
  getMyAnalytics(@CurrentUser() user: AuthenticatedUser) {
    return this.analyticsService.getMyAnalytics(user.id);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Get('classrooms/:id')
  @ApiOperation({ summary: 'Get aggregate analytics for a classroom you own' })
  getClassroomAnalytics(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.getClassroomAnalytics(id, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Get('classrooms/:id/students')
  @ApiOperation({ summary: 'Get per-student analytics for a classroom you own' })
  getClassroomStudentsAnalytics(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.getClassroomStudentsAnalytics(id, user);
  }
}
