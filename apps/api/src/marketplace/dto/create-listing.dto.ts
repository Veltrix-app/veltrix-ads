import { ListingStatus, ListingType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreatePackageDto } from './create-package.dto';

export class CreateListingDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  organizationSlug?: string;

  @IsString()
  @MaxLength(120)
  title!: string;

  @IsString()
  @MaxLength(500)
  summary!: string;

  @IsEnum(ListingType)
  type!: ListingType;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  basePrice!: number;

  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @IsOptional()
  @IsEnum(ListingStatus)
  status?: ListingStatus;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreatePackageDto)
  packages!: CreatePackageDto[];
}
