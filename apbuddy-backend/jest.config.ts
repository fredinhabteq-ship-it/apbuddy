import type { Config } from '@jest/types';

const config: Config.InitialOptions = {
  roots: ['<rootDir>/src', '<rootDir>/test'],
  moduleFileExtensions: ['js', 'json', 'ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^\\.\\/enums\\.js$': './enums.ts',                             // prisma enums
    '^\\.\\/internal\\/class\\.js$': './internal/class.ts',         // prisma client class
    '^\\.\\/internal\\/prismaNamespace\\.js$': './internal/prismaNamespace.ts' // prisma namespace
  },
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testRegex: '.*\\.spec\\.ts$',
  collectCoverageFrom: ['**/*.(t|j)s'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
  cache: false,
  cacheDirectory: '<rootDir>/.jest_cache',
  testPathIgnorePatterns: ['/node_modules/', '/src/prisma/prisma.service.spec.ts'],
  workerThreads: true,
};

export default config;
