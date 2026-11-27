import { PartialType } from '@nestjs/swagger';
import { CreateVocabularyCardDto } from './create-vocabulary-card.dto';

export class UpdateVocabularyCardDto extends PartialType(CreateVocabularyCardDto) {}
