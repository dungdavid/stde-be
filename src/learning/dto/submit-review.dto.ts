import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReviewResult } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SubmitReviewDto {
  @ApiProperty()
  @IsUUID()
  vocabularyCardId: string;

  @ApiProperty({ enum: ReviewResult })
  @IsEnum(ReviewResult)
  result: ReviewResult;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  learningSessionId?: string;

  @ApiPropertyOptional({
    description: 'Client-supplied key to safely retry this exact review without double-counting',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}
