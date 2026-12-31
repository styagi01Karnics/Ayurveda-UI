export interface NotificationAudience {
  userId?: string;
  userCode?: string;
  roleId?: string;
}

/** Doctor lists use the doctor id in `userId`. Admin lists use `roleId=ADMIN`. */
export function notificationQueryForRole(input: {
  isDoctor: boolean;
  isAdmin: boolean;
  userId?: string;
  doctorId?: string;
  userCode?: string;
}): NotificationAudience | null {
  if (input.isDoctor) {
    const doctorId = input.doctorId?.trim();
    if (!doctorId) return null;
    return {
      userId: doctorId,
      userCode: input.userCode?.trim() || undefined,
    };
  }
  if (input.isAdmin) {
    return { roleId: 'ADMIN' };
  }
  const userId = input.userId?.trim();
  if (!userId) return null;
  return {
    userId,
    userCode: input.userCode?.trim() || undefined,
  };
}
