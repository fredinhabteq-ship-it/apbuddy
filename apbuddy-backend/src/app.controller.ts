import { Controller, Get, UseGuards } from '@nestjs/common';
import { AppService } from './app.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { UseAbility } from './common/decorators/use-ability.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /**
   * Protected route for testing role-based access.
   * Requires the user to be authenticated and have the 'APSupervisor' role.
   */
  @Get('test-role')
  @UseGuards(JwtAuthGuard)
  @UseAbility('manage', 'App')
  testRole(): string {
    return '✅ You have the APSupervisor role';
  }
}
