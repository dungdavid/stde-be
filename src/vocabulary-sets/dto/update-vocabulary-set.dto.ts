import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { PublicationStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';
import { CreateVocabularySetDto } from './create-vocabulary-set.dto';

export class UpdateVocabularySetDto extends PartialType(CreateVocabularySetDto) {
  @ApiPropertyOptional({ enum: PublicationStatus })
  @IsOptional()
  @IsEnum(PublicationStatus)
  status?: PublicationStatus;
}
