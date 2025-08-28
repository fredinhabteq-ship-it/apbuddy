import 'reflect-metadata';
import {
  ROLES_KEY,
  COMPANY_KEY,
  Roles,
} from '@/common/decorators/roles.decorator';
import { UserRole } from '@/generated/prisma/client';

describe('Roles decorator', () => {
  it('attaches roles and company metadata when company is provided', () => {
    class TestClass {
      @Roles([UserRole.APSupervisor], 10)
      handler() {}
    }

    const metadataRoles = Reflect.getMetadata(
      ROLES_KEY,
      Object.getOwnPropertyDescriptor(TestClass.prototype, 'handler')!.value,
    );
    const metadataCompany = Reflect.getMetadata(
      COMPANY_KEY,
      Object.getOwnPropertyDescriptor(TestClass.prototype, 'handler')!.value,
    );

    expect(metadataRoles).toEqual([UserRole.APSupervisor]);
    expect(metadataCompany).toBe(10);
  });

  it('sets company metadata to undefined when not provided', () => {
    class TestClass {
      @Roles([UserRole.CompanyAdmin])
      handler() {}
    }

    const fn = Object.getOwnPropertyDescriptor(
      TestClass.prototype,
      'handler',
    )!.value;
    const metadataRoles = Reflect.getMetadata(ROLES_KEY, fn);
    const metadataCompany = Reflect.getMetadata(COMPANY_KEY, fn);

    expect(metadataRoles).toEqual([UserRole.CompanyAdmin]);
    expect(metadataCompany).toBeUndefined();
  });
});
