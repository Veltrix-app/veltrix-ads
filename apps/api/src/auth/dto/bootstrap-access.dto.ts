import { OrganizationType } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class BootstrapAccessDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  displayName?: string;

  @IsString()
  @MaxLength(120)
  organizationName!: string;

  @IsEnum(OrganizationType)
  organizationType!: OrganizationType;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  organizationSlug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  organizationDescription?: string;

  @IsOptional()
  @IsBoolean()
  createCreatorProfile?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  creatorHandle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  creatorBio?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  creatorNiches?: string[];
}
