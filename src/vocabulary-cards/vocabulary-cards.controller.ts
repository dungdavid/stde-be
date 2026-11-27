import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { CreateVocabularyCardDto } from './dto/create-vocabulary-card.dto';
import { UpdateVocabularyCardDto } from './dto/update-vocabulary-card.dto';
import { VocabularyCardQueryDto } from './dto/vocabulary-card-query.dto';
import { VocabularyCardsService } from './vocabulary-cards.service';

@ApiTags('vocabulary-cards')
@Controller('vocabulary-cards')
export class VocabularyCardsController {
  constructor(private readonly vocabularyCardsService: VocabularyCardsService) {}

  @Get()
  @ApiOperation({ summary: 'Search vocabulary cards' })
  findAll(@Query() query: VocabularyCardQueryDto) {
    return this.vocabularyCardsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a vocabulary card by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.vocabularyCardsService.findOneOrThrow(id);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a vocabulary card' })
  create(@Body() dto: CreateVocabularyCardDto, @CurrentUser() user: AuthenticatedUser) {
    return this.vocabularyCardsService.create(dto, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a vocabulary card you created' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVocabularyCardDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vocabularyCardsService.update(id, dto, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete (soft) a vocabulary card you created' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.vocabularyCardsService.remove(id, user);
  }
}
