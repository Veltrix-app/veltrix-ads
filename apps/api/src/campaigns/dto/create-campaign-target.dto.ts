import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCampaignTargetDto {
  @IsString()
  @MaxLength(120)
  listingSlug!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  packageId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
