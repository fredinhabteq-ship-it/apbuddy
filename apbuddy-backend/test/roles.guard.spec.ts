import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '@/common/guards/roles.guard';
import { ROLES_KEY, COMPANY_KEY } from '@/common/decorators/roles.decorator';
import { UserRole } from '@/generated/prisma/client';

describe('RolesGuard privileged roles', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);
  const handler = {};
  const controller = {};

  const createContext = (user: any): ExecutionContext =>
    ({
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    Reflect.defineMetadata(ROLES_KEY, [UserRole.InvoiceApprover], handler);
    Reflect.defineMetadata(COMPANY_KEY, undefined, handler);
  });

  it('allows SystemAdmin regardless of required roles', () => {
    const ctx = createContext({ roles: ['SystemAdmin'], companies: [] });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows OrganizationAdmin regardless of required roles', () => {
    const ctx = createContext({ roles: ['OrganizationAdmin'], companies: [] });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('denies user without required role', () => {
    const ctx = createContext({
      roles: [UserRole.APSupervisor],
      companies: [],
    });
    expect(guard.canActivate(ctx)).toBe(false);
  });
});
