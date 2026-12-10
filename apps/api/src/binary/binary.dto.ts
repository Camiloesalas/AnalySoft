import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import type { AnalyzeBinaryRequest, BinaryAuditMode } from '@analysoft/types';

export class AnalyzeBinaryDto implements AnalyzeBinaryRequest {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  binaryPath!: string;

  @IsIn(['audit', 'recover'])
  mode!: BinaryAuditMode;

  @IsBoolean()
  ownershipConfirmed!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(1024)
  outputDir?: string;
}

