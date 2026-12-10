import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { AnalyzeController } from './analyze.controller';
import type { AnalyzeService } from './analyze.service';
import type { ProjectGraph } from '@analysoft/types';

describe('AnalyzeController', () => {
  it('returns success envelope with graph data when analysis succeeds', async () => {
    const fakeGraph = { meta: { projectName: 'demo' }, nodes: [], edges: [] } as unknown as ProjectGraph;
    const mockService = {
      analyze: jest.fn().mockResolvedValue(fakeGraph),
    } as unknown as AnalyzeService;
    const controller = new AnalyzeController(mockService);

    const response = await controller.analyze({ projectPath: '/tmp/demo' });

    expect(response).toEqual({ success: true, data: fakeGraph });
  });

  it('rethrows NestJS HttpException without masking status', async () => {
    const mockService = {
      analyze: jest.fn().mockRejectedValue(new BadRequestException('Invalid project path')),
    } as unknown as AnalyzeService;
    const controller = new AnalyzeController(mockService);

    await expect(controller.analyze({ projectPath: '/tmp/bad' })).rejects.toThrow(BadRequestException);
  });

  it('sanitizes unexpected internal errors instead of leaking raw error messages', async () => {
    const mockService = {
      analyze: jest.fn().mockRejectedValue(new Error('ENOENT: C:\\internal\\secret\\db.sqlite')),
    } as unknown as AnalyzeService;
    const controller = new AnalyzeController(mockService);

    await expect(controller.analyze({ projectPath: '/tmp/demo' })).rejects.toThrow(
      InternalServerErrorException,
    );
  });
});

