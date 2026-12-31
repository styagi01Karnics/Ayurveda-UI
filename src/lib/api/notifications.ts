import { apiConfig } from './config';
import { apiRequest, apiRequestList } from './client';
import { apiEndpoints } from './endpoints';

const url = (path: string) => `${apiConfig.notification}${path}`;
const ep = apiEndpoints.notifications;

export type NotificationTypeApi =
  | 'APPOINTMENT'
  | 'BILLING'
  | 'MEDICINE'
  | 'THERAPY'
  | 'SYSTEM'
  | 'GENERAL';

export type NotificationPriorityApi =
  | 'LOW'
  | 'MEDIUM'
  | 'NORMAL'
  | 'HIGH'
  | 'URGENT';

export interface NotificationDto {
  id: string;
  recipientUserId: string;
  recipientUserCode?: string | null;
  recipientUserName?: string;
  recipientRole?: string;
  title: string;
  message: string;
  type: NotificationTypeApi | string;
  priority: NotificationPriorityApi | string;
  referenceId?: string | null;
  referenceType?: string | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface CreateNotificationPayload {
  recipientUserId?: string;
  recipientUserCode?: string;
  recipientUserName?: string;
  recipientRole?: string;
  title: string;
  message: string;
  type: NotificationTypeApi | string;
  priority: NotificationPriorityApi | string;
  referenceId?: string;
  referenceType?: string;
}

export interface SendEmailPayload {
  to: string;
  subject: string;
  body: string;
}

export interface NotificationsQuery {
  userId?: string;
  userCode?: string;
  roleId?: string;
  unreadOnly?: boolean;
  type?: NotificationTypeApi | string;
}

export interface UnreadCountDto {
  unreadCount: number;
}

export function getNotifications(query: NotificationsQuery) {
  const params = new URLSearchParams();
  if (query.userId) params.set('userId', query.userId);
  if (query.userCode) params.set('userCode', query.userCode);
  if (query.roleId) params.set('roleId', query.roleId);
  if (query.unreadOnly) params.set('unreadOnly', 'true');
  if (query.type) params.set('type', query.type);
  return apiRequestList<NotificationDto>(
    url(`${ep.base}?${params.toString()}`),
  );
}

export async function getUnreadNotificationCount(
  query: Pick<NotificationsQuery, 'userId' | 'roleId' | 'userCode'>,
): Promise<number> {
  const params = new URLSearchParams();
  if (query.userId) params.set('userId', query.userId);
  if (query.userCode) params.set('userCode', query.userCode);
  if (query.roleId) params.set('roleId', query.roleId);
  const data = await apiRequest<UnreadCountDto | number>(
    url(`${ep.unreadCount}?${params.toString()}`),
  );
  if (typeof data === 'number') return data;
  return Number(data?.unreadCount ?? 0);
}

export function getNotificationById(id: string) {
  return apiRequest<NotificationDto>(url(ep.byId(id)));
}

export function createNotification(payload: CreateNotificationPayload) {
  return apiRequest<NotificationDto>(url(ep.base), {
    method: 'POST',
    body: payload,
  });
}

export function sendEmail(payload: SendEmailPayload) {
  return apiRequest<void>(url(ep.email), {
    method: 'POST',
    body: payload,
  });
}

export function markNotificationRead(id: string, userId?: string, roleId?: string) {
  const params = new URLSearchParams();
  if (userId) params.set('userId', userId);
  if (roleId) params.set('roleId', roleId);
  const qs = params.toString();
  return apiRequest<NotificationDto>(
    url(`${ep.markRead(id)}${qs ? `?${qs}` : ''}`),
    { method: 'PUT' },
  );
}

export function markAllNotificationsRead(
  query: Pick<NotificationsQuery, 'userId' | 'roleId' | 'userCode'>,
) {
  const params = new URLSearchParams();
  if (query.userId) params.set('userId', query.userId);
  if (query.userCode) params.set('userCode', query.userCode);
  if (query.roleId) params.set('roleId', query.roleId);
  return apiRequest<void>(
    url(`${ep.markAllRead}?${params.toString()}`),
    { method: 'PUT' },
  );
}

export function deleteNotification(id: string) {
  return apiRequest<void>(url(ep.byId(id)), { method: 'DELETE' });
}
