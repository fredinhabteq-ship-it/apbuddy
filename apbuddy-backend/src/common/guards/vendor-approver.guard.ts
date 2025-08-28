import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { PrismaService } from '@/prisma/prisma.service';

@Injectable()
export class VendorApproverGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId;
    if (!userId) return false;
    const vendorId = request.params?.id ? Number(request.params.id) : undefined;

    if (vendorId) {
      const record = await (this.prisma as any).vendorApproval.findFirst({
        where: { vendorId, approverId: userId, status: 'Pending' },
      });
      return !!record;
    }

    const count = await (this.prisma as any).vendorApproval.count({
      where: { approverId: userId, status: 'Pending' },
    });
    return count > 0;
  }
}
