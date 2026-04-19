import { IsOptional, IsString } from 'class-validator';

export class ListOperationsDto {
  @IsOptional()
  @IsString()
  organizationSlug?: string;
}
