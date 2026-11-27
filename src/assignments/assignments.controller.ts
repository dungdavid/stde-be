import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';

@ApiTags('assignments')
@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Assign a vocabulary set to a classroom' })
  create(@Body() dto: CreateAssignmentDto, @CurrentUser() user: AuthenticatedUser) {
    return this.assignmentsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List assignments visible to the current user' })
  findAll(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.assignmentsService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an assignment by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.assignmentsService.findOneOrThrow(id, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update an assignment you created' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAssignmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assignmentsService.update(id, dto, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Get(':id/submissions')
  @ApiOperation({ summary: 'List submissions for an assignment you created' })
  getSubmissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.assignmentsService.getSubmissions(id, query, user);
  }

  @Roles(UserRole.STUDENT)
  @Post(':id/start')
  @ApiOperation({ summary: 'Start my submission for an assignment' })
  start(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.assignmentsService.start(id, user);
  }

  @Roles(UserRole.STUDENT)
  @Post(':id/complete')
  @ApiOperation({ summary: 'Complete my submission for an assignment (server-scored)' })
  complete(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.assignmentsService.complete(id, user);
  }
}
