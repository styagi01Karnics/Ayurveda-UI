import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/app/ToastContext';
import { PageShell } from '@/components/layout/PageShell';
import { CancelAppointmentModal } from '@/components/doctors/CancelAppointmentModal';
import { ConsultationNotStartedModal } from '@/components/doctors/ConsultationNotStartedModal';
import { DoctorScheduleStatCards } from '@/components/doctors/DoctorScheduleStatCards';
import { DoctorScheduleTable } from '@/components/doctors/DoctorScheduleTable';
import { AppIcon } from '@/components/ui/AppIcon';
import { AsyncStatus } from '@/components/ui/AsyncStatus';
import { Button } from '@/components/ui/Button';
import { FilterControl, ListPanel } from '@/components/ui/ListPanel';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { DOCTOR_FILTER_OPTIONS } from '@/data/mock/doctors';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useClientPagination } from '@/hooks/useClientPagination';
import {
  cancelAppointment,
  getAppointmentStats,
  getDoctorTodayAppointments,
  getTodayAppointments,
  markAppointmentInConsultation,
} from '@/lib/api/appointments';
import { ApiError } from '@/lib/api/client';
import { resolveLoginDoctorId } from '@/lib/api/doctors';
import {
  mapAppointmentStatsToDoctorStats,
  mapTodayAppointmentToScheduleItem,
} from '@/lib/api/mappers';
import { isConsultationNotStartedError } from '@/lib/appointmentAlerts';
import { assets } from '@/lib/assets';
import { getStoredUser, isDoctorLogin } from '@/lib/auth';
import type { DoctorScheduleItem, VisitType } from '@/types';

export function DoctorsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState('');
  const [visitTypeFilter, setVisitTypeFilter] = useState('');
  const [cancelTarget, setCancelTarget] = useState<DoctorScheduleItem | null>(
    null,
  );
  const [startingId, setStartingId] = useState<string | null>(null);
  const [notStartedTarget, setNotStartedTarget] = useState<DoctorScheduleItem | null>(
    null,
  );
  const [cancelling, setCancelling] = useState(false);
  const [localSchedule, setLocalSchedule] = useState<DoctorScheduleItem[]>([]);

  const { data, loading, error, reload } = useAsyncData(async () => {
    const currentUser = getStoredUser();
    const doctorLogin = isDoctorLogin(currentUser);
    const loginDoctorId = doctorLogin
      ? await resolveLoginDoctorId(
          currentUser?.userCode,
          currentUser?.email,
          currentUser?.doctorId,
        )
      : undefined;

    if (doctorLogin && !loginDoctorId) {
      return {
        stats: mapAppointmentStatsToDoctorStats(null),
        schedule: [] as DoctorScheduleItem[],
      };
    }

    const [stats, today] = await Promise.all([
      getAppointmentStats(loginDoctorId).catch(() => null),
      loginDoctorId
        ? getDoctorTodayAppointments(loginDoctorId)
            .then((res) => ({
              appointments: (res.appointments ?? []).map(mapTodayAppointmentToScheduleItem),
            }))
            .catch(() => ({ appointments: [] as DoctorScheduleItem[] }))
        : getTodayAppointments()
            .then((res) => ({
              appointments: (res.appointments ?? []).map(mapTodayAppointmentToScheduleItem),
            }))
            .catch(() => ({ appointments: [] as DoctorScheduleItem[] })),
    ]);

    return {
      stats: mapAppointmentStatsToDoctorStats(stats),
      schedule: today.appointments,
    };
  }, {
    stats: mapAppointmentStatsToDoctorStats(null),
    schedule: [] as DoctorScheduleItem[],
  });

  const schedule = useMemo(() => {
    const ids = new Set(localSchedule.map((item) => item.id));
    return [
      ...localSchedule,
      ...data.schedule.filter((item) => !ids.has(item.id)),
    ];
  }, [data.schedule, localSchedule]);

  const filteredSchedule = useMemo(() => {
    return schedule.filter((item) => {
      const matchesStatus = !statusFilter || item.status === statusFilter;
      const matchesVisit =
        !visitTypeFilter ||
        item.visitType === (visitTypeFilter as VisitType);
      return matchesStatus && matchesVisit;
    });
  }, [schedule, statusFilter, visitTypeFilter]);

  const {
    page,
    setPage,
    pageSize,
    totalPages,
    totalElements,
    pageItems,
    resetPage,
  } = useClientPagination(filteredSchedule);

  useEffect(() => {
    resetPage();
  }, [statusFilter, visitTypeFilter, resetPage]);

  const headerAction = useMemo(
    () => (
      <Button
        className="h-9 gap-1.5 px-4 py-0 text-sm"
        onClick={() => navigate('/appointments')}
      >
        <AppIcon src={assets.icons.add} className="h-4 w-4" />
        Book Appointment
      </Button>
    ),
    [navigate],
  );

  const handleStart = async (bookingId: string) => {
    if (startingId) return;
    const item = schedule.find((row) => row.id === bookingId);
    if (!item) return;

    const patientPath = `/doctors/patient/${item.patientDetailId}?bookingId=${encodeURIComponent(bookingId)}`;

    if (item.status === 'Completed') {
      navigate(`${patientPath}&editPrescription=true`);
      return;
    }

    if (item.status === 'In Consultation') {
      navigate(patientPath);
      return;
    }

    setStartingId(bookingId);
    try {
      await markAppointmentInConsultation(bookingId);
      setLocalSchedule((prev) =>
        prev.map((row) =>
          row.id === bookingId
            ? { ...row, status: 'In Consultation' as const }
            : row,
        ),
      );
      navigate(patientPath);
    } catch (err) {
      if (isConsultationNotStartedError(err)) {
        setNotStartedTarget(item);
        return;
      }
      showToast({
        title: 'Could not start consultation',
        message:
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Please try again.',
      });
    } finally {
      setStartingId(null);
    }
  };

  const handleCancelConfirm = async (reason: string) => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelAppointment(cancelTarget.id, reason);
      setLocalSchedule((prev) => prev.filter((row) => row.id !== cancelTarget.id));
      showToast({
        title: 'Appointment has been cancelled',
        message: `${cancelTarget.patient}'s appointment was cancelled.`,
      });
      await reload();
    } catch (err) {
      showToast({
        title: 'Cancellation failed',
        message:
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not cancel appointment.',
      });
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  };

  return (
    <PageShell className="space-y-5">
      <AsyncStatus loading={loading} error={error} onRetry={reload}>
        <div className="space-y-5">
          <DoctorScheduleStatCards stats={data.stats} />

          <ListPanel
            actions={headerAction}
            filters={
              <>
                <FilterControl>
                  <Select
                    placeholder="Status"
                    options={[...DOCTOR_FILTER_OPTIONS.status]}
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  />
                </FilterControl>
                <FilterControl>
                  <Select
                    placeholder="Visit type"
                    options={[...DOCTOR_FILTER_OPTIONS.visitType]}
                    value={visitTypeFilter}
                    onChange={(e) => setVisitTypeFilter(e.target.value)}
                  />
                </FilterControl>
              </>
            }
          >
            <AsyncStatus
              loading={false}
              error={null}
              empty={filteredSchedule.length === 0}
              emptyMessage="No appointments scheduled for today."
            >
              <DoctorScheduleTable
                embedded
                items={pageItems}
                onStart={handleStart}
                onCancel={(id) => {
                  const item = schedule.find((row) => row.id === id);
                  if (item) setCancelTarget(item);
                }}
                startingId={startingId}
              />
              <Pagination
                page={page}
                totalPages={totalPages}
                totalElements={totalElements}
                pageSize={pageSize}
                onPageChange={setPage}
                disabled={loading}
              />
            </AsyncStatus>
          </ListPanel>
        </div>
      </AsyncStatus>

      <CancelAppointmentModal
        open={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        onConfirm={handleCancelConfirm}
        loading={cancelling}
      />

      <ConsultationNotStartedModal
        open={Boolean(notStartedTarget)}
        appointment={notStartedTarget}
        onClose={() => setNotStartedTarget(null)}
      />
    </PageShell>
  );
}
