import { ListingType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString, Max, Min } from 'class-validator';

export class ListMarketplaceListingsDto {
  @IsOptional()
  @IsEnum(ListingType)
  type?: ListingType;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  organizationSlug?: string;

  @IsOptional()
  @IsString()
  creatorHandle?: string;

  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(30)
  limit?: number;
}
