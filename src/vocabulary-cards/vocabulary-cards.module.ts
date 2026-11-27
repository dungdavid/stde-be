import { Module } from '@nestjs/common';
import { VocabularyCardsController } from './vocabulary-cards.controller';
import { VocabularyCardsService } from './vocabulary-cards.service';

@Module({
  controllers: [VocabularyCardsController],
  providers: [VocabularyCardsService],
  exports: [VocabularyCardsService],
})
export class VocabularyCardsModule {}
