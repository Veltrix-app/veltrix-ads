import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessGuard } from '../auth/access.guard';
import type { AccessContext } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateListingDto } from './dto/create-listing.dto';
import { ListMarketplaceListingsDto } from './dto/list-marketplace-listings.dto';
import { ListOrganizationListingsDto } from './dto/list-organization-listings.dto';
import { MarketplaceService } from './marketplace.service';

@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Get('listings')
  listPublic(@Query() query: ListMarketplaceListingsDto) {
    return this.marketplaceService.listPublicListings(query);
  }

  @Get('listings/:slug')
  getBySlug(@Param('slug') slug: string) {
    return this.marketplaceService.getListingBySlug(slug);
  }

  @Get('organizations/:organizationSlug/listings')
  @UseGuards(AccessGuard)
  listOrganizationListings(
    @CurrentUser() user: AccessContext,
    @Param('organizationSlug') organizationSlug: string,
    @Query() query: ListOrganizationListingsDto,
  ) {
    return this.marketplaceService.listOrganizationListings(
      user,
      organizationSlug,
      query,
    );
  }

  @Post('listings')
  @UseGuards(AccessGuard)
  createListing(
    @CurrentUser() user: AccessContext,
    @Body() body: CreateListingDto,
  ) {
    return this.marketplaceService.createListing(user, body);
  }
}
