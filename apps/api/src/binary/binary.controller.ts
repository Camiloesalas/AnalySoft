import { Body, Controller, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import type { AnalyzeResponse } from '@analysoft/types';
import { ApiKeyGuard } from '../auth/api-key.guard';
import { AnalyzeBinaryDto } from './binary.dto';
import { BinaryService } from './binary.service';

@Controller('analyze-binary')
@UseGuards(ApiKeyGuard)
export class BinaryController {
  constructor(private readonly binaryService: BinaryService) {}

  @Post()
  @HttpCode(200)
  async analyzeBinary(@Body() dto: AnalyzeBinaryDto): Promise<AnalyzeResponse> {
    const graph = await this.binaryService.analyzeBinary(dto);
    return { success: true, data: graph };
  }

  @Post('export-zip')
  @HttpCode(200)
  async exportBinaryZip(
    @Body() dto: AnalyzeBinaryDto,
    @Res() res: Response,
  ): Promise<void> {
    const exported = await this.binaryService.exportBinaryWorkspaceZip(dto);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${exported.fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Analysoft-Files-Count', String(exported.filesIncluded));
    res.setHeader('X-Analysoft-Quarantined-Count', String(exported.quarantinedCount));
    res.send(exported.buffer);
  }
}

