import { applyDecorators, SetMetadata } from '@nestjs/common';
import { UserRole } from '@/generated/prisma/client';

export const ROLES_KEY = 'roles';
export const COMPANY_KEY = 'company';

/**
 * A decorator that assigns roles and optionally a company scope to a route handler or controller.
 *
 * @param roles - A list of user roles that are permitted to access the resource.
 * @param companyId - The company ID to scope the access.
 * @returns A decorator function that sets metadata for the specified roles and company.
 */
export const Roles = (roles: UserRole[], companyId?: number) =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    SetMetadata(COMPANY_KEY, companyId),
  );
