export class CreateTenantDto {
  name: string;
  domain?: string;
  settings?: Record<string, any>;
}
