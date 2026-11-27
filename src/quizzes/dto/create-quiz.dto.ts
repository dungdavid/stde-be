import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuizQuestionType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class CreateQuizOptionDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  text: string;

  @ApiProperty()
  @IsBoolean()
  isCorrect: boolean;
}

const OPTION_BASED_TYPES: QuizQuestionType[] = [
  QuizQuestionType.MULTIPLE_CHOICE,
  QuizQuestionType.LISTENING,
  QuizQuestionType.IMAGE_TO_WORD,
  QuizQuestionType.WORD_TO_MEANING,
];

export class CreateQuizQuestionDto {
  @ApiProperty()
  @IsUUID()
  vocabularyCardId: string;

  @ApiProperty({ enum: QuizQuestionType })
  @IsEnum(QuizQuestionType)
  type: QuizQuestionType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  prompt?: string;

  @ApiPropertyOptional({ type: [CreateQuizOptionDto] })
  @ValidateIf((question: CreateQuizQuestionDto) => OPTION_BASED_TYPES.includes(question.type))
  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => CreateQuizOptionDto)
  options?: CreateQuizOptionDto[];
}

export class CreateQuizDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  title: string;

  @ApiProperty()
  @IsUUID()
  vocabularySetId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assignmentId?: string;

  @ApiProperty({ type: [CreateQuizQuestionDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateQuizQuestionDto)
  questions: CreateQuizQuestionDto[];
}
