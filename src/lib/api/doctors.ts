import { apiConfig } from './config';
import { apiRequest, apiRequestPage, type PagedResult } from './client';
import { apiEndpoints } from './endpoints';
import type { CreateDoctorPayload, DoctorDto } from './types';
import { DEFAULT_PAGE_SIZE } from '@/components/ui/Pagination';
import { toCreateDoctorPayload } from '@/lib/createDoctorPayload';

const url = (path: string) => `${apiConfig.doctor}${path}`;

export function getAllDoctorsPaged(
  page = 0,
  size = DEFAULT_PAGE_SIZE,
): Promise<PagedResult<DoctorDto>> {
  return apiRequestPage<DoctorDto>(
    url(`${apiEndpoints.doctors.getAll}?page=${page}&size=${size}`),
  );
}

export async function resolveLoginDoctorId(
  userCode?: string,
  email?: string,
  doctorId?: string,
): Promise<string | undefined> {
  const storedId = doctorId?.trim();
  if (storedId) return storedId;
  if (!userCode && !email) return undefined;
  const doctors = await getAllDoctors().catch(() => []);
  const byCode = userCode
    ? doctors.find((doctor) => doctor.userCode?.toLowerCase() === userCode.toLowerCase())
    : undefined;
  if (byCode) return byCode.id;
  if (!email) return undefined;
  return doctors.find((doctor) => doctor.email?.toLowerCase() === email.toLowerCase())?.id;
}

export function getAllDoctors(page = 0, size = 100) {
  return getAllDoctorsPaged(page, size).then((result) => result.content);
}

/** ACTIVE doctors without an assigned user code — use for user creation dropdowns. */
export function getActiveDoctorsWithoutUserCode() {
  return apiRequest<DoctorDto[] | { content?: DoctorDto[]; data?: DoctorDto[] }>(
    url(apiEndpoints.doctors.getActiveWithoutUserCode),
  ).then((res: any) => {
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.content)) return res.content;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.content)) return res.data.content;
    if (Array.isArray(res?.data?.data)) return res.data.data;
    return [];
  });
}

/** ACTIVE doctors only — use for appointment booking dropdowns. */
export function getActiveDoctorsPaged(
  page = 0,
  size = DEFAULT_PAGE_SIZE,
): Promise<PagedResult<DoctorDto>> {
  return apiRequestPage<DoctorDto>(
    url(`${apiEndpoints.doctors.getActive}?page=${page}&size=${size}`),
  );
}

export function getActiveDoctors(page = 0, size = 100) {
  return getActiveDoctorsPaged(page, size).then((result) => result.content);
}

export function getDoctorById(doctorId: string) {
  return apiRequest<DoctorDto>(url(apiEndpoints.doctors.getById(doctorId)));
}

export function createDoctor(payload: CreateDoctorPayload) {
  return apiRequest<DoctorDto>(url(apiEndpoints.doctors.create), {
    method: 'POST',
    body: toCreateDoctorPayload(payload),
  });
}

export function updateDoctor(doctorId: string, payload: CreateDoctorPayload) {
  return apiRequest<DoctorDto>(url(apiEndpoints.doctors.getById(doctorId)), {
    method: 'PUT',
    body: toCreateDoctorPayload(payload),
  });
}

export function deleteDoctor(doctorId: string) {
  return apiRequest<void>(url(apiEndpoints.doctors.getById(doctorId)), {
    method: 'DELETE',
  });
}

export function updateDoctorStatus(doctorId: string, status: string) {
  return apiRequest<DoctorDto>(url(apiEndpoints.doctors.updateStatus(doctorId)), {
    method: 'PATCH',
    body: { status },
  });
}
