import { Test, TestingModule } from '@nestjs/testing';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { InvoiceStreamService } from './invoice-stream.service';

describe('InvoicesController', () => {
  let controller: InvoicesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InvoicesController],
      providers: [
        {
          provide: InvoicesService,
          useValue: {
            // Mock methods of InvoicesService as needed
            someMethod: jest.fn(),
          },
        },
        {
          provide: InvoiceStreamService,
          useValue: {
            // Mock methods of InvoiceStreamService as needed
            getStream: jest.fn(),
            pushEvent: jest.fn(),
          },
        }
      ],
    }).compile();

    controller = module.get<InvoicesController>(InvoicesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
