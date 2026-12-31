import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { BrandHeader } from '@/components/auth/BrandHeader';
import { DoshaDiagram } from '@/components/auth/DoshaDiagram';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { resetPassword } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { applyApiFieldErrors } from '@/lib/applyApiFieldErrors';
import { resolveErrorMessage } from '@/lib/uiMessages';
import {
  passwordRequirements,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from '@/lib/validation/resetPassword.schema';

const PLATFORM_RESET_PATH = '/platform/reset-password';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const isPlatform = location.pathname === PLATFORM_RESET_PATH;
  const loginPath = isPlatform ? '/platform/login' : '/login';
  const forgotPath = isPlatform
    ? '/platform/forgot-password'
    : '/forgot-password';
  const token = searchParams.get('token')?.trim() || '';
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token,
      newPassword: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    setValue('token', token);
  }, [setValue, token]);

  const missingTokenMessage = useMemo(
    () =>
      token
        ? null
        : 'This reset link is missing a token. Request a new password reset.',
    [token],
  );

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await resetPassword({
        token,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });
      navigate(loginPath, {
        replace: true,
        state: { notice: 'Your password has been reset. Please log in.' },
      });
    } catch (error) {
      applyApiFieldErrors(setError, error);
      setSubmitError(
        error instanceof ApiError
          ? error.message
          : resolveErrorMessage(error, 'Could not reset password. Try again later.'),
      );
    }
  });

  return (
    <AuthLayout variant="login" aside={<DoshaDiagram />}>
      <div className="login-form w-full">
        <BrandHeader
          className="mb-5"
          variant={isPlatform ? 'platform' : 'clinic'}
        />

        <div className="mb-4">
          <h2 className="font-sans text-[clamp(22px,3vw,28px)] font-medium leading-none tracking-normal text-[#422C23]">
            Reset password
          </h2>
          <p className="mt-2 font-sans text-[13px] font-normal leading-snug text-text-muted">
            Choose a new password for your account
          </p>
        </div>

        {missingTokenMessage ? (
          <div className="space-y-3.5">
            <p className="text-sm text-danger" role="alert">
              {missingTokenMessage}
            </p>
            <Link
              to={forgotPath}
              className="inline-flex text-[13px] font-medium text-gold hover:underline"
            >
              Request a new reset
            </Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
            <input type="hidden" {...register('token')} />
            <div className="relative">
              <Input
                fieldVariant="auth"
                label="New Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="New password"
                error={errors.newPassword?.message}
                {...register('newPassword')}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-[34px] text-text-muted hover:text-brown"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <div className="relative">
              <Input
                fieldVariant="auth"
                label="Confirm Password"
                type={showConfirm ? 'text' : 'password'}
                placeholder="Confirm password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                className="absolute right-3 top-[34px] text-text-muted hover:text-brown"
                aria-label={
                  showConfirm ? 'Hide confirm password' : 'Show confirm password'
                }
              >
                {showConfirm ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {passwordRequirements.map((req) => (
                <p
                  key={req}
                  className="flex items-center gap-1.5 text-xs text-text-muted"
                >
                  <span className="h-1 w-1 rounded-full bg-text-muted" />
                  {req}
                </p>
              ))}
            </div>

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
              {isSubmitting ? 'Saving…' : 'Reset password'}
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
