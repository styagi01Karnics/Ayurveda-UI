import { z } from 'zod';

const gmailSchema = z
  .string()
  .min(1, 'Gmail is required')
  .max(150, 'Gmail must be at most 150 characters')
  .email('Enter a valid Gmail address')
  .regex(
    /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
    'Enter a valid Gmail address',
  );

export const hospitalForgotPasswordSchema = z.object({
  tenantCode: z
    .string()
    .min(1, 'Select your clinic location')
    .max(50, 'Clinic code must be at most 50 characters'),
  usernameOrEmail: gmailSchema,
});

export const superAdminForgotPasswordSchema = z.object({
  usernameOrEmail: gmailSchema,
});

export type HospitalForgotPasswordFormValues = z.infer<
  typeof hospitalForgotPasswordSchema
>;
export type SuperAdminForgotPasswordFormValues = z.infer<
  typeof superAdminForgotPasswordSchema
>;
