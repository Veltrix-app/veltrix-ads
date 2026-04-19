import { SubmissionStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreateProofDto } from './create-proof.dto';

export class CreateSubmissionDto {
  @IsString()
  @MaxLength(120)
  targetId!: string;

  @IsString()
  @MaxLength(140)
  headline!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  summary?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  internalNote?: string;

  @IsOptional()
  @IsEnum(SubmissionStatus)
  status?: SubmissionStatus;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateProofDto)
  proofs!: CreateProofDto[];
}
