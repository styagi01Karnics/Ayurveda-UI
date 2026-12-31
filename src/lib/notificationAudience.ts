export interface NotificationAudience {
  userId?: string;
  userCode?: string;
  roleId?: string;
}

/** Doctor lists use the doctor id in `userId`. Admin lists send `roleId=ADMIN` and the login `userId`. */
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
    const userId = input.userId?.trim();
    if (!userId) return null;
    return { roleId: 'ADMIN', userId };
  }
  const userId = input.userId?.trim();
  if (!userId) return null;
  return {
    userId,
    userCode: input.userCode?.trim() || undefined,
  };
}
