import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CreateUserDto } from './dto/create-user.dto';
import { User, UserRole } from '@/generated/prisma/client';
import { ConfigModule } from '@nestjs/config';
import { AbilityFactory } from '@/casl/ability.factory';

describe('AuthController', () => {
  let controller: AuthController;
  let service: AuthService;

  const mockUser: Partial<User> = {
    id: 1,
    email: 'testuser@example.com',
    name: 'Test User',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: {
            create: jest.fn().mockResolvedValue(mockUser),
            findAll: jest.fn(),
            findOne: jest.fn(),
            update: jest.fn(),
            remove: jest.fn(),
          },
        },
        {
          provide: AbilityFactory,
          useValue: { createForUser: jest.fn().mockReturnValue({ rules: [] }) },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    service = module.get<AuthService>(AuthService);
  });

  it('should allow CompanyAdmins to create a user', async () => {
    const dto: CreateUserDto = {
      email: 'testuser@example.com',
      name: 'Test User',
      password: 'password123',
      companyId: 1,
      role: UserRole.CompanyAdmin,
    };

    expect(await controller.create(dto)).toEqual(mockUser);
    expect(service.create).toHaveBeenCalledWith(dto);
  });
});
