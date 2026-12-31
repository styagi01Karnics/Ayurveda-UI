import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/app/ToastContext';
import { PageShell } from '@/components/layout/PageShell';
import { AppointmentConfirmedModal } from '@/components/appointments/AppointmentConfirmedModal';
import { AppointmentsCalendar } from '@/components/appointments/AppointmentsCalendar';
import { AppointmentsTable } from '@/components/appointments/AppointmentsTable';
import { CalendarEventModal } from '@/components/appointments/CalendarEventModal';
import {
  CreatePatientModal,
  type BookingLookupOptions,
} from '@/components/appointments/CreatePatientModal';
import { FollowUpsTable } from '@/components/appointments/FollowUpsTable';
import { RescheduleAppointmentModal } from '@/components/appointments/RescheduleAppointmentModal';
import { ScheduleFollowUpModal } from '@/components/appointments/ScheduleFollowUpModal';
import { CancelAppointmentModal } from '@/components/doctors/CancelAppointmentModal';
import { AppIcon } from '@/components/ui/AppIcon';
import { AsyncStatus } from '@/components/ui/AsyncStatus';
import { Button } from '@/components/ui/Button';
import { FilterControl, ListPanel } from '@/components/ui/ListPanel';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
import {
  APPOINTMENT_FILTER_OPTIONS,
} from '@/data/mock/appointments';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useClientPagination } from '@/hooks/useClientPagination';
import {
  cancelAppointment,
  getAllTherapies,
  getAllTreatmentCategories,
  getAppointmentPatients,
  getAppointmentsByStatus,
  getAppointmentsPageByStatus,
  getBookingDoshas,
  rescheduleAppointment,
} from '@/lib/api/appointments';
import { getActiveConsultationTypes } from '@/lib/api/consultationTypes';
import type { BookAppointmentResult } from '@/lib/api/booking';
import { ApiError } from '@/lib/api/client';
import {
  getActiveDoctors,
  getAllDoctors,
  resolveLoginDoctorId,
} from '@/lib/api/doctors';
import { getStoredUser, isDoctorLogin } from '@/lib/auth';
import {
  cancelFollowUp,
  createFollowUp,
  getAllFollowUps,
} from '@/lib/api/followUps';
import { loadCalendarEventDetail } from '@/lib/api/loadCalendarEventDetail';
import {
  mapAppointmentRecordToCalendarDetail,
  mapAppointmentToRecord,
  mapFollowUpDtoToRecord,
  normalizeSlotTimeForApi,
  toApiConsultationTypeIds,
} from '@/lib/api/mappers';
import { getAllTherapists, mapTherapistSelectOptions } from '@/lib/api/therapists';
import { assets } from '@/lib/assets';
import { resolvePatientDisplayCode } from '@/lib/displayCodes';
import { mapFollowUpToCalendarAppointment } from '@/lib/calendarUtils';
import { cn, formatPersonName } from '@/lib/utils';
import type {
  CreatePatientValues,
  FollowUpFormValues,
  RescheduleAppointmentFormValues,
} from '@/lib/validation/patient.schema';
import type {
  AppointmentRecord,
  CalendarEventDetail,
  FollowUpRecord,
  VisitType,
} from '@/types';

type AppointmentTab = 'appointments' | 'followUps';
type ViewMode = 'list' | 'calendar';

const APPOINTMENT_PAGE_SIZE = 10;

function toApiBookingStatus(status: string): string {
  switch (status) {
    case 'Scheduled':
      return 'SCHEDULED';
    case 'Completed':
      return 'COMPLETED';
    case 'Cancelled':
      return 'CANCELLED';
    case 'Not Visited':
      return 'NOT_VISITED';
    default:
      return 'ALL';
  }
}

function errorText(value: string | Error | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.message;
}

function toApiVisitType(visitType: string): string | undefined {
  if (visitType === 'Therapy') return 'THERAPY';
  if (visitType === 'Consultation') return 'CONSULTATION';
  return undefined;
}

export function AppointmentsPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AppointmentTab>('appointments');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [patientIdQuery, setPatientIdQuery] = useState('');
  const [debouncedPatientQuery, setDebouncedPatientQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [visitTypeFilter, setVisitTypeFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [createPatientOpen, setCreatePatientOpen] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [followUpRescheduleTarget, setFollowUpRescheduleTarget] =
    useState<FollowUpRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AppointmentRecord | null>(
    null,
  );
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AppointmentRecord | null>(null);
  const [confirmedOpen, setConfirmedOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] =
    useState<CalendarEventDetail | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventDetailLoading, setEventDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [schedulingFollowUp, setSchedulingFollowUp] = useState(false);
  const [reschedulingFollowUp, setReschedulingFollowUp] = useState(false);
  const [localAppointments, setLocalAppointments] = useState<
    AppointmentRecord[]
  >([]);
  const [recordsOverride, setRecordsOverride] = useState<
    AppointmentRecord[] | null
  >(null);
  const [tablePage, setTablePage] = useState(0);
  const [tableRecords, setTableRecords] = useState<AppointmentRecord[]>([]);
  const [tableTotals, setTableTotals] = useState({
    totalElements: 0,
    totalPages: 0,
  });
  const [tableLoading, setTableLoading] = useState(false);
  const [tableError, setTableError] = useState<Error | null>(null);
  const [tableReloadKey, setTableReloadKey] = useState(0);

  const {
    data,
    loading,
    error,
    reload: reloadAll,
  } = useAsyncData(async () => {
    const currentUser = getStoredUser();
    const doctorLogin = isDoctorLogin(currentUser);
    const scopeDoctorId = doctorLogin
      ? await resolveLoginDoctorId(
          currentUser?.userCode,
          currentUser?.email,
          currentUser?.doctorId,
        )
      : undefined;
    const doctorBlocked = doctorLogin && !scopeDoctorId;
    const [doctors, therapists, categories, therapies, doshas, consultationTypes, appointments, patients, followUpDtos] =
      await Promise.all([
        getActiveDoctors().catch(() => getAllDoctors().catch(() => [])),
        getAllTherapists().catch(() => []),
        getAllTreatmentCategories().catch(() => []),
        getAllTherapies().catch(() => []),
        getBookingDoshas().catch(() => []),
        getActiveConsultationTypes().catch(() => []),
        doctorBlocked ? Promise.resolve([]) : getAppointmentsByStatus('ALL', scopeDoctorId).catch(() => []),
        getAppointmentPatients({ statusTab: 'ACTIVE' }).catch(() => []),
        doctorBlocked ? Promise.resolve([]) : getAllFollowUps(scopeDoctorId).catch(() => []),
      ]);

    const doctorsById = new Map(doctors.map((d) => [d.id, d]));
    const records = appointments.map((item) =>
      mapAppointmentToRecord(item, doctorsById),
    );

    const lookupOptions: BookingLookupOptions = {
      doctors: doctors.map((d) => ({
        value: d.id,
        label: formatPersonName(d.name || d.doctorName) || '—',
      })),
      therapists: mapTherapistSelectOptions(therapists),
      categories: categories.map((c) => ({
        value: c.id,
        label: (c.categoryName || c.name || c.categoryCode || '').trim() || c.id,
      })),
      therapies: therapies.map((t) => ({
        value: t.id,
        label: t.name || t.therapyName || '—',
        categoryId: t.categoryId,
      })),
      doshas: doshas.map((d) => ({
        value: d.id,
        label: d.name,
      })),
      consultationTypes: consultationTypes.map((type) => ({
        value: type.id,
        label: type.name,
      })),
      patients: patients.map((p) => {
        const code = resolvePatientDisplayCode(p).replace(/^#/, '');
        return {
          value: p.patientId,
          label: `${code || '—'} — ${p.patientFullName}`,
          patientId: code,
          name: p.patientFullName,
        };
      }),
    };

    const followUpRecords = followUpDtos.map(mapFollowUpDtoToRecord);
    return { records, lookupOptions, doctors, followUpRecords, scopeDoctorId, doctorBlocked };
  }, {
    records: [] as AppointmentRecord[],
    lookupOptions: {
      doctors: [],
      therapists: [],
      categories: [],
      therapies: [],
      doshas: [],
      consultationTypes: [],
      patients: [],
    },
    doctors: [],
    followUpRecords: [] as FollowUpRecord[],
    scopeDoctorId: undefined as string | undefined,
    doctorBlocked: false,
  });

  const reload = () => {
    setRecordsOverride(null);
    setLocalAppointments([]);
    setTableReloadKey((key) => key + 1);
    reloadAll();
  };

  const appointments = useMemo(() => {
    const baseRecords = recordsOverride ?? data.records;
    const ids = new Set(localAppointments.map((a) => a.id));
    return [
      ...localAppointments,
      ...baseRecords.filter((r) => !ids.has(r.id)),
    ];
  }, [data.records, localAppointments, recordsOverride]);

  /** Refresh appointments list once (avoids reloading all masters). */
  const refreshAppointmentsOnce = async () => {
    const appointmentsList = data.doctorBlocked ? [] : await getAppointmentsByStatus('ALL', data.scopeDoctorId);
    const doctorsById = new Map(
      (data.doctors.length ? data.doctors : []).map((d) => [d.id, d]),
    );
    const records = appointmentsList.map((item) =>
      mapAppointmentToRecord(item, doctorsById),
    );
    setRecordsOverride(records);
    setLocalAppointments([]);
    setTableReloadKey((key) => key + 1);
  };

  const followUps = data.followUpRecords;
  const followUpRescheduleDefaults = useMemo(
    () =>
      followUpRescheduleTarget
        ? {
            patientId: followUpRescheduleTarget.patientId ?? '',
            assignedDoctorId:
              followUpRescheduleTarget.assignedDoctorId ?? '',
            visitTypeId: followUpRescheduleTarget.visitTypeId ?? '',
            schedulingOption:
              followUpRescheduleTarget.schedulingOption ?? 'AFTER_7_DAYS',
            scheduleDate: followUpRescheduleTarget.dateCreated,
            scheduleTime: followUpRescheduleTarget.scheduleTime ?? '10:00',
            smsReminderEnabled:
              followUpRescheduleTarget.smsReminderEnabled ?? false,
            sourceBookingId: followUpRescheduleTarget.sourceBookingId,
          }
        : undefined,
    [followUpRescheduleTarget],
  );

  const headerAction = useMemo(
    () =>
      activeTab === 'appointments' ? (
        <Button
          className="h-9 gap-1.5 px-4 py-0 text-sm"
          onClick={() => setCreatePatientOpen(true)}
        >
          <AppIcon src={assets.icons.add} className="h-4 w-4" />
          Book Appointment
        </Button>
      ) : (
        <Button
          className="h-9 gap-1.5 px-4 py-0 text-sm"
          onClick={() => setFollowUpOpen(true)}
        >
          <AppIcon src={assets.icons.add} className="h-4 w-4" />
          Book Follow Ups
        </Button>
      ),
    [activeTab],
  );

  const filteredFollowUps = useMemo(() => {
    return followUps.filter((item) => {
      const matchesId =
        !patientIdQuery ||
        item.uhid.toLowerCase().includes(patientIdQuery.toLowerCase()) ||
        item.patient.toLowerCase().includes(patientIdQuery.toLowerCase());
      const matchesStatus = !statusFilter || item.status === statusFilter;
      const matchesVisit =
        !visitTypeFilter ||
        item.visitType === (visitTypeFilter as VisitType);
      const matchesDate = !dateFilter || item.dateCreated === dateFilter;
      return matchesId && matchesStatus && matchesVisit && matchesDate;
    });
  }, [followUps, patientIdQuery, statusFilter, visitTypeFilter, dateFilter]);

  const followUpsPaging = useClientPagination(filteredFollowUps);

  useEffect(() => {
    if (activeTab !== 'appointments' || viewMode !== 'list') return;
    if (loading) return;

    let cancelled = false;
    setTableLoading(true);
    setTableError(null);
    if (data.doctorBlocked) {
      setTableRecords([]);
      setTableTotals({ totalElements: 0, totalPages: 0 });
      setTableLoading(false);
      return;
    }
    getAppointmentsPageByStatus({
      bookingStatus: toApiBookingStatus(statusFilter),
      search: debouncedPatientQuery,
      visitType: toApiVisitType(visitTypeFilter),
      date: dateFilter || undefined,
      doctorId: data.scopeDoctorId,
      page: tablePage,
      size: APPOINTMENT_PAGE_SIZE,
    })
      .then((result) => {
        if (cancelled) return;
        const doctorsById = new Map(data.doctors.map((d) => [d.id, d]));
        setTableRecords(
          result.content.map((item) => mapAppointmentToRecord(item, doctorsById)),
        );
        setTableTotals({
          totalElements: result.totalElements,
          totalPages: result.totalPages,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setTableError(
          err instanceof Error ? err : new Error('Failed to load appointments.'),
        );
      })
      .finally(() => {
        if (!cancelled) setTableLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    viewMode,
    statusFilter,
    debouncedPatientQuery,
    visitTypeFilter,
    dateFilter,
    tablePage,
    tableReloadKey,
    data.doctors,
    data.scopeDoctorId,
    data.doctorBlocked,
    loading,
  ]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedPatientQuery(patientIdQuery.trim()),
      400,
    );
    return () => window.clearTimeout(timer);
  }, [patientIdQuery]);

  useEffect(() => {
    setTablePage(0);
    followUpsPaging.resetPage();
  }, [
    activeTab,
    debouncedPatientQuery,
    statusFilter,
    visitTypeFilter,
    dateFilter,
    followUpsPaging.resetPage,
  ]);

  const handleCancelRequest = (id: string) => {
    const item = appointments.find((a) => a.id === id);
    if (item) setCancelTarget(item);
  };

  const handleAppointmentRowClick = (record: AppointmentRecord) => {
    if (record.patientId) {
      navigate(`/patients/${record.patientId}`);
    }
  };

  const handleFollowUpRowClick = (record: FollowUpRecord) => {
    if (record.patientId) {
      navigate(`/patients/${record.patientId}`);
    }
  };

  const handleCancelConfirm = async (reason: string) => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelAppointment(cancelTarget.id, reason);
      setLocalAppointments((prev) =>
        prev.filter((item) => item.id !== cancelTarget.id),
      );
      showToast({
        title: 'Appointment has been cancelled',
        message: `${cancelTarget.patient}'s appointment on ${cancelTarget.appointmentDate} was cancelled.`,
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

  const handleRescheduleRequest = (id: string) => {
    const item = appointments.find((a) => a.id === id);
    if (item) setRescheduleTarget(item);
  };

  const handleRescheduleSubmit = async (
    formData: RescheduleAppointmentFormValues,
  ) => {
    if (!rescheduleTarget || rescheduling) return;
    setRescheduling(true);
    try {
      await rescheduleAppointment(rescheduleTarget.id, {
        patientId: formData.patientId,
        registrationDate: formData.registrationDate,
        slotTime: normalizeSlotTimeForApi(formData.slotTime),
        assignedDoctorId: formData.assignedDoctorId,
        consultationTypeIds: toApiConsultationTypeIds(formData.consultationTypeIds),
      });

      const doctorLabel =
        data.lookupOptions.doctors.find(
          (d) =>
            (typeof d === 'string' ? d : d.value) === formData.assignedDoctorId,
        ) ?? rescheduleTarget.doctor;
      const doctorName =
        typeof doctorLabel === 'string' ? doctorLabel : doctorLabel.label;

      setLocalAppointments((prev) =>
        prev.filter((item) => item.id !== rescheduleTarget.id),
      );

      showToast({
        title: 'Appointment rescheduled',
        message: `${rescheduleTarget.patient}'s appointment with ${doctorName} has been rescheduled.`,
      });
      setRescheduleTarget(null);
      await reload();
    } catch (err) {
      showToast({
        title: 'Reschedule failed',
        message:
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not reschedule appointment.',
      });
    } finally {
      setRescheduling(false);
    }
  };

  const handleBookingComplete = async (
    result: BookAppointmentResult,
    formData: CreatePatientValues,
  ) => {
    setSubmitting(true);
    try {
      const doctorName =
        data.doctors.find((d) => d.id === formData.assignedDoctor)?.name ||
        data.doctors.find((d) => d.id === formData.assignedDoctor)?.doctorName ||
        formData.assignedDoctor;

      const matchedPatient = data.lookupOptions.patients?.find(
        (p) => p.value === result.patientId || p.value === formData.patientId,
      );
      const patientCode =
        matchedPatient?.patientId ||
        resolvePatientDisplayCode({
          patientId: formData.patientId,
        }).replace(/^#/, '') ||
        '—';

      const appointmentDate =
        formData.scheduleDate && formData.scheduleTime
          ? `${formData.scheduleDate}, ${formData.scheduleTime}`
          : `${formData.registrationDate}, ${formData.appointmentTime || '10:00'}`;

      const firstType = data.lookupOptions.consultationTypes.find(
        (t) =>
          (typeof t === 'string' ? t : t.value) ===
          formData.consultationTypeIds[0],
      );
      const firstTypeLabel =
        typeof firstType === 'string'
          ? firstType
          : firstType?.label ?? 'Consultation';

      const newAppointment: AppointmentRecord = {
        id: String(
          result.appointment?.id ??
            result.appointment?.bookingId ??
            `ap-${Date.now()}`,
        ),
        uhid: patientCode.startsWith('#') ? patientCode : `#${patientCode}`,
        patient: formatPersonName(formData.fullName) || formData.fullName,
        doctor: formatPersonName(doctorName) || '—',
        visitType: (firstTypeLabel.toUpperCase().includes('THERAPY')
          ? 'Therapy'
          : 'Consultation') as VisitType,
        appointmentDate,
        dateCreated:
          formData.registrationDate ?? new Date().toISOString().slice(0, 10),
        status: 'Scheduled',
      };

      setLocalAppointments((prev) => [newAppointment, ...prev]);
      setCreatePatientOpen(false);
      setConfirmedOpen(true);
      await refreshAppointmentsOnce();
    } catch (err) {
      showToast({
        title: 'Error',
        message:
          err instanceof Error ? err.message : 'Could not refresh appointments.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleScheduleFollowUp = async (formData: FollowUpFormValues) => {
    setSchedulingFollowUp(true);
    try {
      const time = formData.scheduleTime.length === 5
        ? `${formData.scheduleTime}:00`
        : formData.scheduleTime;
      await createFollowUp({
        patientId: formData.patientId,
        assignedDoctorId: formData.assignedDoctorId,
        visitTypeId: formData.visitTypeId,
        appointmentDate: `${formData.scheduleDate}T${time}`,
        schedulingOption: formData.schedulingOption,
        smsReminderEnabled: formData.smsReminderEnabled ?? false,
        sourceBookingId: formData.sourceBookingId,
        status: 'UPCOMING',
      });
      showToast({
        title: 'Follow-up Scheduled',
        message: 'Follow-up has been scheduled successfully.',
      });
      await reload();
    } catch (err) {
      showToast({
        title: 'Scheduling failed',
        message:
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not schedule follow-up.',
      });
    } finally {
      setSchedulingFollowUp(false);
    }
  };

  const handleRescheduleFollowUp = async (formData: FollowUpFormValues) => {
    if (!followUpRescheduleTarget) return;
    setReschedulingFollowUp(true);
    try {
      const time =
        formData.scheduleTime.length === 5
          ? `${formData.scheduleTime}:00`
          : formData.scheduleTime;
      await createFollowUp({
        patientId: formData.patientId,
        assignedDoctorId: formData.assignedDoctorId,
        visitTypeId: formData.visitTypeId,
        appointmentDate: `${formData.scheduleDate}T${time}`,
        schedulingOption: formData.schedulingOption,
        smsReminderEnabled: formData.smsReminderEnabled ?? false,
        sourceBookingId: formData.sourceBookingId,
        status: 'UPCOMING',
      });
      await cancelFollowUp(followUpRescheduleTarget.id);
      showToast({
        title: 'Follow-up Rescheduled',
        message: 'The follow-up date and time have been updated.',
      });
      setFollowUpRescheduleTarget(null);
      await reload();
    } catch (err) {
      showToast({
        title: 'Reschedule failed',
        message:
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Could not reschedule follow-up.',
      });
    } finally {
      setReschedulingFollowUp(false);
    }
  };

  const calendarAppointments = useMemo(() => {
    if (activeTab === 'followUps') {
      return followUps.map(mapFollowUpToCalendarAppointment);
    }
    return appointments;
  }, [activeTab, appointments, followUps]);

  const handleEventClick = async (eventId: string) => {
    if (activeTab === 'followUps') {
      const followUp = followUps.find((item) => item.id === eventId);
      if (followUp) setFollowUpRescheduleTarget(followUp);
      return;
    }

    const record = appointments.find((item) => item.id === eventId);
    if (!record) return;

    setEventModalOpen(true);
    setEventDetailLoading(true);
    setSelectedEvent(mapAppointmentRecordToCalendarDetail(record));

    try {
      const detail = await loadCalendarEventDetail(record);
      setSelectedEvent(detail);
    } catch {
      showToast({
        title: 'Could not load appointment details',
        message: 'Showing basic appointment information instead.',
      });
    } finally {
      setEventDetailLoading(false);
    }
  };

  const tabsNode = (
    <UnderlineTabs
      tabs={[
        { id: 'appointments' as const, label: 'All Appointments' },
        { id: 'followUps' as const, label: 'All Follow Ups' },
      ]}
      activeTab={activeTab}
      onChange={(tab) => {
        setActiveTab(tab);
        setStatusFilter('');
      }}
      variant="pill"
      className="border-none"
    />
  );

  const viewToggleNode = (
    <div
      className="flex items-center rounded-[16px] bg-white p-0.5 shadow-[0px_0px_3px_1px_#BE880B26]"
      role="group"
      aria-label="View mode"
    >
      {(['list', 'calendar'] as const).map((mode) => {
        const selected = viewMode === mode;
        const icon =
          mode === 'list' ? assets.icons.listView : assets.icons.calendarView;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => setViewMode(mode)}
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-[16px] transition-colors',
              selected && 'bg-[#BE880B] shadow-[0px_0px_3px_1px_#BE880B26]',
            )}
            aria-label={mode === 'list' ? 'List view' : 'Calendar view'}
            aria-pressed={selected}
          >
            <img
              src={icon}
              alt=""
              aria-hidden
              className={cn(
                'h-4 w-4 object-contain',
                selected && 'brightness-0 invert',
              )}
            />
          </button>
        );
      })}
    </div>
  );

  return (
    <PageShell>
      <ListPanel
        tabs={tabsNode}
        toolbar={viewToggleNode}
        actions={headerAction}
        filters={
          viewMode === 'list' ? (
            <>
              <FilterControl>
                <SearchField
                  placeholder="Patient Code"
                  value={patientIdQuery}
                  onChange={(e) => setPatientIdQuery(e.target.value)}
                />
              </FilterControl>
              <FilterControl>
                <Select
                  placeholder="Status"
                  options={
                    activeTab === 'appointments'
                      ? [...APPOINTMENT_FILTER_OPTIONS.status]
                      : [...APPOINTMENT_FILTER_OPTIONS.followUpStatus]
                  }
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                />
              </FilterControl>
              <FilterControl>
                <Select
                  placeholder="Visit type"
                  options={[...APPOINTMENT_FILTER_OPTIONS.visitType]}
                  value={visitTypeFilter}
                  onChange={(e) => setVisitTypeFilter(e.target.value)}
                />
              </FilterControl>
              <FilterControl>
                <Input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                />
              </FilterControl>
            </>
          ) : undefined
        }
      >
        {viewMode === 'list' ? (
          activeTab === 'appointments' ? (
            <AsyncStatus
              loading={loading || tableLoading}
              error={errorText(error ?? tableError)}
              onRetry={reload}
              empty={!loading && !tableLoading && !error && !tableError && tableRecords.length === 0}
              emptyMessage="No appointments found."
            >
              <AppointmentsTable
                embedded
                items={tableRecords}
                onCancel={handleCancelRequest}
                onReschedule={handleRescheduleRequest}
                onRowClick={handleAppointmentRowClick}
              />
              <Pagination
                page={tablePage}
                totalPages={tableTotals.totalPages}
                totalElements={tableTotals.totalElements}
                pageSize={APPOINTMENT_PAGE_SIZE}
                onPageChange={setTablePage}
                disabled={loading || tableLoading}
              />
            </AsyncStatus>
          ) : (
            <AsyncStatus
              loading={loading}
              error={error}
              onRetry={reload}
              empty={!loading && !error && filteredFollowUps.length === 0}
              emptyMessage="No follow-ups found."
            >
              <FollowUpsTable
                embedded
                items={followUpsPaging.pageItems}
                onReschedule={setFollowUpRescheduleTarget}
                onRowClick={handleFollowUpRowClick}
              />
              <Pagination
                page={followUpsPaging.page}
                totalPages={followUpsPaging.totalPages}
                totalElements={followUpsPaging.totalElements}
                pageSize={followUpsPaging.pageSize}
                onPageChange={followUpsPaging.setPage}
                disabled={loading}
              />
            </AsyncStatus>
          )
        ) : (
          <AsyncStatus loading={loading} error={error} onRetry={reload}>
            <AppointmentsCalendar
              embedded
              appointments={calendarAppointments}
              onEventClick={handleEventClick}
            />
          </AsyncStatus>
        )}
      </ListPanel>

      <CreatePatientModal
        open={createPatientOpen}
        onClose={() => setCreatePatientOpen(false)}
        onComplete={handleBookingComplete}
        lookupOptions={data.lookupOptions}
        submitting={submitting}
      />

      <ScheduleFollowUpModal
        open={followUpOpen}
        onClose={() => setFollowUpOpen(false)}
        onSubmit={handleScheduleFollowUp}
        lookupOptions={{
          patients: data.lookupOptions.patients ?? [],
          doctors: data.lookupOptions.doctors,
          visitTypes: data.lookupOptions.consultationTypes.map((type) =>
            typeof type === 'string'
              ? { value: type, label: type }
              : type,
          ),
        }}
        submitting={schedulingFollowUp}
      />

      <ScheduleFollowUpModal
        open={Boolean(followUpRescheduleTarget)}
        onClose={() => setFollowUpRescheduleTarget(null)}
        onSubmit={handleRescheduleFollowUp}
        lookupOptions={{
          patients: data.lookupOptions.patients ?? [],
          doctors: data.lookupOptions.doctors,
          visitTypes: data.lookupOptions.consultationTypes.map((type) =>
            typeof type === 'string'
              ? { value: type, label: type }
              : { value: type.value, label: type.label },
          ),
        }}
        initialValues={followUpRescheduleDefaults}
        mode="reschedule"
        submitting={reschedulingFollowUp}
      />

      <CancelAppointmentModal
        open={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        onConfirm={handleCancelConfirm}
        loading={cancelling}
      />

      <RescheduleAppointmentModal
        open={Boolean(rescheduleTarget)}
        onClose={() => !rescheduling && setRescheduleTarget(null)}
        onSubmit={handleRescheduleSubmit}
        appointment={rescheduleTarget}
        doctorOptions={data.lookupOptions.doctors}
        consultationTypeOptions={data.lookupOptions.consultationTypes}
        submitting={rescheduling}
      />

      <AppointmentConfirmedModal
        open={confirmedOpen}
        onClose={() => setConfirmedOpen(false)}
      />

      <CalendarEventModal
        open={eventModalOpen}
        event={selectedEvent}
        loading={eventDetailLoading}
        onClose={() => {
          setEventModalOpen(false);
          setSelectedEvent(null);
        }}
      />
    </PageShell>
  );
}
