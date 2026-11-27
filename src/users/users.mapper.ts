import { User, UserProfile } from '@prisma/client';
import { UserResponseDto } from './dto/user-response.dto';

type UserWithProfile = User & { profile: UserProfile | null };

export function toUserResponseDto(user: UserWithProfile): UserResponseDto {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
    profile: user.profile
      ? {
          fullName: user.profile.fullName,
          avatarUrl: user.profile.avatarUrl,
          dateOfBirth: user.profile.dateOfBirth,
          gradeLevel: user.profile.gradeLevel,
          school: user.profile.school,
          bio: user.profile.bio,
        }
      : null,
  };
}
