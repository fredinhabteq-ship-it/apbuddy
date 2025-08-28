import { Module } from '@nestjs/common';
import { Connection } from '@temporalio/client';
import { WorkflowSimulatorService } from './workflow-simulator.service';
import { WorkflowSimulatorController } from './workflow-simulator.controller';
import { PrismaModule } from '@/prisma/prisma.module';
import { TemporalModule } from '@/temporal/temporal.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

@Module({
  imports: [
    PrismaModule,
    TemporalModule.forRoot(),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '../../public/workflow-simulator'),
      serveRoot: '/simulator/static',
    }),
  ],
  controllers: [WorkflowSimulatorController],
  providers: [
    WorkflowSimulatorService, 
    {
      provide: Connection,
      useExisting: 'TEMPORAL_CONNECTION',
    }
  ],
  exports: [WorkflowSimulatorService],
})
export class WorkflowSimulatorModule {}
