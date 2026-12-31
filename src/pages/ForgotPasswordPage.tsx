import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation } from 'react-router-dom';
import { BrandHeader } from '@/components/auth/BrandHeader';
import { DoshaDiagram } from '@/components/auth/DoshaDiagram';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  forgotPassword,
  getPublicTenants,
  type PublicTenantDto,
} from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { applyApiFieldErrors } from '@/lib/applyApiFieldErrors';
import { resolveErrorMessage } from '@/lib/uiMessages';
import { DUMMY_LOGIN_CREDENTIALS } from '@/lib/auth';
import {
  hospitalForgotPasswordSchema,
  superAdminForgotPasswordSchema,
  type HospitalForgotPasswordFormValues,
  type SuperAdminForgotPasswordFormValues,
} from '@/lib/validation/forgotPassword.schema';

const PLATFORM_FORGOT_PATH = '/platform/forgot-password';

interface ForgotPasswordLocationState {
  email?: string;
  tenantCode?: string;
}

export function ForgotPasswordPage() {
  const location = useLocation();
  const isPlatform = location.pathname === PLATFORM_FORGOT_PATH;
  const loginPath = isPlatform ? '/platform/login' : '/login';
  const prefill = (location.state as ForgotPasswordLocationState | null) ?? {};
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [tenantsLoading, setTenantsLoading] = useState(!isPlatform);
  const [tenants, setTenants] = useState<PublicTenantDto[]>([]);

  const hospitalForm = useForm<HospitalForgotPasswordFormValues>({
    resolver: zodResolver(hospitalForgotPasswordSchema),
    defaultValues: {
      tenantCode: prefill.tenantCode ?? DUMMY_LOGIN_CREDENTIALS.tenantCode,
      usernameOrEmail: prefill.email ?? '',
    },
  });
  const selectedTenantCode = hospitalForm.watch('tenantCode');
  const superAdminForm = useForm<SuperAdminForgotPasswordFormValues>({
    resolver: zodResolver(superAdminForgotPasswordSchema),
    defaultValues: {
      usernameOrEmail: prefill.email ?? '',
    },
  });

  useEffect(() => {
    if (isPlatform) return;
    let active = true;
    setTenantsLoading(true);
    getPublicTenants()
      .then((list) => {
        if (!active) return;
        setTenants(list);
        const preferred =
          list.find((tenant) => tenant.tenantCode === prefill.tenantCode) ??
          list.find(
            (tenant) => tenant.tenantCode === DUMMY_LOGIN_CREDENTIALS.tenantCode,
          ) ??
          list[0];
        const current = hospitalForm.getValues('tenantCode');
        const currentStillValid = list.some(
          (tenant) => tenant.tenantCode === current,
        );
        if (preferred?.tenantCode && !currentStillValid) {
          hospitalForm.setValue('tenantCode', preferred.tenantCode);
        }
      })
      .catch(() => {
        if (active) setTenants([]);
      })
      .finally(() => {
        if (active) setTenantsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hospitalForm, isPlatform, prefill.tenantCode]);

  const hospitalOptions = useMemo(() => {
    if (tenants.length === 0) {
      return [
        {
          value: DUMMY_LOGIN_CREDENTIALS.tenantCode,
          label: DUMMY_LOGIN_CREDENTIALS.tenantCode,
        },
      ];
    }
    return tenants.map((tenant) => {
      const place = [tenant.city, tenant.state].filter(Boolean).join(', ');
      return {
        value: tenant.tenantCode,
        label: place ? `${tenant.tenantCode} — ${place}` : tenant.tenantCode,
      };
    });
  }, [tenants]);

  const submitForgotPassword = async (payload: {
    usernameOrEmail: string;
    tenantCode?: string;
  }, form: typeof hospitalForm | typeof superAdminForm) => {
    setSubmitError(null);
    setSuccessMessage(null);
    try {
      const response = await forgotPassword(payload);
      setSuccessMessage(
        response?.message?.trim() ||
          'If an account exists for that Gmail, a password reset link has been sent. Open the link in the email to choose a new password.',
      );
    } catch (error) {
      applyApiFieldErrors(form.setError, error);
      setSubmitError(
        error instanceof ApiError
          ? error.message
          : resolveErrorMessage(error, 'Could not start password reset. Try again later.'),
      );
    }
  };

  const onHospitalSubmit = hospitalForm.handleSubmit(async (values) => {
    await submitForgotPassword({
      tenantCode: values.tenantCode,
      usernameOrEmail: values.usernameOrEmail.trim(),
    }, hospitalForm);
  });

  const onSuperAdminSubmit = superAdminForm.handleSubmit(async (values) => {
    await submitForgotPassword({
      usernameOrEmail: values.usernameOrEmail.trim(),
    }, superAdminForm);
  });

  const isSubmitting = isPlatform
    ? superAdminForm.formState.isSubmitting
    : hospitalForm.formState.isSubmitting;

  return (
    <AuthLayout variant="login" aside={<DoshaDiagram />}>
      <div className="login-form w-full">
        <BrandHeader
          className="mb-5"
          variant={isPlatform ? 'platform' : 'clinic'}
        />

        <div className="mb-4">
          <h2 className="font-sans text-[clamp(22px,3vw,28px)] font-medium leading-none tracking-normal text-[#422C23]">
            Forgot password
          </h2>
          <p className="mt-2 font-sans text-[13px] font-normal leading-snug text-text-muted">
            {isPlatform
              ? 'Enter your Gmail to reset your Super Admin password'
              : 'Select your clinic and enter your Gmail to reset your password'}
          </p>
        </div>

        {isPlatform ? (
          <form onSubmit={onSuperAdminSubmit} className="space-y-3.5" noValidate>
            <Input
              fieldVariant="auth"
              label="Gmail"
              type="email"
              placeholder="Enter your Gmail address"
              error={superAdminForm.formState.errors.usernameOrEmail?.message}
              {...superAdminForm.register('usernameOrEmail')}
            />
            {successMessage ? (
              <p className="text-sm text-success" role="status">
                {successMessage}
              </p>
            ) : null}
            {submitError ? (
              <p className="text-sm text-danger" role="alert">
                {submitError}
              </p>
            ) : null}
            <Button
              type="submit"
              fullWidth
              disabled={isSubmitting}
              className="mt-2 rounded-lg bg-[#BE880B] py-2.5 text-[14px] font-semibold text-white hover:bg-gold-dark"
            >
              {isSubmitting ? 'Sending…' : 'Send reset link'}
            </Button>
          </form>
        ) : (
          <form onSubmit={onHospitalSubmit} className="space-y-3.5" noValidate>
            <Select
              fieldVariant="auth"
              label="Location"
              placeholder={tenantsLoading ? 'Loading clinics…' : 'Select clinic'}
              options={hospitalOptions}
              error={hospitalForm.formState.errors.tenantCode?.message}
              disabled={tenantsLoading && tenants.length === 0}
              name="tenantCode"
              value={selectedTenantCode}
              onChange={(event) =>
                hospitalForm.setValue('tenantCode', event.target.value, {
                  shouldValidate: true,
                })
              }
            />
            <Input
              fieldVariant="auth"
              label="Gmail"
              type="email"
              placeholder="Enter your Gmail address"
              error={hospitalForm.formState.errors.usernameOrEmail?.message}
              {...hospitalForm.register('usernameOrEmail')}
            />
            {successMessage ? (
              <p className="text-sm text-success" role="status">
                {successMessage}
              </p>
            ) : null}
            {submitError ? (
              <p className="text-sm text-danger" role="alert">
                {submitError}
              </p>
            ) : null}
            <Button
              type="submit"
              fullWidth
              disabled={isSubmitting}
              className="mt-2 rounded-lg bg-[#BE880B] py-2.5 text-[14px] font-semibold text-white hover:bg-gold-dark"
            >
              {isSubmitting ? 'Sending…' : 'Send reset link'}
            </Button>
          </form>
        )}

        <p className="mt-4 text-center text-[12px] text-text-muted">
          <Link to={loginPath} className="hover:text-gold">
            Back to login
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
