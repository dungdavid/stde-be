import { User, UserProfile } from '@prisma/client';
import { AuthUserDto } from './dto/auth-response.dto';

type UserWithProfile = User & { profile: UserProfile | null };

export function toAuthUserDto(user: UserWithProfile): AuthUserDto {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.profile?.fullName ?? '',
  };
}
