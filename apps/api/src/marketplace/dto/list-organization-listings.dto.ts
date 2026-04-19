import { ListingStatus } from '@prisma/client';
import { IsEnum, IsOptional } from 'class-validator';

export class ListOrganizationListingsDto {
  @IsOptional()
  @IsEnum(ListingStatus)
  status?: ListingStatus;
}
