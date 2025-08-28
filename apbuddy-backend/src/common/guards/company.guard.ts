import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { COMPANY_KEY } from '../decorators/roles.decorator';

@Injectable()
export class CompanyGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredCompanyId = this.reflector.get<number>(
      COMPANY_KEY,
      context.getHandler(),
    );
    if (!requiredCompanyId) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    return user.companies.some(
      (company: { id: number }) => company.id === requiredCompanyId,
    );
  }
}
