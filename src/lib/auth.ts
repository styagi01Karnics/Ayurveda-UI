import type { AuthUser } from '@/types';
import type { AuthTokenResponse, TenantResponse, UserResponse } from '@/lib/api/auth';
import { clearStoredClinicLocation } from '@/lib/clinicLocations';
import { assets } from '@/lib/assets';
import { CLINIC_BRANDING } from '@/lib/clinicBranding';
import { ALL_PAGE_CODES } from '@/lib/pagePermissions';
import { formatPersonName } from '@/lib/utils';

const AUTH_KEY = 'ganesha_auth_user';
const TOKEN_KEY = 'ganesha_auth_token';
const TENANT_KEY = 'ganesha_auth_tenant';

export const AUTH_SESSION_EVENT = 'ganesha-auth-session';

/** In-memory copies of large data-URL photos/logos that may not fit in localStorage. */
const sessionImages = {
  userPhoto: undefined as string | undefined,
  tenantPhoto: undefined as string | undefined,
  tenantLogo: undefined as string | undefined,
};

export function notifyAuthSessionChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(AUTH_SESSION_EVENT));
}

export function readPhotoUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function isDataUrl(value: string | undefined): boolean {
  return Boolean(value?.startsWith('data:'));
}

function setItemSafe(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function cacheSessionImages(user?: AuthUser | null, tenant?: TenantResponse | null): void {
  if (user) {
    sessionImages.userPhoto = readPhotoUrl(user.photoUrl);
  }
  if (tenant) {
    const tenantPhoto = readPhotoUrl(tenant.photoUrl);
    if (tenantPhoto) sessionImages.tenantPhoto = tenantPhoto;
    const tenantLogo = readPhotoUrl(tenant.logoUrl);
    if (tenantLogo) sessionImages.tenantLogo = tenantLogo;
  }
}

function clearSessionImages(): void {
  sessionImages.userPhoto = undefined;
  sessionImages.tenantPhoto = undefined;
  sessionImages.tenantLogo = undefined;
}

function slimUserForStorage(user: AuthUser): AuthUser {
  if (!isDataUrl(readPhotoUrl(user.photoUrl))) return user;
  const { photoUrl: _photoUrl, ...rest } = user;
  return rest;
}

function slimTenantForStorage(tenant: TenantResponse): TenantResponse {
  const next = { ...tenant };
  if (isDataUrl(readPhotoUrl(next.logoUrl))) delete next.logoUrl;
  if (isDataUrl(readPhotoUrl(next.photoUrl))) delete next.photoUrl;
  return next;
}

/** Profile photo from the stored user, then the clinic/tenant photo. */
export function getProfilePhotoUrl(): string | null {
  return (
    readPhotoUrl(getStoredUser()?.photoUrl) ||
    readPhotoUrl(sessionImages.userPhoto) ||
    readPhotoUrl(getStoredTenant()?.photoUrl) ||
    readPhotoUrl(sessionImages.tenantPhoto) ||
    null
  );
}

export function persistProfilePhoto(
  photoUrl: string | null | undefined,
  extra?: Partial<AuthUser>,
): void {
  const user = getStoredUser();
  const nextPhoto = readPhotoUrl(photoUrl);
  if (nextPhoto) {
    sessionImages.userPhoto = nextPhoto;
  } else if (photoUrl === null || photoUrl === '') {
    sessionImages.userPhoto = undefined;
  }
  if (!user) {
    notifyAuthSessionChanged();
    return;
  }
  setStoredUser({
    ...user,
    ...extra,
    photoUrl: nextPhoto,
  });
}

/** Prefer the user photo, then the tenant photo from login or GET /auth/tenant. */
export function resolveProfilePhotoUrl(
  userPhoto?: unknown,
  tenantPhoto?: unknown,
): string | null {
  const nextUserPhoto = readPhotoUrl(userPhoto);
  const nextTenantPhoto = readPhotoUrl(tenantPhoto);
  if (nextUserPhoto || nextTenantPhoto) {
    return nextUserPhoto || nextTenantPhoto || null;
  }
  return getProfilePhotoUrl();
}

/**
 * Apply the latest API photos to the session.
 * A tenant photo is stored on the tenant. When the user payload has no photo,
 * any previously copied tenant photo is cleared from the user so the UI can
 * show the latest GET /auth/tenant photoUrl.
 */
export function syncSessionPhotos(options: {
  userPhoto?: unknown;
  tenant?: TenantResponse | null;
}): string | null {
  const userPhoto = readPhotoUrl(options.userPhoto);
  if (options.tenant) {
    setStoredTenant(mergeTenantResponse(options.tenant));
  }
  if (userPhoto) {
    persistProfilePhoto(userPhoto);
  } else if (readPhotoUrl(options.tenant?.photoUrl) || getStoredTenant()?.photoUrl) {
    persistProfilePhoto(null);
  }
  return resolveProfilePhotoUrl(
    userPhoto,
    readPhotoUrl(options.tenant?.photoUrl) || getStoredTenant()?.photoUrl,
  );
}

export function mergeTenantResponse(
  incoming: TenantResponse,
  previous: TenantResponse | null = getStoredTenant(),
): TenantResponse {
  return {
    ...previous,
    ...incoming,
    logoUrl: readPhotoUrl(incoming.logoUrl) || readPhotoUrl(previous?.logoUrl) || incoming.logoUrl,
    photoUrl:
      readPhotoUrl(incoming.photoUrl) ||
      readPhotoUrl(previous?.photoUrl) ||
      incoming.photoUrl,
  };
}

export const MOCK_AUTH_TOKEN = 'mock-dev-token';

/** Default credentials for local UI login (no API). */
export const DUMMY_LOGIN_CREDENTIALS = {
  emailOrUsername: '',
  password: '',
  tenantCode: 'GAN-DL',
} as const;

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  try {
    const user = JSON.parse(raw) as AuthUser;
    const photoUrl = readPhotoUrl(user.photoUrl) || readPhotoUrl(sessionImages.userPhoto);
    return photoUrl ? { ...user, photoUrl } : user;
  } catch {
    return null;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredTenant(): TenantResponse | null {
  const raw = localStorage.getItem(TENANT_KEY);
  if (!raw) {
    if (!sessionImages.tenantPhoto && !sessionImages.tenantLogo) return null;
    return {
      id: '',
      tenantCode: '',
      name: '',
      status: 'ACTIVE',
      photoUrl: sessionImages.tenantPhoto,
      logoUrl: sessionImages.tenantLogo,
    };
  }
  try {
    const tenant = JSON.parse(raw) as TenantResponse;
    return {
      ...tenant,
      photoUrl: readPhotoUrl(tenant.photoUrl) || sessionImages.tenantPhoto || tenant.photoUrl,
      logoUrl: readPhotoUrl(tenant.logoUrl) || sessionImages.tenantLogo || tenant.logoUrl,
    };
  } catch {
    return null;
  }
}

/** Clinic/hospital name from the logged-in tenant session. */
export function getClinicDisplayName(): string {
  const tenant = getStoredTenant();
  const name = (tenant?.clinicName || tenant?.name || '').trim();
  return name || CLINIC_BRANDING.name;
}

/**
 * Clinic logo for the UI.
 * Static asset for now; tenant logoUrl will be used once the API is connected.
 */
export function getClinicLogoUrl(): string {
  return assets.brandLogo;
}

/** Clinic contact block for bills / prescriptions (tenant first, branding fallback). */
export function getClinicContactDetails() {
  const tenant = getStoredTenant();
  const lineAddress = [
    tenant?.addressLine1?.trim(),
    tenant?.addressLine2?.trim(),
  ]
    .filter(Boolean)
    .join(', ');
  const cityStatePin = [
    [tenant?.city?.trim(), tenant?.state?.trim()].filter(Boolean).join(', '),
    tenant?.pinCode?.trim(),
  ]
    .filter(Boolean)
    .join(' ');
  const composedAddress = [lineAddress || tenant?.address?.trim(), cityStatePin]
    .filter(Boolean)
    .join(' ');

  return {
    name: getClinicDisplayName(),
    address: composedAddress || CLINIC_BRANDING.address,
    email: tenant?.email?.trim() || CLINIC_BRANDING.email,
    phone:
      tenant?.mobileNumber?.trim() ||
      tenant?.phone?.trim() ||
      CLINIC_BRANDING.doctorPhone,
    website: CLINIC_BRANDING.website,
    gstNo: tenant?.registrationNumberGst?.trim() || CLINIC_BRANDING.gstNo,
    specialties: CLINIC_BRANDING.specialties,
  };
}

export function setStoredUser(user: AuthUser): void {
  cacheSessionImages(user, null);
  const payload = JSON.stringify(user);
  if (!setItemSafe(AUTH_KEY, payload)) {
    setItemSafe(AUTH_KEY, JSON.stringify(slimUserForStorage(user)));
  }
  notifyAuthSessionChanged();
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function setStoredTenant(tenant: unknown): void {
  const record =
    tenant && typeof tenant === 'object' ? (tenant as TenantResponse) : null;
  cacheSessionImages(null, record);
  const payload = JSON.stringify(tenant);
  if (!setItemSafe(TENANT_KEY, payload) && record) {
    setItemSafe(TENANT_KEY, JSON.stringify(slimTenantForStorage(record)));
  }
  notifyAuthSessionChanged();
}

export function setAuthSession(
  token: string,
  user: AuthUser,
  tenant?: unknown,
): void {
  setStoredToken(token);
  setStoredUser(user);
  if (tenant !== undefined) {
    setStoredTenant(tenant);
  }
}

export function clearStoredUser(): void {
  localStorage.removeItem(AUTH_KEY);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function clearStoredTenant(): void {
  localStorage.removeItem(TENANT_KEY);
}

export function clearAuthSession(): void {
  clearStoredToken();
  clearStoredUser();
  clearStoredTenant();
  clearStoredClinicLocation();
  clearSessionImages();
}

/**
 * Clears storage and redirects to login when session is missing or expired.
 */
export function handleUnauthorizedSession(): void {
  clearAuthSession();
  if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
    window.location.href = '/login';
  }
}

/** Check if user currently has an active token */
export function isAuthenticated(): boolean {
  return Boolean(getStoredToken());
}

export function formatAuthRole(tenantRoleName?: string | null): string {
  if (!tenantRoleName || typeof tenantRoleName !== 'string') {
    return '—';
  }
  return tenantRoleName
    .replace(/_/g, ' ')
    .trim();
}

export function isSuperAdmin(user: AuthUser | null | undefined): boolean {
  if (!user) return false;
  const raw = (user.apiRole || user.role || '').toUpperCase().replace(/\s+/g, '_');
  return raw === 'SUPER_ADMIN';
}

/** Hospital ADMIN (or platform SUPER_ADMIN) — can edit clinic/tenant details. */
export function isHospitalAdmin(user: AuthUser | null | undefined): boolean {
  if (!user) return false;
  const raw = (user.apiRole || user.role || '').toUpperCase().replace(/\s+/g, '_');
  return raw === 'ADMIN' || raw === 'SUPER_ADMIN';
}

function normalizeRoleToken(value?: string | null): string {
  return (value ?? '').trim().toUpperCase().replace(/\s+/g, '_');
}

/** Doctor login, including tenant role labels such as "Doctor". */
export function isDoctorLogin(user: AuthUser | null | undefined): boolean {
  if (!user) return false;
  return [
    user.apiRole,
    user.role,
    user.tenantRoleName,
    user.tenantRoleCode,
  ].some((value) => normalizeRoleToken(value) === 'DOCTOR');
}

export function mapUserResponseToAuthUser(
  user: UserResponse,
  tenant?: AuthTokenResponse['tenant'],
): AuthUser {
  const apiRole = user.role;
  const isPlatformSuperAdmin =
    apiRole?.toUpperCase().replace(/\s+/g, '_') === 'SUPER_ADMIN';

  return {
    id: user.id,
    fullName: formatPersonName(user.fullName) || user.fullName,
    role: formatAuthRole(user.tenantRoleName ?? user.role),
    apiRole: user.role ?? undefined,
    email: user.email,
    username: user.username,
    userCode: user.userCode,
    doctorId:
      user.doctorId ||
      (typeof user.doctor?.id === 'string' ? user.doctor.id : undefined),
    tenantId: user.tenantId,
    tenantCode: user.tenantCode ?? tenant?.tenantCode,
    city: tenant?.city,
    schemaName: user.schemaName,
    mobileNumber: user.mobileNumber,
    tenantRoleId: user.tenantRoleId ?? undefined,
    tenantRoleCode: user.tenantRoleCode,
    tenantRoleName: user.tenantRoleName,
    // Super Admin gets full Admin page access in the clinic console.
    pageCodes: isPlatformSuperAdmin
      ? [...ALL_PAGE_CODES]
      : (user.pageCodes ?? []),
    status: user.status,
    photoUrl: readPhotoUrl(user.photoUrl),
  };
}

export function mapAuthTokenToSession(response: AuthTokenResponse): {
  token: string;
  user: AuthUser;
  tenant?: TenantResponse;
} {
  return {
    token: response.accessToken,
    user: mapUserResponseToAuthUser(response.user, response.tenant),
    tenant: response.tenant ?? undefined,
  };
}

/** True when stored session is the old demo mock (not a real JWT). */
export function hasMockAuthSession(): boolean {
  return isMockAuthToken(getStoredToken());
}

export function createMockAuthSession(input: {
  emailOrUsername: string;
  fullName?: string;
}): { token: string; user: AuthUser } {
  const trimmed = input.emailOrUsername.trim();
  const email = trimmed.includes('@')
    ? trimmed
    : `${trimmed}@ganeshaayurvedaa.com`;

  return {
    token: MOCK_AUTH_TOKEN,
    user: {
      id: '00000000-0000-4000-8000-000000000001',
      fullName: input.fullName ?? 'Rahul Sharma',
      role: 'Admin',
      email,
      username: trimmed.includes('@') ? trimmed.split('@')[0] : trimmed,
      tenantId: '00000000-0000-4000-8000-000000000002',
      tenantCode: DUMMY_LOGIN_CREDENTIALS.tenantCode,
      pageCodes: [...ALL_PAGE_CODES],
      status: 'ACTIVE',
    },
  };
}

/** Local login without calling the auth API. Password must be at least 6 characters. */
export function mockLogin(emailOrUsername: string, password: string): AuthUser | null {
  if (password.length < 6) return null;
  const session = createMockAuthSession({ emailOrUsername });
  setAuthSession(session.token, session.user, {
    id: session.user.tenantId ?? '00000000-0000-4000-8000-000000000002',
    tenantCode: DUMMY_LOGIN_CREDENTIALS.tenantCode,
    name: CLINIC_BRANDING.name,
    clinicName: CLINIC_BRANDING.name,
    city: 'New Delhi',
    status: 'ACTIVE',
  });
  return session.user;
}

/** Local signup session without calling the auth API. */
export function mockSignup(data: {
  fullName: string;
  email: string;
  userId: string;
}): AuthUser {
  const session = createMockAuthSession({
    emailOrUsername: data.userId || data.email,
    fullName: data.fullName,
  });
  setAuthSession(session.token, session.user);
  return session.user;
}

export function isMockAuthToken(token: string | null | undefined): boolean {
  return token === MOCK_AUTH_TOKEN;
}

export function getStoredPageCodes(): string[] {
  return getStoredUser()?.pageCodes ?? [];
}