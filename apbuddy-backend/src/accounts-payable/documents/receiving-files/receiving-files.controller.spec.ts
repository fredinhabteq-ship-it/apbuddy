import { Test, TestingModule } from '@nestjs/testing';
import { ReceivingFilesController } from './receiving-files.controller';
import { ReceivingFilesService } from './receiving-files.service';

describe('ReceivingFilesController', () => {
  let controller: ReceivingFilesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReceivingFilesController],
      providers: [{ provide: ReceivingFilesService, useValue: {} }],
    }).compile();

    controller = module.get<ReceivingFilesController>(ReceivingFilesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
