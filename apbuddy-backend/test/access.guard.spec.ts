import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccessGuard } from '@/common/guards/access.guard';
import { CHECK_ABILITY } from '@/common/decorators/use-ability.decorator';
import { AbilityFactory } from '@/casl/ability.factory';

describe('AccessGuard', () => {
  const reflector = new Reflector();
  const abilityFactory = new AbilityFactory();
  const guard = new AccessGuard(reflector, abilityFactory);
  const handler = {};
  const controller = {};

  const createContext = (user: any): ExecutionContext =>
    ({
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    Reflect.defineMetadata(
      CHECK_ABILITY,
      { action: 'read', subject: 'User' },
      handler,
    );
  });

  it('allows SystemAdmin regardless of ability', () => {
    const ctx = createContext({ roles: ['SystemAdmin'], companies: [] });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('denies user without ability', () => {
    const ctx = createContext({ roles: ['APSupervisor'], companies: [] });
    expect(guard.canActivate(ctx)).toBe(false);
  });
});
