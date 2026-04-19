import { ProofStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProofReviewDto {
  @IsOptional()
  @IsEnum(ProofStatus)
  status?: ProofStatus;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reviewNote?: string;
}
