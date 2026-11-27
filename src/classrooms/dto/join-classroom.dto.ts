import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class JoinClassroomDto {
  @ApiProperty({ example: 'DEV1234' })
  @IsString()
  @Length(4, 16)
  inviteCode: string;
}
