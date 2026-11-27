import { ApiPropertyOptional } from '@nestjs/swagger';
import { LearningStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class ProgressQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  vocabularySetId?: string;

  @ApiPropertyOptional({ enum: LearningStatus })
  @IsOptional()
  @IsEnum(LearningStatus)
  status?: LearningStatus;
}
