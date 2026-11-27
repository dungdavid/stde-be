import { Module } from '@nestjs/common';
import { LearningController } from './learning.controller';
import { LearningService } from './learning.service';
import {
  SPACED_REPETITION_CONFIG,
  defaultSpacedRepetitionConfig,
} from './spaced-repetition.config';
import { SpacedRepetitionService } from './spaced-repetition.service';

@Module({
  controllers: [LearningController],
  providers: [
    LearningService,
    SpacedRepetitionService,
    { provide: SPACED_REPETITION_CONFIG, useValue: defaultSpacedRepetitionConfig },
  ],
  exports: [LearningService],
})
export class LearningModule {}
