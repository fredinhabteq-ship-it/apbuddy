import { UserRole } from '@/generated/prisma/client';

export interface UserCompany {
  id: number;
  role?: UserRole;
  organizationId?: number;
  name?: string;
}

export interface AuthUser {
  userId?: number;
  email?: string;
  roles: UserRole[];
  companies: UserCompany[];
}

export interface AuthRequest {
  user?: AuthUser;
}
