import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import type { JwtPayload } from './decorators/current-user.decorator';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { BASE_AREAS } from './base-areas';

const BCRYPT_ROUNDS = 11;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(
    dto: RegisterDto,
  ): Promise<{ accessToken: string; user: AuthUser }> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Ese email ya esta registrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: dto.name ?? null,
        profile: { create: { displayName: dto.name ?? null } },
      },
      select: { id: true, email: true, name: true },
    });

    await this.bootstrapBaseAreas(user.id);

    return {
      accessToken: this.issueToken({ sub: user.id, email: user.email }),
      user: { id: user.id, email: user.email, name: user.name },
    };
  }

  async login(dto: LoginDto): Promise<{ accessToken: string; user: AuthUser }> {
    const user = await this.validateUser(dto.email, dto.password);
    return {
      accessToken: this.issueToken({ sub: user.id, email: user.email }),
      user: { id: user.id, email: user.email, name: null },
    };
  }

  async validateUser(
    email: string,
    password: string,
  ): Promise<{ id: string; email: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });
    if (!user) {
      throw new UnauthorizedException('Credenciales invalidas');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Credenciales invalidas');
    }
    return { id: user.id, email: user.email };
  }

  async me(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        profile: { select: { displayName: true } },
      },
    });
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    return {
      id: user.id,
      email: user.email,
      name: user.profile?.displayName ?? user.name ?? null,
    };
  }

  refresh(payload: JwtPayload): Promise<{ accessToken: string }> {
    return Promise.resolve({ accessToken: this.issueToken(payload) });
  }

  private issueToken(payload: JwtPayload): string {
    return this.jwt.sign(payload, {
      secret: this.config.get<string>('JWT_SECRET'),
      expiresIn: (this.config.get<string>('JWT_EXPIRES_IN') ?? '15m') as never,
    });
  }

  private async bootstrapBaseAreas(userId: string): Promise<void> {
    const existing = await this.prisma.area.count({ where: { userId } });
    if (existing > 0) return;
    await this.prisma.area.createMany({
      data: BASE_AREAS.map((a) => ({ userId, ...a })),
    });
  }
}

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
}
