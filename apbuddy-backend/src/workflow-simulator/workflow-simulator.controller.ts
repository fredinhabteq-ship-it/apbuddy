import { Controller, Post, Get, Res } from '@nestjs/common';
import { WorkflowSimulatorService } from './workflow-simulator.service';
import { Response } from 'express';
import { join } from 'path';

@Controller('simulator')
export class WorkflowSimulatorController {
  constructor(private readonly svc: WorkflowSimulatorService) {}

  @Get()
  index(@Res() res: Response) {
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Workflow Simulator</title>
      </head>
      <body>
        <h1>Workflow Simulator</h1>
        <p>Trigger demo scenarios:</p>
        <button onclick="run('demo/invoice-matching')">Invoice Matching Demo</button>
        <button onclick="run('demo/invoice-approval')">Invoice Approval Demo</button>
        <button onclick="run('demo/vendor-onboarding')">Vendor Onboarding Demo</button>
        <pre id="result"></pre>
        <script>
          async function run(path) {
            const res = await fetch('/simulator/' + path, {method: 'POST'});
            const txt = await res.text();
            document.getElementById('result').textContent = txt;
          }
        </script>
      </body>
      </html>
    `);
  }

  @Post('demo/invoice-matching')
  demoMatching() {
    return this.svc.demoInvoiceMatchingFlow();
  }

  @Post('demo/invoice-approval')
  demoApproval() {
    return this.svc.demoInvoiceApprovalFlow();
  }

  @Post('demo/vendor-onboarding')
  demoOnboarding() {
    return this.svc.demoVendorOnboardingFlow();
  }
}
