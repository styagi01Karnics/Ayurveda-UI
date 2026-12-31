import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandHeader } from '@/components/auth/BrandHeader';
import { DoshaDiagram } from '@/components/auth/DoshaDiagram';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { login } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { applyApiFieldErrors } from '@/lib/applyApiFieldErrors';
import { resolveErrorMessage } from '@/lib/uiMessages';
import {
  DUMMY_LOGIN_CREDENTIALS,
  mapAuthTokenToSession,
  setAuthSession,
} from '@/lib/auth';
import { CLINIC_LOCATIONS, setStoredClinicLocation } from '@/lib/clinicLocations';
import {
  loginSchema,
  type LoginFormValues,
  type LoginMode,
} from '@/lib/validation/login.schema';
import { Select } from '@/components/ui/Select';
import { Eye, EyeOff } from 'lucide-react';
import { getPublicTenants, type PublicTenantDto } from '@/lib/api/auth';
const PLATFORM_LOGIN_PATH = '/platform/login';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const notice =
    (location.state as { notice?: string } | null)?.notice ?? null;
  const isPlatformLogin = location.pathname === PLATFORM_LOGIN_PATH;
  const loginMode: LoginMode = isPlatformLogin ? 'superAdmin' : 'all';
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [tenantsLoading, setTenantsLoading] = useState(true);
  const [tenants, setTenants] = useState<PublicTenantDto[]>([]);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      mode: 'all',
      emailOrUsername: DUMMY_LOGIN_CREDENTIALS.emailOrUsername,
      password: DUMMY_LOGIN_CREDENTIALS.password,
      locationId: CLINIC_LOCATIONS[0].value,
    },
  });

  useEffect(() => {
    setValue('mode', loginMode);
    setSubmitError(null);
  }, [loginMode, setValue]);

  useEffect(() => {
    let active = true;
    setTenantsLoading(true);
    getPublicTenants()
      .then((list) => {
        if (!active) return;
        setTenants(list);
        const preferred =
          list.find((t) => t.tenantCode === DUMMY_LOGIN_CREDENTIALS.tenantCode) ??
          list[0];
        if (preferred?.tenantCode) {
          setValue('tenantCode', preferred.tenantCode);
          setValue(
            'locationId',
            preferred.city?.trim() ||
            preferred.state?.trim() ||
            preferred.tenantCode,
          );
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
  }, [setValue]);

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
      const name = tenant.clinicName || tenant.name || tenant.tenantCode;
      const place = [tenant.city, tenant.state].filter(Boolean).join(', ');
      return {
        value: tenant.tenantCode,
        label: place ? `${name} — ${place}` : name,
      };
    });
  }, [tenants]);

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    const usernameOrEmail = values.emailOrUsername.trim();
    const isHospitalLogin = values.mode === 'all';
    const tenantCode = isHospitalLogin
      ? values.tenantCode?.trim() || undefined
      : undefined;
    try {
      const response = await login({
        tenantCode,
        usernameOrEmail,
        password: values.password,
      });
      const session = mapAuthTokenToSession(response);
      setAuthSession(session.token, session.user, session.tenant);
      if (isHospitalLogin) {
        const tenant = response.tenant;
        const clinicLocation =
          tenant?.city?.trim() || tenant?.state?.trim() || tenant?.tenantCode;
        if (clinicLocation) setStoredClinicLocation(clinicLocation);
      }
      navigate('/dashboard');
    } catch (error) {
      applyApiFieldErrors(setError, error, {
        username: 'emailOrUsername',
        usernameOrEmail: 'emailOrUsername',
        email: 'emailOrUsername',
      });
      setSubmitError(
        error instanceof ApiError
          ? error.message
          : resolveErrorMessage(error, 'Login failed. Please try again.'),
      );
    }
  };

  const forgotPasswordPath = isPlatformLogin
    ? '/platform/forgot-password'
    : '/forgot-password';

  return (
    <AuthLayout variant="login" aside={<DoshaDiagram />}>
      <div className="login-form w-full">
        <BrandHeader
          className="mb-5"
          variant={loginMode === 'superAdmin' ? 'platform' : 'clinic'}
        />

        <div className="mb-4">
          <h2 className="font-sans text-[clamp(22px,3vw,28px)] font-medium leading-none tracking-normal text-[#422C23]">
            Welcome back!
          </h2>
          <p className="mt-2 font-sans text-[13px] font-normal leading-snug text-text-muted">
            Enter your Credentials to access your account
          </p>
          {notice ? (
            <p className="mt-3 rounded-lg bg-success/10 px-3 py-2 text-xs text-brown">
              {notice}
            </p>
          ) : null}
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
          <input type="hidden" {...register('mode')} />
          {loginMode === 'all' ? (
            <Select
              fieldVariant="auth"
              label="Location"
              placeholder={
                tenantsLoading ? 'Loading clinics…' : 'Select clinic'
              }
              options={hospitalOptions}
              error={errors.tenantCode?.message}
              disabled={tenantsLoading && tenants.length === 0}
              {...register('tenantCode')}
            />
          ) : null}
          <Input
            fieldVariant="auth"
            label={
              loginMode === 'superAdmin'
                ? 'Email address'
                : 'Username or email address'
            }
            placeholder={
              loginMode === 'superAdmin'
                ? 'Enter your email address'
                : 'Username or email address'
            }
            error={errors.emailOrUsername?.message}
            {...register('emailOrUsername')}
          />

          <div className="space-y-3.5">


            <div className="relative">
              <Input
                fieldVariant="auth"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                error={errors.password?.message}
                {...register('password')}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-[34px] text-text-muted hover:text-brown"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="-mt-1.5 text-right">
              <Link
                to={forgotPasswordPath}
                state={{
                  email: watch('emailOrUsername')?.trim() || undefined,
                  tenantCode: watch('tenantCode')?.trim() || undefined,
                }}
                className="text-[12px] text-text-muted hover:text-gold"
              >
                Forgot password
              </Link>
            </div>
          </div>

          {submitError && (
            <p className="text-sm text-danger" role="alert">
              {submitError}
            </p>
          )}

          <Button
            type="submit"
            fullWidth
            disabled={isSubmitting}
            className="mt-2 rounded-lg bg-[#BE880B] py-2.5 text-[14px] font-semibold text-white hover:bg-gold-dark"
          >
            Login
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
