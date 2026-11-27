import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';

@Injectable()
export class GradesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.grade.findMany({ orderBy: { level: 'asc' } });
  }

  async findOneOrThrow(id: string) {
    const grade = await this.prisma.grade.findUnique({ where: { id } });
    if (!grade) {
      throw new NotFoundException('Grade not found');
    }
    return grade;
  }

  async create(dto: CreateGradeDto) {
    const existing = await this.prisma.grade.findUnique({ where: { level: dto.level } });
    if (existing) {
      throw new ConflictException(`Grade level ${dto.level} already exists`);
    }
    return this.prisma.grade.create({ data: dto });
  }

  async update(id: string, dto: UpdateGradeDto) {
    await this.findOneOrThrow(id);
    return this.prisma.grade.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOneOrThrow(id);
    await this.prisma.grade.delete({ where: { id } });
  }
}
