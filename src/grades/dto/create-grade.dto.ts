import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateGradeDto {
  @ApiProperty({ minimum: 6, maximum: 9 })
  @IsInt()
  @Min(6)
  @Max(9)
  level: number;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name: string;
}
