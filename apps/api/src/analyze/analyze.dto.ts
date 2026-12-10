import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsOptional,
  IsObject,
  IsArray,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { AnalyzerConfig, ScoringWeights } from '@analysoft/types';

export class ScoringWeightsDto implements Partial<ScoringWeights> {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  complexityMultiplier?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  complexityCap?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  circularBase?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  circularStep?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  circularCap?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  fanInMultiplier?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  fanInCap?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  godObjectPenalty?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  domainInstabilityPenalty?: number;
}

export class AnalyzerConfigDto implements Partial<AnalyzerConfig> {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ignore?: string[];

  @IsOptional()
  @IsBoolean()
  extendDefaults?: boolean;

  @IsOptional()
  @IsObject()
  layerOverrides?: Record<string, string>;

  @IsOptional()
  @ValidateNested()
  @Type(() => ScoringWeightsDto)
  scoringWeights?: ScoringWeightsDto;
}

export class AnalyzeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  projectPath!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => AnalyzerConfigDto)
  config?: AnalyzerConfigDto;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  userId?: string;
}
