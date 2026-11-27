import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SubmitAnswerDto {
  @ApiPropertyOptional({ description: 'Required for option-based question types' })
  @IsOptional()
  @IsUUID()
  selectedOptionId?: string;

  @ApiPropertyOptional({ description: 'Required for the SPELLING question type' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  textAnswer?: string;
}
