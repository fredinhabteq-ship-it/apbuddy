import { Injectable } from '@nestjs/common';
import { AbilityBuilder, PureAbility } from '@casl/ability';
import { createPrismaAbility, PrismaQuery } from '@casl/prisma';
import { Roles } from './roles.enum';

export type Actions = 'manage' | 'create' | 'read' | 'update' | 'delete';
export type Subjects =
  | 'Company'
  | 'User'
  | 'CompanyConfig'
  | 'InvoiceApprovalMatrix'
  | 'PaymentMatrix'
  | 'VendorMatrix'
  | 'GlCode'
  | 'Payment'
  | 'Vendor'
  | 'Invoice'
  | 'ReceivingFile'
  | 'PurchaseOrder'
  | 'App'
  | 'all';

export type AppAbility = PureAbility<[Actions, Subjects], PrismaQuery>;

@Injectable()
export class AbilityFactory {
  createForUser(user: { roles: Roles[] }): AppAbility {
    const { can, build } = new AbilityBuilder<AppAbility>(createPrismaAbility);

    if (
      user.roles.includes('SystemAdmin' as Roles) ||
      user.roles.includes('OrganizationAdmin' as Roles)
    ) {
      can('manage', 'all');
    }

    if (user.roles.includes('CompanyAdmin' as Roles)) {
      can('manage', 'Company');
      can('manage', 'User');
      can('manage', 'CompanyConfig');
      can('manage', 'InvoiceApprovalMatrix');
      can('manage', 'VendorMatrix');
      can('manage', 'Vendor');
    }

    if (user.roles.includes('APSupervisor' as Roles)) {
      can('manage', 'PaymentMatrix');
      can('manage', 'VendorMatrix');
      can('manage', 'GlCode');
      can('manage', 'Payment');
      can('manage', 'Invoice');
      can('read', 'Invoice');
      can('read', 'ReceivingFile');
      can('read', 'PurchaseOrder');
      can('manage', 'Vendor');
    }

    if (user.roles.includes('APStaff' as Roles)) {
      can('manage', 'Payment');
      can('manage', 'Invoice');
      can('read', 'Invoice');
      can('read', 'ReceivingFile');
      can('read', 'PurchaseOrder');
      can('manage', 'Vendor');
    }

    if (user.roles.includes('InvoiceApprover' as Roles)) {
      can('read', 'Company');
      can('read', 'User');
      can('manage', 'Invoice');
      can('read', 'Invoice');
      can('read', 'ReceivingFile');
      can('read', 'PurchaseOrder');
    }

    if (user.roles.includes('PaymentApprover' as Roles)) {
      can('manage', 'Payment');
    }

    if (user.roles.includes('Vendor' as Roles)) {
      can('manage', 'Vendor');
    }

    return build();
  }
}
