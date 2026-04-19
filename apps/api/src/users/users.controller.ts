import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { AccessGuard } from '../auth/access.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AccessContext } from '../auth/auth.types';
import { UpsertCreatorProfileDto } from './dto/upsert-creator-profile.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(AccessGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser() user: AccessContext) {
    return this.usersService.getMe(user.user.id);
  }

  @Put('me/creator-profile')
  upsertCreatorProfile(
    @CurrentUser() user: AccessContext,
    @Body() body: UpsertCreatorProfileDto,
  ) {
    return this.usersService.upsertCreatorProfile(user.user.id, body);
  }
}
