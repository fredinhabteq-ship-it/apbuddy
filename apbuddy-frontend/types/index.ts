export enum UserRole {
  Supervisor = 'SUPERVISOR',
  Approver = 'APPROVER'
}

export interface User {
  id: number;
  email: string;
  role: UserRole;
}

export interface Company {
  id: number;
  entity: string;
  name: string;
  tid: string;
  addresses: string[];
  locationCode: string;
  parentEntity: string;
  approvalMatrix: string;
  location: string;
}

export interface GlCode {
  id: number;
  code: string;
  description: string;
  companyId: number;
}

export interface ApprovalMatrix {
  id: number;
  name: string;
  levels: string[];
  companyId: number;
}
