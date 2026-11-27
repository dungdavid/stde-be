import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';

@Injectable()
export class TopicsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.topic.findMany({ orderBy: { name: 'asc' } });
  }

  async findOneOrThrow(id: string) {
    const topic = await this.prisma.topic.findUnique({ where: { id } });
    if (!topic) {
      throw new NotFoundException('Topic not found');
    }
    return topic;
  }

  async create(dto: CreateTopicDto) {
    const existing = await this.prisma.topic.findUnique({ where: { slug: dto.slug } });
    if (existing) {
      throw new ConflictException(`Topic slug "${dto.slug}" already exists`);
    }
    return this.prisma.topic.create({ data: dto });
  }

  async update(id: string, dto: UpdateTopicDto) {
    await this.findOneOrThrow(id);
    return this.prisma.topic.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOneOrThrow(id);
    await this.prisma.topic.delete({ where: { id } });
  }
}
