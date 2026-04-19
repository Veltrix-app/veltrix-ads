import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { DisputePriority } from '@prisma/client';
import type { DisputeResolutionAction } from '../dispute-flow';

export enum DisputeResolutionActionInput {
  INVESTIGATE = 'INVESTIGATE',
  RELEASE = 'RELEASE',
  REFUND = 'REFUND',
}

export class UpdateDisputeCaseDto {
  @IsEnum(DisputeResolutionActionInput)
  action!: DisputeResolutionAction;

  @IsOptional()
  @IsEnum(DisputePriority)
  priority?: DisputePriority;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
