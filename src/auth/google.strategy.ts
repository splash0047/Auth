import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { Injectable } from '@nestjs/common';
import { AuthService } from './auth.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private authService: AuthService) {
    super({
      clientID: process.env.GOOGLE_CLIENT_ID || 'mock-id',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'mock-secret',
      callbackURL: 'http://localhost:3000/auth/oauth/google/callback',
      scope: ['email', 'profile'],
      passReqToCallback: true,
    });
  }

  async validate(
    request: any,
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<any> {
    const { id, emails } = profile;
    const email = emails[0].value;
    
    // Notice: For a real multi-tenant system, OAuth requests either need a tenantId 
    // encoded in the state parameter, or resolved via subdomain.
    // We'll extract tenantId from query/state in a real implementation.
    const tenantId = request.query.state || 'default-tenant';

    try {
      const tokens = await this.authService.validateOAuthLogin({
        provider: 'google',
        providerUserId: id,
        email,
        tenantId,
      });

      done(null, tokens);
    } catch (err) {
      done(err, false);
    }
  }
}
