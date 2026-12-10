import { Module } from '@nestjs/common';
import { AnalyzeModule } from '../analyze/analyze.module';
import { BinaryController } from './binary.controller';
import { BinaryService } from './binary.service';

@Module({
  imports: [AnalyzeModule],
  controllers: [BinaryController],
  providers: [BinaryService],
})
export class BinaryModule {}

