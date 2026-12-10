import type { BinaryExtractionInfo, BinaryTechnology } from '@analysoft/types';

export interface AdapterExtractParams {
  binaryPath: string;
  asarPath: string | null;
  outputDir: string;
}

export interface BinaryAdapter {
  name: string;
  supports(tech: BinaryTechnology, asarPath: string | null): boolean;
  extract(params: AdapterExtractParams): Promise<BinaryExtractionInfo>;
}

