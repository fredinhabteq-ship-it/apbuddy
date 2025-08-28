import { UserRole } from './enums'

export interface CompanyUser {
  userId: number;
  companyId: number;
  role: UserRole;
}

export interface User {
  id: number;
  email: string;
  name: string | null;
  phone?: string;
  phone2FAVerified?: boolean;
  isLocked?: boolean;
  companies: CompanyUser[];
  canEdit?: boolean;
  canDelete?: boolean;
  displayRole?: string; // Add this property
}

export interface CreateUserDto {
  email: string;
  password: string;
  name: string;
  role: UserRole;
  companyId: number;
}

export interface UpdateUserDto {
  email?: string;
  name?: string;
  role?: UserRole;
  companyId?: number;
}
