import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';
import { UserRole } from '@/generated/prisma/client';
import { AuthRequest } from '@/types/auth';

export async function checkCompanyAccess(
  request: AuthRequest,
  companyId: number,
  prisma: PrismaService,
) {
  if (!request?.user) {
    return;
  }
  const roles: UserRole[] = request.user.roles || [];

  if (roles.includes('SystemAdmin' as UserRole)) {
    return;
  }

  if (roles.includes('OrganizationAdmin' as UserRole)) {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { organizationId: true },
    });
    const orgId = company?.organizationId;
    const belongsToOrg = (request.user.companies || []).some(
      (c) => c.organizationId === orgId,
    );
    if (belongsToOrg) {
      return;
    }
  } else {
    const userCompanies = request.user.companies || [];
    const hasAccess = userCompanies.some((c) => c.id === companyId);
    if (hasAccess) {
      return;
    }
  }

  throw new UnauthorizedException('You do not have access to this company');
}
