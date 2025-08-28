import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsNumber()
  @IsOptional()
  @Transform(({ value }) => (value !== undefined ? Number(value) : 8080))
  PORT = 8080;

  @IsString()
  ALLOWED_ORIGINS!: string;

  @IsString()
  JWT_SECRET!: string;

  @IsNumber()
  @IsOptional()
  HASHING_SALT_ROUNDS = 12;

  @IsString()
  PUBSUB_TOPICS!: string;

  @IsString()
  @IsOptional()
  PUBSUB_SUBSCRIPTIONS_PREFIX = 'apbuddy';

  @IsString()
  @IsOptional()
  OUTBOX_PUBSUB_TOPIC = 'outbox-events';

  @IsString()
  @IsOptional()
  GCP_DOC_AI_PROCESSOR?: string;

  @IsString()
  GCP_PROJECT_ID!: string;

  @IsString()
  DATABASE_URL!: string;

  @IsNumber()
  @IsOptional()
  THROTTLE_TTL = 60;

  @IsNumber()
  @IsOptional()
  THROTTLE_LIMIT = 100;

  @IsString()
  @IsOptional()
  EMBEDDINGS_PROVIDER = 'gemini';

  @IsString()
  @IsOptional()
  GEMINI_API_KEY?: string;

  @IsString()
  @IsOptional()
  GEMINI_EMBEDDING_MODEL = 'text-embedding-004';

  @IsString()
  @IsOptional()
  VERTEX_EMBEDDINGS_ENDPOINT?: string;

  @IsString()
  @IsOptional()
  OPENAI_API_KEY?: string;

  @IsString()
  @IsOptional()
  OPENAI_EMBEDDING_MODEL = 'text-embedding-3-small';

  @IsString()
  @IsOptional()
  COHERE_API_KEY?: string;

  @IsString()
  @IsOptional()
  COHERE_EMBEDDING_MODEL = 'embed-english-v3.0';

  @IsString()
  @IsOptional()
  TEMPORAL_ENABLED = 'true';

  @IsNumber()
  @IsOptional()
  PO_WAIT_TIMEOUT_MS = 86_400_000;

  @IsNumber()
  @IsOptional()
  RF_WAIT_TIMEOUT_MS = 86_400_000;

  @IsNumber()
  @IsOptional()
  FUZZY_THRESHOLD = 0.8;

  @IsNumber()
  @IsOptional()
  TOKEN_SET_THRESHOLD = 0.8;

  @IsNumber()
  @IsOptional()
  EMBED_SIMILARITY_THRESHOLD = 0.85;

  @IsNumber()
  @IsOptional()
  OVERALL_MIN_CONFIDENCE_SCORE = 0.7;

  @IsString()
  @IsOptional()
  LLM_MATCHING_ENDPOINT?: string;

  @IsString()
  @IsOptional()
  MATCHING_ENGINE_VERSION = 'dev';

  @IsString()
  SYSTEM_OPERATOR_ID!: string;

  @IsString()
  @IsOptional()
  DEFAULT_VENDOR_TOLERANCE_TYPE = 'PERCENTAGE';

  @IsNumber()
  @IsOptional()
  DEFAULT_VENDOR_TOLERANCE_VALUE = 2;

  @IsString()
  @IsOptional()
  DEFAULT_VENDOR_PRICE_TIERS?: string;

  @IsString()
  @IsOptional()
  DEFAULT_VENDOR_PAYMENT_TERMS?: string;

  @IsString()
  @IsOptional()
  VENDOR_PORTAL_BASE_URL = 'https://vendor-portal.apbuddy.com';

  @IsNumber()
  @IsOptional()
  INVITE_TOKEN_TTL_HOURS = 48;

  @IsString()
  MAILGUN_API_KEY!: string;

  @IsString()
  MAILGUN_DOMAIN!: string;

  @IsString()
  @IsOptional()
  MAILGUN_FROM?: string;

  @IsString()
  APP_BASE_URL!: string;
}

export function validate(config: Record<string, unknown>) {
  const instance = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(instance, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new Error(errors.toString());
  }
  return instance;
}
