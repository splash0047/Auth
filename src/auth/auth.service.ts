import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { UserService } from '../user/user.service';
import * as argon2 from 'argon2';
import { SignupDto, LoginDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private userService: UserService,
  ) {}

  async signup(dto: SignupDto) {
    const tenantExists = await this.prisma.tenant.findUnique({
      where: { id: dto.tenantId },
    });
    if (!tenantExists) {
      throw new BadRequestException(`Tenant with ID '${dto.tenantId}' does not exist. Please create the tenant first.`);
    }

    const existingUser = await this.userService.findByEmailAndTenant(dto.email, dto.tenantId);
    if (existingUser) {
      throw new UnauthorizedException('User already exists in this tenant');
    }

    const passwordHash = dto.password ? await argon2.hash(dto.password) : undefined;

    const user = await this.userService.createUser({
      email: dto.email,
      passwordHash,
      tenantId: dto.tenantId,
    });

    return this.generateTokens(user.id, user.tenantId);
  }

  async login(dto: LoginDto) {
    const user = await this.userService.findByEmailAndTenant(dto.email, dto.tenantId);
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await argon2.verify(user.passwordHash, dto.password || '');
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.generateTokens(user.id, user.tenantId);
  }

  async validateOAuthLogin(data: { provider: string, providerUserId: string, email: string, tenantId: string }) {
    let user = await this.userService.findByEmailAndTenant(data.email, data.tenantId);
    
    if (!user) {
      user = await this.userService.createUser({
        email: data.email,
        tenantId: data.tenantId,
      });
    }

    const oauthAccount = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerUserId: {
          provider: data.provider,
          providerUserId: data.providerUserId,
        }
      }
    });

    if (!oauthAccount) {
      await this.prisma.oAuthAccount.create({
        data: {
          userId: user.id,
          provider: data.provider,
          providerUserId: data.providerUserId,
          tokens: '', // Mocking empty encrypted token store per schema
        }
      });
    }

    return this.generateTokens(user.id, user.tenantId);
  }

  private async generateTokens(userId: string, tenantId: string) {
    const payload = { sub: userId, tenantId };
    
    // Hardcoded secret for MVP, use ConfigService in prod
    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: '15m',
      secret: process.env.JWT_SECRET || 'secretKey',
    });

    const refreshToken = await this.jwtService.signAsync(payload, {
      expiresIn: '7d',
      secret: process.env.JWT_REFRESH_SECRET || 'refreshSecretKey', 
    });

    const refreshTokenHash = await argon2.hash(refreshToken);
    
    await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      }
    });

    return {
      accessToken,
      refreshToken,
    };
  }
}
