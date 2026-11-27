import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export class CreateVocabularyCardDto {
  @ApiProperty({ example: 'mother' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  word: string;

  @ApiPropertyOptional({ example: '/ˈmʌð.ər/' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  phonetic?: string;

  @ApiProperty({ example: 'mẹ' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  meaningVi: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  definitionEn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  exampleEn?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  exampleVi?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl()
  audioUrl?: string;
}
