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
import { AddCardDto } from './dto/add-card.dto';
import { CreateVocabularySetDto } from './dto/create-vocabulary-set.dto';
import { UpdateVocabularySetDto } from './dto/update-vocabulary-set.dto';
import { VocabularySetQueryDto } from './dto/vocabulary-set-query.dto';
import { VocabularySetsService } from './vocabulary-sets.service';

@ApiTags('vocabulary-sets')
@Controller('vocabulary-sets')
export class VocabularySetsController {
  constructor(private readonly vocabularySetsService: VocabularySetsService) {}

  @Get()
  @ApiOperation({ summary: 'Browse vocabulary sets visible to the current user' })
  findAll(@Query() query: VocabularySetQueryDto, @CurrentUser() user: AuthenticatedUser) {
    return this.vocabularySetsService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a vocabulary set with its ordered cards' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.vocabularySetsService.findOneOrThrow(id, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a vocabulary set' })
  create(@Body() dto: CreateVocabularySetDto, @CurrentUser() user: AuthenticatedUser) {
    return this.vocabularySetsService.create(dto, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a vocabulary set you own' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVocabularySetDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vocabularySetsService.update(id, dto, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete (soft) a vocabulary set you own' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.vocabularySetsService.remove(id, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/cards')
  @ApiOperation({ summary: 'Add a vocabulary card to a set you own' })
  addCard(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddCardDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vocabularySetsService.addCard(id, dto, user);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Delete(':id/cards/:cardId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a vocabulary card from a set you own' })
  removeCard(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.vocabularySetsService.removeCard(id, cardId, user);
  }
}
