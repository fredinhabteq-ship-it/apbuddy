import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, COMPANY_KEY } from '../decorators/roles.decorator';
import { UserRole } from '@/generated/prisma/client';

/**
 * A guard that determines whether a user has the required roles and company access to access a route.
 * This guard uses metadata defined by the `ROLES_KEY` and `COMPANY_KEY` to check for required roles and company access.
 *
 * @class RolesGuard
 * @implements {CanActivate}
 *
 * @constructor
 * @param {Reflector} reflector - A service used to retrieve metadata for the handler and class.
 *
 * @method canActivate
 * @param {ExecutionContext} context - The execution context that provides details about the current request.
 * @returns {boolean} - Returns `true` if the user has at least one of the required roles and the required company access or if no roles are required.
 *                      Otherwise, returns `false`.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    const hasRole =
      user.roles.includes('SystemAdmin' as UserRole) ||
      user.roles.includes('OrganizationAdmin' as UserRole) ||
      user.roles.some((role: UserRole) => requiredRoles.includes(role));

    const companyId = this.reflector.getAllAndOverride<number>(COMPANY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

      if (companyId) {
        return (
          hasRole &&
          user.companies.some((c: { id: number }) => c.id === companyId)
        );
      }

    return hasRole;
  }
}
