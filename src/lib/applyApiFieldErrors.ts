import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '@/lib/api/client';
import {
  extractApiFieldErrors,
  humanizeFieldError,
  mapApiFieldToFormField,
} from '@/lib/api/apiErrors';

export function getErrorFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError) return error.fieldErrors;
  if (error && typeof error === 'object' && 'body' in error) {
    return extractApiFieldErrors((error as { body?: unknown }).body);
  }
  return {};
}

export function applyApiFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  error: unknown,
  fieldMap: Record<string, string> = {},
): string[] {
  const fieldErrors = getErrorFieldErrors(error);
  const applied: string[] = [];

  for (const [apiField, message] of Object.entries(fieldErrors)) {
    const formField = mapApiFieldToFormField(apiField, fieldMap) as Path<T>;
    setError(formField, {
      type: 'server',
      message: humanizeFieldError(apiField, message),
    });
    applied.push(formField);
  }

  if (applied.length > 0) {
    window.setTimeout(() => {
      const invalid = document.querySelector<HTMLElement>(
        '[aria-invalid="true"]',
      );
      invalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      invalid?.focus();
    }, 0);
  }

  return applied;
}
