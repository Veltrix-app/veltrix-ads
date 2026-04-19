import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AccessGuard } from '../auth/access.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AccessContext } from '../auth/auth.types';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { OrganizationsService } from './organizations.service';

@Controller('organizations')
@UseGuards(AccessGuard)
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get()
  list(@CurrentUser() user: AccessContext) {
    return this.organizationsService.listForUser(user.user.id);
  }

  @Post()
  create(
    @CurrentUser() user: AccessContext,
    @Body() body: CreateOrganizationDto,
  ) {
    return this.organizationsService.createForUser(user.user.id, body);
  }

  @Get(':slug')
  findOne(@CurrentUser() user: AccessContext, @Param('slug') slug: string) {
    return this.organizationsService.findBySlugForUser(user.user.id, slug);
  }
}
