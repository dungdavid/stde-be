import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PaginatedResponseDto } from '../common/dto/paginated-response.dto';
import { generateInviteCode } from '../common/utils/invite-code.util';
import { PrismaService } from '../database/prisma.service';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateClassroomDto } from './dto/create-classroom.dto';
import { JoinClassroomDto } from './dto/join-classroom.dto';
import { UpdateClassroomDto } from './dto/update-classroom.dto';

interface ListQuery {
  page: number;
  limit: number;
  skip: number;
}

@Injectable()
export class ClassroomsService {
  constructor(private readonly prisma: PrismaService) {}

  private async generateUniqueInviteCode(): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateInviteCode();
      const existing = await this.prisma.classroom.findUnique({ where: { inviteCode: code } });
      if (!existing) {
        return code;
      }
    }
    throw new ConflictException('Could not generate a unique invite code, please retry');
  }

  async create(dto: CreateClassroomDto, teacher: AuthenticatedUser) {
    const inviteCode = await this.generateUniqueInviteCode();
    return this.prisma.classroom.create({
      data: { name: dto.name, description: dto.description, teacherId: teacher.id, inviteCode },
    });
  }

  async findAll(query: ListQuery, currentUser: AuthenticatedUser) {
    const where: Prisma.ClassroomWhereInput =
      currentUser.role === UserRole.ADMIN
        ? {}
        : currentUser.role === UserRole.TEACHER
          ? { teacherId: currentUser.id }
          : { members: { some: { studentId: currentUser.id, isActive: true } } };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.classroom.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { members: true } } },
      }),
      this.prisma.classroom.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async findOneOrThrow(id: string, currentUser: AuthenticatedUser) {
    const classroom = await this.prisma.classroom.findUnique({ where: { id } });
    if (!classroom) {
      throw new NotFoundException('Classroom not found');
    }
    await this.assertCanView(classroom, currentUser);
    return classroom;
  }

  private async assertCanView(
    classroom: { id: string; teacherId: string },
    currentUser: AuthenticatedUser,
  ) {
    if (currentUser.role === UserRole.ADMIN) return;
    if (classroom.teacherId === currentUser.id) return;
    const membership = await this.prisma.classroomMember.findUnique({
      where: { classroomId_studentId: { classroomId: classroom.id, studentId: currentUser.id } },
    });
    if (!membership || !membership.isActive) {
      throw new ForbiddenException('You do not have access to this classroom');
    }
  }

  private assertIsOwner(teacherId: string, currentUser: AuthenticatedUser) {
    if (currentUser.role === UserRole.ADMIN) return;
    if (teacherId !== currentUser.id) {
      throw new ForbiddenException('You do not own this classroom');
    }
  }

  async update(id: string, dto: UpdateClassroomDto, currentUser: AuthenticatedUser) {
    const classroom = await this.prisma.classroom.findUnique({ where: { id } });
    if (!classroom) {
      throw new NotFoundException('Classroom not found');
    }
    this.assertIsOwner(classroom.teacherId, currentUser);
    return this.prisma.classroom.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        isArchived: dto.isArchived,
      },
    });
  }

  async join(dto: JoinClassroomDto, student: AuthenticatedUser) {
    const classroom = await this.prisma.classroom.findUnique({
      where: { inviteCode: dto.inviteCode },
    });
    if (!classroom) {
      throw new NotFoundException('Invalid invite code');
    }
    if (classroom.isArchived) {
      throw new BadRequestException('This classroom is archived and no longer accepts students');
    }

    const existing = await this.prisma.classroomMember.findUnique({
      where: { classroomId_studentId: { classroomId: classroom.id, studentId: student.id } },
    });

    if (existing?.isActive) {
      throw new ConflictException('You have already joined this classroom');
    }

    if (existing) {
      return this.prisma.classroomMember.update({
        where: { id: existing.id },
        data: { isActive: true, removedAt: null, joinedAt: new Date() },
      });
    }

    return this.prisma.classroomMember.create({
      data: { classroomId: classroom.id, studentId: student.id },
    });
  }

  async listStudents(classroomId: string, query: ListQuery, currentUser: AuthenticatedUser) {
    const classroom = await this.prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom) {
      throw new NotFoundException('Classroom not found');
    }
    this.assertIsOwner(classroom.teacherId, currentUser);

    const where = { classroomId, isActive: true };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.classroomMember.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: { joinedAt: 'asc' },
        include: {
          // select (not include) on the nested relation to keep passwordHash out.
          student: { select: { id: true, email: true, role: true, profile: true } },
        },
      }),
      this.prisma.classroomMember.count({ where }),
    ]);
    return new PaginatedResponseDto(items, total, query.page, query.limit);
  }

  async removeMember(classroomId: string, studentId: string, currentUser: AuthenticatedUser) {
    const classroom = await this.prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom) {
      throw new NotFoundException('Classroom not found');
    }
    this.assertIsOwner(classroom.teacherId, currentUser);

    const membership = await this.prisma.classroomMember.findUnique({
      where: { classroomId_studentId: { classroomId, studentId } },
    });
    if (!membership || !membership.isActive) {
      throw new NotFoundException('Student is not a member of this classroom');
    }

    await this.prisma.classroomMember.update({
      where: { id: membership.id },
      data: { isActive: false, removedAt: new Date() },
    });
  }
}
