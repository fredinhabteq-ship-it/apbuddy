import { Logger } from '@nestjs/common';

// Disable NestJS internal logging during tests to keep output clean
Logger.overrideLogger(false);
