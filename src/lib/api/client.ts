import type { ApiResponse } from './types';
import { getStoredToken, handleUnauthorizedSession } from '@/lib/auth';
import {
  extractApiFieldErrors,
  humanizeApiMessage,
} from '@/lib/api/apiErrors';

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, status: number, body?: unknown) {
    const fieldErrors = extractApiFieldErrors(body);
    super(humanizeApiMessage(message, fieldErrors));
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    this.fieldErrors = fieldErrors;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

function authHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function messageFromBody(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const msg = (body as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  return fallback;
}

/** Check if the response or body indicates an expired/unauthorized session */
function checkUnauthorized(status: number, parsedBody?: unknown): void {
  if (status === 401) {
    handleUnauthorizedSession();
    return;
  }

  if (parsedBody && typeof parsedBody === 'object') {
    const bodyObj = parsedBody as { status?: number; message?: string };
    if (
      bodyObj.status === 401 ||
      bodyObj.message === 'Invalid or expired access token.'
    ) {
      handleUnauthorizedSession();
    }
  }
}

export async function apiRequest<T>(
  url: string,
  options: RequestOptions = {},
): Promise<T> {
  const { body, headers, ...rest } = options;

  const response = await fetch(url, {
    ...rest,
    headers: {
      accept: '*/*',
      ...authHeaders(),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const parsed = await parseJson(response);

  // Check for 401 status or token expiration in response
  checkUnauthorized(response.status, parsed);

  if (!response.ok) {
    throw new ApiError(
      messageFromBody(parsed, `Request failed (${response.status})`),
      response.status,
      parsed,
    );
  }

  if (
    parsed &&
    typeof parsed === 'object' &&
    'success' in parsed &&
    'data' in parsed
  ) {
    const envelope = parsed as ApiResponse<T>;
    if (!envelope.success) {
      checkUnauthorized(envelope.status || response.status, envelope);

      throw new ApiError(
        envelope.message || 'Request was not successful',
        envelope.status || response.status,
        envelope,
      );
    }
    return envelope.data;
  }

  return parsed as T;
}

/** Authenticated GET that returns a raw file blob (document download). */
export async function apiRequestBlob(requestUrl: string): Promise<Blob> {
  const response = await fetch(requestUrl, {
    headers: {
      accept: '*/*',
      ...authHeaders(),
    },
  });

  if (!response.ok) {
    const parsed = await parseJson(response);
    checkUnauthorized(response.status, parsed);
    throw new ApiError(
      messageFromBody(parsed, `Request failed (${response.status})`),
      response.status,
      parsed,
    );
  }

  return response.blob();
}

/** Multipart POST — do not set Content-Type; browser adds boundary. */
export async function apiRequestFormData<T>(
  url: string,
  formData: FormData,
  options: Omit<RequestInit, 'body'> = {},
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    method: options.method ?? 'POST',
    headers: {
      accept: '*/*',
      ...authHeaders(),
      ...options.headers,
    },
    body: formData,
  });

  const parsed = await parseJson(response);

  // Check for 401 status or token expiration in response
  checkUnauthorized(response.status, parsed);

  if (!response.ok) {
    throw new ApiError(
      messageFromBody(parsed, `Request failed (${response.status})`),
      response.status,
      parsed,
    );
  }

  if (
    parsed &&
    typeof parsed === 'object' &&
    'success' in parsed &&
    'data' in parsed
  ) {
    const envelope = parsed as ApiResponse<T>;
    if (!envelope.success) {
      checkUnauthorized(envelope.status || response.status, envelope);

      throw new ApiError(
        envelope.message || 'Request was not successful',
        envelope.status || response.status,
        envelope,
      );
    }
    return envelope.data;
  }

  return parsed as T;
}

/** Treat 404 envelopes as empty lists when listing resources.
 * Supports both plain arrays and Spring-style pages (`data.content`).
 */
export async function apiRequestList<T>(
  url: string,
  options?: RequestOptions,
): Promise<T[]> {
  try {
    const data = await apiRequest<
      T[] | { content?: T[]; sales?: T[] } | null
    >(url, options);
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      if (Array.isArray(data.content)) return data.content;
      if (Array.isArray(data.sales)) return data.sales;
    }
    return [];
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

export interface PagedResult<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** Paginated list helper — unwraps `data.content` (or array fallback). */
export async function apiRequestPage<T>(
  url: string,
  options?: RequestOptions,
): Promise<PagedResult<T>> {
  try {
    const data = await apiRequest<
      | T[]
      | {
          content?: T[];
          sales?: T[];
          page?: number;
          size?: number;
          totalElements?: number;
          totalPages?: number;
        }
      | null
    >(url, options);

    if (Array.isArray(data)) {
      return {
        content: data,
        page: 0,
        size: data.length,
        totalElements: data.length,
        totalPages: 1,
      };
    }

    const content = Array.isArray(data?.content)
      ? data.content
      : Array.isArray(data?.sales)
        ? data.sales
        : [];

    return {
      content,
      page: Number(data?.page ?? 0),
      size: Number(data?.size ?? content.length),
      totalElements: Number(data?.totalElements ?? content.length),
      totalPages: Number(data?.totalPages ?? 1),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return {
        content: [],
        page: 0,
        size: 0,
        totalElements: 0,
        totalPages: 0,
      };
    }
    throw error;
  }
}