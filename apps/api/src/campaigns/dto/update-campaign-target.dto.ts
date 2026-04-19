import { CampaignTargetStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateCampaignTargetDto {
  @IsOptional()
  @IsEnum(CampaignTargetStatus)
  status?: CampaignTargetStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
