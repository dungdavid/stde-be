import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class StartSessionDto {
  @ApiPropertyOptional({ description: 'Set when this session is part of a teacher assignment' })
  @IsOptional()
  @IsUUID()
  assignmentId?: string;
}
