import { describe, expect, it } from 'vitest';
import {
  hospitalForgotPasswordSchema,
  superAdminForgotPasswordSchema,
} from '@/lib/validation/forgotPassword.schema';

describe('forgotPassword schemas', () => {
  it('accepts hospital reset with tenant code and Gmail', () => {
    const result = hospitalForgotPasswordSchema.safeParse({
      tenantCode: 'GAN-DL',
      usernameOrEmail: 'admin@gmail.com',
    });
    expect(result.success).toBe(true);
  });

  it('rejects hospital reset without a clinic location', () => {
    const result = hospitalForgotPasswordSchema.safeParse({
      tenantCode: '',
      usernameOrEmail: 'admin@gmail.com',
    });
    expect(result.success).toBe(false);
  });

  it('accepts super admin reset with Gmail only', () => {
    const result = superAdminForgotPasswordSchema.safeParse({
      usernameOrEmail: 'platform@gmail.com',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a username that is not an email', () => {
    const result = superAdminForgotPasswordSchema.safeParse({
      usernameOrEmail: 'adminuser',
    });
    expect(result.success).toBe(false);
  });
});
