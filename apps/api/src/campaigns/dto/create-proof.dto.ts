import { IsString, IsUrl, IsOptional, MaxLength } from 'class-validator';

export class CreateProofDto {
  @IsString()
  @MaxLength(120)
  label!: string;

  @IsUrl({
    require_tld: false,
  })
  url!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}
