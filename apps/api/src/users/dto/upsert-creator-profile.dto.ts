import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class UpsertCreatorProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  handle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  niches?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  responseTimeHours?: number;
}
