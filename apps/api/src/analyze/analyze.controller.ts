import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  HttpException,
  InternalServerErrorException,
  UseGuards,
  Logger,
} from '@nestjs/common';
import { AnalyzeService } from './analyze.service';
import { AnalyzeDto } from './analyze.dto';
import { ApiKeyGuard } from '../auth/api-key.guard';
import type { AnalyzeResponse } from '@analysoft/types';

@Controller('analyze')
@UseGuards(ApiKeyGuard)
export class AnalyzeController {
  private readonly logger = new Logger(AnalyzeController.name);

  constructor(private readonly analyzeService: AnalyzeService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async analyze(@Body() dto: AnalyzeDto): Promise<AnalyzeResponse> {
    try {
      const data = await this.analyzeService.analyze(dto);
      return { success: true, data };
    } catch (error: unknown) {
      this.logger.error('Analysis failed', error);

      if (error instanceof HttpException) throw error;

      throw new InternalServerErrorException('Analysis failed due to an internal error');
    }
  }
}
