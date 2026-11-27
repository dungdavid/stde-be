import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { ClassroomsService } from './classrooms.service';
import { CreateClassroomDto } from './dto/create-classroom.dto';
import { JoinClassroomDto } from './dto/join-classroom.dto';
import { UpdateClassroomDto } from './dto/update-classroom.dto';

@ApiTags('classrooms')
@Controller('classrooms')
export class ClassroomsController {
  constructor(private readonly classroomsService: ClassroomsService) {}

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a classroom with a generated invite code' })
  create(@Body() dto: CreateClassroomDto, @CurrentUser() user: AuthenticatedUser) {
    return this.classroomsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List classrooms visible to the current user' })
  findAll(@Query() query: PaginationQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.classroomsService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a classroom by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.classroomsService.findOneOrThrow(id, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update or archive a classroom you own' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClassroomDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.classroomsService.update(id, dto, user);
  }

  @Roles(UserRole.STUDENT)
  @Post('join')
  @ApiOperation({ summary: 'Join a classroom using an invite code' })
  join(@Body() dto: JoinClassroomDto, @CurrentUser() user: AuthenticatedUser) {
    return this.classroomsService.join(dto, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Get(':id/students')
  @ApiOperation({ summary: 'List active students in a classroom you own' })
  listStudents(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.classroomsService.listStudents(id, query, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Delete(':id/members/:studentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a student from a classroom you own' })
  removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.classroomsService.removeMember(id, studentId, user);
  }
}
