import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { GamificationService } from './gamification.service';

@ApiTags('gamification')
@Controller('gamification')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get my XP, level, streaks, and unlocked achievements' })
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.gamificationService.getProfile(user.id);
  }
}
