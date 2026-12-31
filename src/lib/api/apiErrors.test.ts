import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import {
  extractApiFieldErrors,
  humanizeApiMessage,
} from '@/lib/api/apiErrors';
import { resolveErrorMessage } from '@/lib/uiMessages';

describe('extractApiFieldErrors', () => {
  it('reads field errors from a validation payload', () => {
    expect(
      extractApiFieldErrors({
        success: false,
        message: 'Validation failed',
        data: {
          'patient.address': 'must not be blank',
          'patient.mobileNumber': 'must match "^[6-9]\\d{9}$"',
        },
      }),
    ).toEqual({
      'patient.address': 'must not be blank',
      'patient.mobileNumber': 'must match "^[6-9]\\d{9}$"',
    });
  });

  it('reads Spring-style error arrays', () => {
    expect(
      extractApiFieldErrors({
        message: 'Validation failed',
        errors: [{ field: 'email', defaultMessage: 'must be a well-formed email address' }],
      }),
    ).toEqual({
      email: 'must be a well-formed email address',
    });
  });
});

describe('humanizeApiMessage', () => {
  it('turns a technical booking failure into a form message', () => {
    expect(
      humanizeApiMessage('POST /api/v1/appointments failed: Validation failed.'),
    ).toBe('Please check the form and fix the highlighted fields.');
  });

  it('prefers field-level validation messages', () => {
    expect(
      humanizeApiMessage('Validation failed', {
        'patient.address': 'must not be blank',
      }),
    ).toBe('Permanent address is required');
  });
});

describe('ApiError', () => {
  it('stores a user-facing message for validation failures', () => {
    const error = new ApiError('Validation failed', 400, {
      message: 'Validation failed',
      data: { address: 'must not be blank' },
    });
    expect(error.message).toBe('Permanent address is required');
    expect(resolveErrorMessage(error)).toBe('Permanent address is required');
  });
});
