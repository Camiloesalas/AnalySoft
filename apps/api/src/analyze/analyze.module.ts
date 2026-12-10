import { Module } from '@nestjs/common';
import { AnalyzeController } from './analyze.controller';
import { AnalyzeService } from './analyze.service';
import { FrameworkDetectorService } from './framework-detector.service';

@Module({
  controllers: [AnalyzeController],
  providers: [AnalyzeService, FrameworkDetectorService],
  exports: [AnalyzeService],
})
export class AnalyzeModule {}
