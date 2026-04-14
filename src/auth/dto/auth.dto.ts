export class SignupDto {
  email: string;
  password?: string;
  tenantId: string;
}

export class LoginDto {
  email: string;
  password?: string;
  tenantId: string;
}

export class RefreshTokenDto {
  token: string;
}
