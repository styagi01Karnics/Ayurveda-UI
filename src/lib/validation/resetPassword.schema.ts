import { z } from 'zod';
import { passwordRequirements } from '@/lib/validation/changePassword.schema';

const passwordRules = z
  .string()
  .min(1, 'New password is required')
  .min(8, 'Must contain at least 8 characters')
  .max(100, 'Password must be at most 100 characters')
  .regex(/[A-Z]/, 'Must contain 1 upper case character')
  .regex(/[a-z]/, 'Must contain 1 lower case character')
  .regex(/[^A-Za-z0-9]/, 'Must contain 1 special character');

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, 'Reset token is required'),
    newPassword: passwordRules,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export { passwordRequirements };
