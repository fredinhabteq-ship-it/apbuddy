import { repl } from '@nestjs/core';
import { AppModule } from '@/app.module';
import { NestFactory } from '@nestjs/core';
import { WorkflowSimulatorService } from '@/workflow-simulator/workflow-simulator.service';

async function bootstrap() {
  const appCtx = await NestFactory.createApplicationContext(AppModule);
  const simulator = appCtx.get(WorkflowSimulatorService);
  const replServer = await repl(AppModule);
  Object.assign(replServer.context, simulator.getReplContext(), { app: appCtx });
  console.log('\nWorkflow simulator helpers loaded');
}

bootstrap();
