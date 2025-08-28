import { checkCompanyAccess } from '@/common/utils/company-access.util';
import { UnauthorizedException } from '@nestjs/common';
import { AuthRequest } from '@/types/auth';

describe('checkCompanyAccess util', () => {
  it('allows SystemAdmin role', async () => {
    const req: AuthRequest = {
      user: { roles: ['SystemAdmin'], companies: [] },
    };
    await expect(
      checkCompanyAccess(req, 1, {} as any),
    ).resolves.toBeUndefined();
  });

  it('allows OrganizationAdmin within same org', async () => {
    const prisma = {
      company: {
        findUnique: jest.fn().mockResolvedValue({ organizationId: 2 }),
      },
    } as any;
    const req: AuthRequest = {
      user: {
        roles: ['OrganizationAdmin'],
        companies: [{ id: 5, organizationId: 2 }],
      },
    };
    await expect(checkCompanyAccess(req, 1, prisma)).resolves.toBeUndefined();
  });

  it('rejects OrganizationAdmin from other org', async () => {
    const prisma = {
      company: {
        findUnique: jest.fn().mockResolvedValue({ organizationId: 3 }),
      },
    } as any;
    const req: AuthRequest = {
      user: {
        roles: ['OrganizationAdmin'],
        companies: [{ id: 5, organizationId: 2 }],
      },
    };
    await expect(checkCompanyAccess(req, 1, prisma)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('checks direct membership when no admin role', async () => {
    const req: AuthRequest = {
      user: { roles: ['APSupervisor'], companies: [{ id: 2 }, { id: 3 }] },
    };
    await expect(
      checkCompanyAccess(req, 2, {} as any),
    ).resolves.toBeUndefined();
    await expect(checkCompanyAccess(req, 4, {} as any)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('bypasses check when request.user is missing', async () => {
    await expect(
      checkCompanyAccess({}, 1, {} as any),
    ).resolves.toBeUndefined();
  });
});
