import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddCardDto {
  @ApiProperty()
  @IsUUID()
  vocabularyCardId: string;
}
