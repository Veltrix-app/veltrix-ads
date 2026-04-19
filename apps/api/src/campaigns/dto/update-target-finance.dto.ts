import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export enum CampaignTargetFinanceAction {
  FUND = 'FUND',
  HOLD = 'HOLD',
  RELEASE = 'RELEASE',
  DISPUTE = 'DISPUTE',
  REFUND = 'REFUND',
}

export class UpdateTargetFinanceDto {
  @IsEnum(CampaignTargetFinanceAction)
  action!: CampaignTargetFinanceAction;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  note?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  actedAt?: Date;
}
