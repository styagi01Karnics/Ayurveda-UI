const TECHNICAL_MESSAGE =
  /^(GET|POST|PUT|PATCH|DELETE)\s+\/api\/|request failed \(\d+\)|request was not successful|validation failed\.?$/i;

const FIELD_LABELS: Record<string, string> = {
  fullName: 'Full name',
  name: 'Name',
  gender: 'Gender',
  dateOfBirth: 'Date of birth',
  age: 'Age',
  mobileNumber: 'Mobile number',
  email: 'Email',
  state: 'State',
  city: 'City',
  address: 'Permanent address',
  permanentAddress: 'Permanent address',
  emergencyContactName: 'Emergency contact name',
  emergencyRelationship: 'Relation',
  emergencyPhoneNumber: 'Emergency phone',
  emergencyPhone: 'Emergency phone',
  idProofType: 'ID proof type',
  idProofNumber: 'ID number',
  occupation: 'Occupation',
  insuranceDetails: 'Insurance details',
  assignedDoctorId: 'Assigned doctor',
  assignedDoctor: 'Assigned doctor',
  consultationTypes: 'Consultation type',
  consultationTypeIds: 'Consultation type',
  registrationDate: 'Appointment date',
  slotTime: 'Appointment time',
  appointmentTime: 'Appointment time',
  usernameOrEmail: 'Username or email',
  password: 'Password',
  currentPassword: 'Current password',
  newPassword: 'New password',
  confirmPassword: 'Confirm password',
  tenantCode: 'Hospital code',
  clinicName: 'Clinic name',
  pinCode: 'PIN code',
};

export const BOOKING_FIELD_MAP: Record<string, string> = {
  'patient.fullName': 'fullName',
  'patient.gender': 'gender',
  'patient.dateOfBirth': 'dateOfBirth',
  'patient.age': 'age',
  'patient.mobileNumber': 'mobileNumber',
  'patient.email': 'email',
  'patient.state': 'state',
  'patient.city': 'city',
  'patient.address': 'permanentAddress',
  address: 'permanentAddress',
  'patient.emergencyContactName': 'emergencyName',
  emergencyContactName: 'emergencyName',
  'patient.emergencyRelationship': 'emergencyRelation',
  emergencyRelationship: 'emergencyRelation',
  'patient.emergencyPhoneNumber': 'emergencyPhone',
  emergencyPhoneNumber: 'emergencyPhone',
  'patient.idProofType': 'idProofType',
  'patient.idProofNumber': 'idNumber',
  idProofNumber: 'idNumber',
  'patient.occupation': 'occupation',
  'patient.insuranceDetails': 'insuranceDetails',
  assignedDoctorId: 'assignedDoctor',
  consultationTypes: 'consultationTypeIds',
  slotTime: 'appointmentTime',
};

function lastFieldSegment(field: string): string {
  const trimmed = field.trim();
  const parts = trimmed.split('.').filter(Boolean);
  return parts[parts.length - 1] ?? trimmed;
}

export function fieldLabel(field: string): string {
  const key = lastFieldSegment(field);
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (char) => char.toUpperCase())
    .trim();
}

function firstString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = firstString(item);
      if (text) return text;
    }
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return (
      firstString(record.defaultMessage) ||
      firstString(record.message) ||
      firstString(record.msg) ||
      firstString(record.error)
    );
  }
  return '';
}

function addFieldError(
  target: Record<string, string>,
  field: unknown,
  message: unknown,
) {
  if (typeof field !== 'string' || !field.trim()) return;
  const text = firstString(message);
  if (!text) return;
  target[field.trim()] = text;
}

function collectFromUnknown(
  value: unknown,
  target: Record<string, string>,
) {
  if (!value) return;

  if (Array.isArray(value)) {
    for (const item of value) {
      if (!item || typeof item !== 'object') continue;
      const record = item as Record<string, unknown>;
      addFieldError(
        target,
        record.field ?? record.property ?? record.path ?? record.name,
        record.defaultMessage ?? record.message ?? record.msg ?? record.error,
      );
    }
    return;
  }

  if (typeof value !== 'object') return;
  const record = value as Record<string, unknown>;

  for (const [key, nested] of Object.entries(record)) {
    if (
      [
        'success',
        'status',
        'message',
        'error',
        'timestamp',
        'path',
        'trace',
      ].includes(key)
    ) {
      continue;
    }
    if (typeof nested === 'string' && nested.trim()) {
      target[key] = nested.trim();
      continue;
    }
    if (Array.isArray(nested) || (nested && typeof nested === 'object')) {
      const text = firstString(nested);
      if (text && !Array.isArray(nested)) {
        target[key] = text;
      }
    }
  }
}

export function extractApiFieldErrors(body: unknown): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  if (!body || typeof body !== 'object') return fieldErrors;

  const record = body as Record<string, unknown>;
  collectFromUnknown(record.errors, fieldErrors);
  collectFromUnknown(record.fieldErrors, fieldErrors);
  collectFromUnknown(record.violations, fieldErrors);
  collectFromUnknown(record.details, fieldErrors);

  if (record.data && typeof record.data === 'object' && !Array.isArray(record.data)) {
    collectFromUnknown(record.data, fieldErrors);
  }

  return fieldErrors;
}

export function humanizeFieldError(field: string, message: string): string {
  const label = fieldLabel(field);
  const text = message.trim();
  if (!text) return `${label} is invalid`;

  if (/must not be blank|must not be empty|must not be null|is required|cannot be empty/i.test(text)) {
    return `${label} is required`;
  }
  if (/must match|invalid|not a valid/i.test(text)) {
    if (/mobile|phone/i.test(label) || /\[6-9\]/.test(text)) {
      return 'Enter a valid Indian 10-digit mobile number';
    }
    if (/email/i.test(label)) return 'Enter a valid email';
    return `${label} is invalid`;
  }
  if (/size must be between|length must be|at least/i.test(text)) {
    return `${label} ${text.replace(/^.*?(must|length|size)/i, '$1')}`.replace(
      /\s+/g,
      ' ',
    );
  }
  if (text.toLowerCase().includes(label.toLowerCase())) return text;
  return `${label}: ${text}`;
}

export function formatFieldErrors(fieldErrors: Record<string, string>): string {
  const messages = Object.entries(fieldErrors).map(([field, message]) =>
    humanizeFieldError(field, message),
  );
  if (messages.length === 0) return '';
  if (messages.length === 1) return messages[0];
  return messages.slice(0, 3).join(' ');
}

export function humanizeApiMessage(
  message: string | undefined,
  fieldErrors: Record<string, string> = {},
  fallback = 'Something went wrong. Please try again.',
): string {
  const fieldMessage = formatFieldErrors(fieldErrors);
  if (fieldMessage) return fieldMessage;

  const raw = message?.trim() ?? '';
  if (!raw) return fallback;

  const withoutPrefix = raw
    .replace(/^(GET|POST|PUT|PATCH|DELETE)\s+\S+\s+failed:\s*/i, '')
    .trim();

  if (!withoutPrefix || TECHNICAL_MESSAGE.test(withoutPrefix)) {
    if (/validation failed/i.test(withoutPrefix || raw)) {
      return 'Please check the form and fix the highlighted fields.';
    }
    return fallback;
  }

  if (/validation failed/i.test(withoutPrefix)) {
    return 'Please check the form and fix the highlighted fields.';
  }

  return withoutPrefix;
}

export function mapApiFieldToFormField(
  apiField: string,
  fieldMap: Record<string, string> = {},
): string {
  if (fieldMap[apiField]) return fieldMap[apiField];
  const last = lastFieldSegment(apiField);
  if (fieldMap[last]) return fieldMap[last];
  return last;
}
