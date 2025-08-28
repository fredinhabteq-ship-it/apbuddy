import { UserRole } from './enums'

export interface CompanyAddress {
  id: number;
  address: string;
  companyId: number;
}

export interface ApprovalMatrix {
  id: number;
  companyId: number;
  minAmount: string;
  maxAmount: string;
  roleRequired: UserRole;
}

export interface ApprovalMatrixDto {
  companyId: number;
  minAmount: string;
  maxAmount: string;
  roleRequired: UserRole;
}

export interface Company {
  id: number;
  name: string;
  entity: string;
  tid: string;
  parentId: number | null;
  parent: Company | null;
  children: Company[];
  country: string;
  administrativeArea: string;
  locality: string;
  locationCode: string;
  postalCode: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedBy: number | null;
  addresses: string[];
  approvalMatrices: ApprovalMatrix[];
  parentEntity?: string;
}
