import { getUsers } from '@/lib/api/auth';
import { getDoctorById } from '@/lib/api/doctors';
import { createNotification } from '@/lib/api/notifications';

export interface NewAppointmentNotice {
  doctorId?: string;
  patientName?: string;
  appointmentDate?: string;
  slotTime?: string;
  bookingId?: string;
}

function formatSlot(slotTime?: string): string {
  const raw = (slotTime ?? '').trim();
  if (!raw) return '';
  return raw.length >= 5 ? raw.slice(0, 5) : raw;
}

/** Creates an in-app appointment notification for the assigned doctor. */
export async function notifyDoctorOfNewAppointment(
  notice: NewAppointmentNotice,
): Promise<void> {
  const doctorId = notice.doctorId?.trim();
  if (!doctorId) return;

  try {
    const doctor = await getDoctorById(doctorId).catch(() => null);
    const users = await getUsers().catch(() => []);
    const doctorEmail = doctor?.email?.trim().toLowerCase();
    const doctorUserCode = doctor?.userCode?.trim().toLowerCase();
    const matchedUser = users.find((user) => {
      if (user.doctorId && user.doctorId === doctorId) return true;
      if (
        doctorUserCode &&
        user.userCode?.trim().toLowerCase() === doctorUserCode
      ) {
        return true;
      }
      if (doctorEmail && user.email?.trim().toLowerCase() === doctorEmail) {
        return true;
      }
      return false;
    });

    const recipientUserId = matchedUser?.id;
    const recipientUserCode = matchedUser?.userCode || doctor?.userCode;
    if (!recipientUserId && !recipientUserCode) return;

    const patientName = notice.patientName?.trim() || 'A patient';
    const when = [notice.appointmentDate, formatSlot(notice.slotTime)]
      .filter(Boolean)
      .join(' ');

    await createNotification({
      recipientUserId,
      recipientUserCode: recipientUserCode || undefined,
      recipientUserName: doctor?.name || doctor?.doctorName || matchedUser?.fullName,
      recipientRole: 'DOCTOR',
      title: 'New appointment',
      message: when
        ? `${patientName} is booked for ${when}.`
        : `${patientName} has a new appointment.`,
      type: 'APPOINTMENT',
      priority: 'MEDIUM',
      referenceId: notice.bookingId,
      referenceType: 'APPOINTMENT',
    });
  } catch {
    // Booking should still succeed if the notification service is unavailable.
  }
}
