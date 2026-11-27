import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).+$/;

export class RegisterDto {
  @ApiProperty({ example: 'student@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Secret123', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(PASSWORD_REGEX, {
    message: 'password must contain at least one letter and one number',
  })
  password: string;

  @ApiProperty({ example: 'Nguyen Van A' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName: string;

  @ApiPropertyOptional({ enum: [UserRole.STUDENT, UserRole.TEACHER], default: UserRole.STUDENT })
  @IsOptional()
  @IsIn([UserRole.STUDENT, UserRole.TEACHER])
  role?: typeof UserRole.STUDENT | typeof UserRole.TEACHER;

  @ApiPropertyOptional({ minimum: 6, maximum: 9, description: 'Required for students' })
  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(9)
  gradeLevel?: number;
}
