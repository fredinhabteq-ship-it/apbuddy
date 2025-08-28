// src/temporal/temporal.module.ts
import {
  DynamicModule,
  Global,
  Logger,
  Module,
  OnApplicationShutdown,
} from '@nestjs/common';
import { Connection, ConnectionOptions } from '@temporalio/client';
import { TemporalClientService } from './temporal-client.service';

@Global()
@Module({})
export class TemporalModule implements OnApplicationShutdown {
  private static readonly logger = new Logger('TemporalModule');
  private static connection: Connection | undefined;

  static forRoot(): DynamicModule {
    const enabled = process.env.TEMPORAL_ENABLED === 'true';

    const providers = enabled
      ? [
          {
            provide: 'TEMPORAL_CONNECTION',
            useFactory: async (): Promise<Connection> => {
              /** ---------------- Debug helpers ---------------- */
              const dbg = (msg: string, data?: unknown) =>
                TemporalModule.logger.log(
                  `${msg}${data ? ` ➜ ${JSON.stringify(data, null, 2)}` : ''}`,
                );

              dbg('Bootstrapping Temporal connection');

              const address = process.env.TEMPORAL_ADDRESS || 'localhost:7233';
              const namespace = process.env.TEMPORAL_NAMESPACE || 'default';
              const apiKey =
                process.env.TEMPORAL_API_KEY ?? process.env.TEMPORAL_TOKEN;

              /** Make it obvious what we are about to use */
              dbg('Environment detected', {
                TEMPORAL_ENABLED: enabled,
                TEMPORAL_ADDRESS: address,
                TEMPORAL_NAMESPACE: namespace,
                /* do NOT print full apiKey – redacted for safety */
                TEMPORAL_API_KEY_present: Boolean(apiKey),
              });

              /** You can uncomment the next two lines to get
               *  *very* chatty gRPC output at runtime.
               *  They must be set **before** the first gRPC call. */
              process.env.GRPC_TRACE = 'all';
              process.env.GRPC_VERBOSITY = 'DEBUG';

              const connectionOptions: ConnectionOptions = {
                address,
                apiKey,
                // Always enable TLS when talking to Temporal Cloud.
                // sdk treats `{}` as “use system trust store”.
                tls:
                  address.endsWith('.temporal.io:7233') ||
                  address.includes('temporal.cloud')
                    ? {}
                    : undefined,
                connectTimeout: 5_000,
                metadata: {
                  'temporal-namespace': namespace,
                },
                channelArgs: {
                  'grpc.keepalive_time_ms': 10_000, // 10 seconds
                  'grpc.keepalive_timeout_ms': 5_000, // 5 seconds
                  'grpc.max_reconnect_backoff_ms': 15_000, // 15 seconds
                  'grpc.enable_retries': 1, // enable retries
                  'grpc.retry.max_attempts': 5, // max 5 attempts
                },
              };

              dbg('ConnectionOptions (sanitised)', {
                ...connectionOptions,
                apiKey: apiKey ? '***redacted***' : undefined,
              });

              try {
                const conn = await Connection.connect(connectionOptions);
                dbg('✅ Temporal connection established');

                // Keep a reference so we can close it on app shutdown
                TemporalModule.connection = conn;

                // Optionally check we can talk to the server right now
                // try {
                //   await conn.workflowService.getSystemInfo({});
                //   dbg('🩺 workflowService.getSystemInfo succeeded');
                // } catch (innerErr) {
                //   dbg('⚠️  getSystemInfo failed', innerErr);
                // }

                return conn;
              } catch (err: any) {
                // Pull out gRPC metadata when available
                TemporalModule.logger.error(
                  `❌ Failed to connect to Temporal: ${err?.message}`,
                  err?.stack,
                );
                if (err?.metadata) {
                  TemporalModule.logger.error(
                    `gRPC metadata ➜ ${JSON.stringify(
                      Object.fromEntries(err.metadata.internalRepr),
                      null,
                      2,
                    )}`,
                  );
                }
                // Re-throw so Nest can decide whether to start or crash
                throw err;
              }
            },
          },
          {
            provide: TemporalClientService,
            useFactory: (conn: Connection) => new TemporalClientService(conn),
            inject: ['TEMPORAL_CONNECTION'],
          },
        ]
      : [
          {
            provide: 'TEMPORAL_CONNECTION',
            useValue: {
              workflowService: {},
              async close() {},
            },
          },
          {
            provide: TemporalClientService,
            useValue: {
              workflowService: {},
              async signalWithStart() {},
            },
          },
        ];

    return {
      module: TemporalModule,
      providers,
      exports: providers,
    };
  }

  /** Gracefully close the gRPC channel on shutdown */
  async onApplicationShutdown() {
    if (TemporalModule.connection) {
      TemporalModule.logger.log('🔌 Closing Temporal connection');
      await TemporalModule.connection.close();
    }
  }
}
