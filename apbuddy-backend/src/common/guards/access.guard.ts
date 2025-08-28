import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AbilityFactory, Actions, Subjects } from '@/casl/ability.factory';
import { CHECK_ABILITY } from '../decorators/use-ability.decorator';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private abilityFactory: AbilityFactory,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const abilityData = this.reflector.get<{ action: string; subject: string }>(
      CHECK_ABILITY,
      context.getHandler(),
    );
    if (!abilityData) return true;
    const request = context.switchToHttp().getRequest();
    const user = request.user ?? { roles: [] };
    const ability = this.abilityFactory.createForUser(user);
    return ability.can(
      abilityData.action as Actions,
      abilityData.subject as Subjects,
    );
  }
}
