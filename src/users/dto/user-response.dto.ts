import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole, UserStatus } from '@prisma/client';

export class UserProfileDto {
  @ApiProperty() fullName: string;
  @ApiPropertyOptional() avatarUrl?: string | null;
  @ApiPropertyOptional() dateOfBirth?: Date | null;
  @ApiPropertyOptional() gradeLevel?: number | null;
  @ApiPropertyOptional() school?: string | null;
  @ApiPropertyOptional() bio?: string | null;
}

export class UserResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() email: string;
  @ApiProperty({ enum: UserRole }) role: UserRole;
  @ApiProperty({ enum: UserStatus }) status: UserStatus;
  @ApiProperty() createdAt: Date;
  @ApiPropertyOptional({ type: UserProfileDto }) profile?: UserProfileDto | null;
}
