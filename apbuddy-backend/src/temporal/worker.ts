import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import {
  DefaultLogger,
  NativeConnection,
  Worker,
  WorkerOptions,
} from '@temporalio/worker';
import { AppModule } from '@/app.module';
import { MatchingActivities } from '@/workflows/activities/matching.activities';
import { ApprovalActivities } from '@/workflows/activities/approval.activities';
import { VendorActivities } from '@/workflows/activities/vendor.activities';
import { PendingContentActivities } from '@/workflows/activities/pending-content.activities';
import { ConfigService } from '@nestjs/config';

const logger = new Logger('TemporalWorker');

// ---------- tiny helpers ----------------------------------------------------

function logBanner(title: string, obj: unknown) {
  logger.log(`\n━━━ ${title} ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  logger.debug(obj);
  logger.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

async function safe<T>(step: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    logger.error(`❌  FAILED during "${step}"`);
    logger.error((err as Error).stack || String(err));
    throw err; // re-throw so outer logic can decide what to do
  }
}

// ---------- bootstrap -------------------------------------------------------

async function bootstrap() {
  
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  const config = app.get(ConfigService);

  if (config.get<string>('TEMPORAL_ENABLED') !== 'true') {
    logger.warn('TEMPORAL_ENABLED is not true – worker exiting');
    await app.close();
    return;
  }

  const namespace = config.get<string>('TEMPORAL_NAMESPACE', 'default');
  const address = config.get<string>('TEMPORAL_ADDRESS', 'localhost:7233');
  const apiKey = config.get<string>('TEMPORAL_API_KEY') ?? config.get<string>('TEMPORAL_TOKEN');

  // -- 1️⃣  show our environment ------------------------------------------------
  logBanner('ENV', {
    TEMPORAL_ENABLED: 'true',
    TEMPORAL_ADDRESS: address,
    TEMPORAL_NAMESPACE: namespace,
    TEMPORAL_API_KEY_present: Boolean(apiKey),
  });

  // -- 2️⃣  connect ------------------------------------------------------------
  const connection = await safe('NativeConnection.connect', async () =>
    NativeConnection.connect({
      address,
      tls: {}, // Temporal Cloud requires TLS; empty object = defaults
      apiKey,
      metadata: { 'temporal-namespace': namespace ?? 'default' },
    }),
  );

  logger.log('✅  NativeConnection established');

  // -- 3️⃣  spin up Nest DI so we can grab Activity classes --------------------

  // Helpers to avoid repeating ourselves
  const get = <T>(cls: new (...args: never[]) => T): T => app.get(cls);
  const mkWorker = async (opts: WorkerOptions) =>
    safe(`Worker.create(${opts.taskQueue})`, () =>
      Worker.create({
        ...opts,
        connection,
        namespace,
      }),
    );

  // -- 4️⃣  create all Workers --------------------------------------------------
  const workers = await Promise.all([
    mkWorker({
      taskQueue: 'invoice-matching',
      workflowsPath: require.resolve('../workflows/invoice-matching.workflow'),
      activities: {
        runMatching: get(MatchingActivities).runMatching.bind(
          get(MatchingActivities),
        ),
        flagNeedsReview: get(MatchingActivities).flagNeedsReview.bind(
          get(MatchingActivities),
        ),
        refreshMatchingThresholds: get(
          MatchingActivities,
        ).refreshMatchingThresholds.bind(get(MatchingActivities)),
      },
    }),
    mkWorker({
      taskQueue: 'invoice-approval',
      workflowsPath: require.resolve('../workflows/approval.workflow'),
      activities: {
        fetchMatrix: get(ApprovalActivities).fetchMatrix.bind(
          get(ApprovalActivities),
        ),
        createApprovals: get(ApprovalActivities).createApprovals.bind(
          get(ApprovalActivities),
        ),
        sendApprovalRequest: get(ApprovalActivities).sendApprovalRequest.bind(
          get(ApprovalActivities),
        ),
        recordApprovalResponse: get(
          ApprovalActivities,
        ).recordApprovalResponse.bind(get(ApprovalActivities)),
        finalizeApproval: get(ApprovalActivities).finalizeApproval.bind(
          get(ApprovalActivities),
        ),
      },
    }),
    mkWorker({
      taskQueue: 'vendor-onboarding',
      workflowsPath: require.resolve('../workflows/vendor-onboarding.workflow'),
      activities: {
        ofacCheck: get(VendorActivities).ofacCheck.bind(get(VendorActivities)),
        validateTinEin: get(VendorActivities).validateTinEin.bind(
          get(VendorActivities),
        ),
        verifyAch: get(VendorActivities).verifyAch.bind(get(VendorActivities)),
        emitVendorApproved: get(VendorActivities).emitVendorApproved.bind(
          get(VendorActivities),
        ),
        emitVendorDenied: get(VendorActivities).emitVendorDenied.bind(
          get(VendorActivities),
        ),
        getVendorMatrix: get(VendorActivities).getVendorMatrix.bind(
          get(VendorActivities),
        ),
        getApSupervisorIds: get(VendorActivities).getApSupervisorIds.bind(
          get(VendorActivities),
        ),
        createVendorApprovals: get(VendorActivities).createVendorApprovals.bind(
          get(VendorActivities),
        ),
        sendApprovalRequest: get(VendorActivities).sendApprovalRequest.bind(
          get(VendorActivities),
        ),
        recordVendorApproval: get(VendorActivities).recordVendorApproval.bind(
          get(VendorActivities),
        ),
        setVendorStatus: get(VendorActivities).setVendorStatus.bind(
          get(VendorActivities),
        ),
        signalPendingContentWorkflow:
          get(VendorActivities).signalPendingContentWorkflow?.bind(
            get(VendorActivities),
          ),
      },
    }),
    mkWorker({
      taskQueue: 'pending-content',
      workflowsPath: require.resolve('../workflows/pending-content.workflow'),
      activities: {
        fetchPendingDocs: get(PendingContentActivities).fetchPendingDocs.bind(
          get(PendingContentActivities),
        ),
        ingestFile: get(PendingContentActivities).ingestFile.bind(
          get(PendingContentActivities),
        ),
        archiveVendorDocs: get(PendingContentActivities).archiveVendorDocs.bind(
          get(PendingContentActivities),
        ),
      },
    }),
  ]);

  // -- 5️⃣  run & wait ----------------------------------------------------------
  logBanner(
    '👷  Workers ready – polling starts NOW',
    workers.map((w) => w.options.taskQueue),
  );

  await Promise.allSettled(
    workers.map((w) =>
      safe(`worker.run(${w.options.taskQueue})`, () => w.run()),
    ),
  );
  // If we ever get here, every worker exited (voluntarily or fatally)
  logger.log('🔚  All workers stopped – shutting down');
  await connection.close();
  await app.close();
}

bootstrap().catch((err) => {
  const logger = new Logger('TemporalWorker');
  logger.error('💥  Bootstrap crashed', err as Error);
  process.exit(1);
});
