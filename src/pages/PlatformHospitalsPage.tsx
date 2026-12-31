import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useToast } from '@/app/ToastContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { FileUpload } from '@/components/ui/FileUpload';
import { Input } from '@/components/ui/Input';
import { LoadingState } from '@/components/ui/LoadingState';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { ApiError } from '@/lib/api/client';
import { applyApiFieldErrors } from '@/lib/applyApiFieldErrors';
import { resolveErrorMessage } from '@/lib/uiMessages';
import {
  createHospital,
  deleteHospital,
  getHospitalMail,
  getHospitals,
  retryHospitalProvision,
  updateHospital,
  updateHospitalMail,
  updateHospitalStatus,
  type HospitalMailPayload,
  type PlatformHospitalDto,
} from '@/lib/api/roles';
import { useClientPagination } from '@/hooks/useClientPagination';
import { useIndianLocations } from '@/hooks/useIndianLocations';
import {
  fileToDataUrl,
  onboardHospitalSchema,
  PLATFORM_CLINIC_TYPES,
  type OnboardHospitalFormValues,
} from '@/lib/validation/onboardHospital.schema';

const emptyForm: OnboardHospitalFormValues = {
  clinicName: '',
  clinicType: 'CLINIC',
  state: '',
  city: '',
  pinCode: '',
  addressLine1: '',
  addressLine2: '',
  registrationNumber: '',
  logoUrl: '',
  fullName: '',
  userCode: '',
  mobileNumber: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function PlatformHospitalsPage() {
  const { showToast } = useToast();
  const [hospitals, setHospitals] = useState<PlatformHospitalDto[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [lastOnboard, setLastOnboard] = useState<{
    tenantCode?: string;
    schemaName?: string;
    adminEmail?: string;
  } | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editHospital, setEditHospital] = useState<PlatformHospitalDto | null>(
    null,
  );
  const [editForm, setEditForm] = useState({
    clinicName: '',
    state: '',
    city: '',
    addressLine1: '',
  });
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | undefined>();
  const [logoFileError, setLogoFileError] = useState<string | null>(null);
  const [photoFile, setPhotoFile] = useState<File | undefined>();
  const [photoFileError, setPhotoFileError] = useState<string | null>(null);
  const [configHospital, setConfigHospital] =
    useState<PlatformHospitalDto | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [configSaving, setConfigSaving] = useState(false);
  const [mailForm, setMailForm] = useState<HospitalMailPayload>({
    host: '',
    port: 587,
    username: '',
    password: '',
    email: '',
    fromName: '',
  });

  const {
    register,
    handleSubmit,
    watch,
    setError,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OnboardHospitalFormValues>({
    resolver: zodResolver(onboardHospitalSchema),
    defaultValues: emptyForm,
  });

  const selectedState = watch('state');
  const selectedCity = watch('city');
  const { states, cities: cityOptions, citiesLoading } = useIndianLocations(
    selectedState,
    selectedCity,
  );
  const {
    states: editStates,
    cities: editCities,
    citiesLoading: editCitiesLoading,
  } = useIndianLocations(editForm.state, editForm.city);

  const loadHospitals = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const list = await getHospitals(0, 100);
      const toTime = (h: { createdAt?: string | null }) =>
        h.createdAt ? new Date(h.createdAt).getTime() : 0;
      setHospitals([...list].sort((a, b) => toTime(b) - toTime(a)));
    } catch (err) {
      setListError(
        err instanceof ApiError
          ? err.message
          : 'Could not load clinics.',
      );
      setHospitals([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadHospitals();
  }, [loadHospitals]);

  useEffect(() => {
    setValue('city', '');
  }, [selectedState, setValue]);

  const closeAddModal = () => {
    setShowAddModal(false);
    setSubmitError(null);
    reset(emptyForm);
    setLogoFile(undefined);
    setLogoFileError(null);
    setPhotoFile(undefined);
    setPhotoFileError(null);
  };

  const onSubmit = async (values: OnboardHospitalFormValues) => {
    setSubmitError(null);
    if (!logoFile && !values.logoUrl?.trim()) {
      setLogoFileError('Clinic logo is required');
      return;
    }
    try {
      let logoUrl = values.logoUrl?.trim() || undefined;
      if (logoFile) {
        logoUrl = await fileToDataUrl(logoFile);
      }
      const photoUrl = photoFile ? await fileToDataUrl(photoFile) : undefined;

      const result = await createHospital({
        clinicName: values.clinicName.trim(),
        clinicType: values.clinicType,
        state: values.state,
        city: values.city,
        pinCode: values.pinCode.trim(),
        addressLine1: values.addressLine1.trim(),
        addressLine2: values.addressLine2?.trim() || undefined,
        registrationNumberGst: values.registrationNumber.trim(),
        logoUrl,
        photoUrl,
        fullName: values.fullName.trim(),
        userCode: values.userCode.trim(),
        mobileNumber: values.mobileNumber.trim(),
        email: values.email.trim(),
        password: values.password,
        confirmPassword: values.confirmPassword,
      });

      const tenantCode =
        result.hospital?.tenantCode ?? result.tenantCode ?? undefined;
      const schemaName =
        result.hospital?.schemaName ?? result.schemaName ?? undefined;

      setLastOnboard({
        tenantCode,
        schemaName,
        adminEmail: result.admin?.email ?? values.email.trim(),
      });
      closeAddModal();
      await loadHospitals();
      showToast({
        title: 'Clinic onboarded',
        message: tenantCode
          ? `Tenant code ${tenantCode} is ready. Share it with the clinic admin to log in.`
          : 'Clinic and admin were created successfully.',
      });
    } catch (err) {
      applyApiFieldErrors(setError, err);
      const message = resolveErrorMessage(
        err,
        'Could not create clinic. Please try again.',
      );
      setSubmitError(message);
      showToast({ title: 'Onboard failed', message, variant: 'error' });
    }
  };

  const handleStatus = async (hospitalId: string, status: string) => {
    try {
      await updateHospitalStatus(hospitalId, status);
      await loadHospitals();
      showToast({
        title: 'Status updated',
        message: `Clinic marked as ${status}.`,
      });
    } catch (err) {
      showToast({
        title: 'Update failed',
        message:
          err instanceof ApiError ? err.message : 'Could not update status.',
      });
    }
  };

  const openEditHospital = (hospital: PlatformHospitalDto) => {
    setEditHospital(hospital);
    setEditForm({
      clinicName: hospital.clinicName ?? hospital.name ?? '',
      state: hospital.state ?? '',
      city: hospital.city ?? '',
      addressLine1: hospital.address ?? '',
    });
    setEditError(null);
  };

  const saveEditHospital = async () => {
    if (!editHospital) return;
    if (!editForm.clinicName.trim()) {
      setEditError('Clinic name is required.');
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      await updateHospital(editHospital.id, {
        clinicName: editForm.clinicName.trim(),
        state: editForm.state.trim(),
        city: editForm.city.trim(),
        addressLine1: editForm.addressLine1.trim(),
      });
      setEditHospital(null);
      await loadHospitals();
      showToast({ title: 'Tenant updated', message: 'Changes saved.' });
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : 'Could not update tenant.',
      );
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (hospital: PlatformHospitalDto) => {
    const name = hospital.clinicName ?? hospital.name ?? hospital.tenantCode;
    if (
      !window.confirm(
        `Delete ${name}? The clinic and all its users will be set to INACTIVE. Data is kept.`,
      )
    ) {
      return;
    }
    try {
      await deleteHospital(hospital.id);
      await loadHospitals();
      showToast({
        title: 'Tenant deleted',
        message: `${name} and its users are now INACTIVE.`,
      });
    } catch (err) {
      showToast({
        title: 'Delete failed',
        message:
          err instanceof ApiError ? err.message : 'Could not delete tenant.',
      });
    }
  };

  const handleRetry = async (hospitalId: string) => {
    try {
      await retryHospitalProvision(hospitalId);
      await loadHospitals();
      showToast({
        title: 'Provision retry started',
        message: 'Schema provisioning was retried.',
      });
    } catch (err) {
      showToast({
        title: 'Retry failed',
        message:
          err instanceof ApiError
            ? err.message
            : 'Could not retry provisioning.',
      });
    }
  };

  const openHospitalConfig = async (hospital: PlatformHospitalDto) => {
    setConfigHospital(hospital);
    setConfigLoading(true);
    try {
      const mail = await getHospitalMail(hospital.id).catch(() => null);
      if (mail) {
        setMailForm({
          host: String(mail.host ?? ''),
          port: Number(mail.port ?? 587),
          username: String(mail.username ?? ''),
          password: '',
          email: String(mail.email ?? mail.fromEmail ?? ''),
          fromName: String(mail.fromName ?? ''),
        });
      } else {
        setMailForm({
          host: '',
          port: 587,
          username: '',
          password: '',
          email: '',
          fromName: '',
        });
      }
    } finally {
      setConfigLoading(false);
    }
  };

  const saveHospitalConfig = async () => {
    if (!configHospital) return;

    const host = String(mailForm.host ?? '').trim();
    const email = String(mailForm.email ?? mailForm.fromEmail ?? '').trim();
    if (!host) {
      showToast({
        title: 'SMTP host required',
        message: 'Enter the SMTP host (e.g. smtp.gmail.com).',
      });
      return;
    }
    if (!email) {
      showToast({
        title: 'Sending email required',
        message: 'Enter the clinic sending email address.',
      });
      return;
    }

    setConfigSaving(true);
    try {
      await updateHospitalMail(configHospital.id, {
        host,
        port: Number(mailForm.port) || 587,
        username: String(mailForm.username ?? '').trim() || email,
        password: String(mailForm.password ?? ''),
        email,
        fromName: String(mailForm.fromName ?? '').trim() || undefined,
      });
      showToast({
        title: 'Mailbox saved',
        message: 'Clinic SMTP settings were updated.',
      });
      setConfigHospital(null);
    } catch (err) {
      showToast({
        title: 'Save failed',
        message:
          err instanceof ApiError
            ? err.message
            : 'Could not save clinic configuration.',
      });
    } finally {
      setConfigSaving(false);
    }
  };

  const {
    page,
    setPage,
    pageSize,
    totalPages,
    totalElements,
    pageItems,
  } = useClientPagination(hospitals);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl font-bold text-brown sm:text-[28px]">
            Clinics
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Onboard a clinic and its admin, then share the tenant code for
            clinic login.
          </p>
        </div>
        <Button type="button" onClick={() => setShowAddModal(true)}>
          Add tenant
        </Button>
      </div>

      {lastOnboard ? (
        <Card className="bg-success/5 p-4 sm:p-5">
          <p className="text-sm font-semibold text-brown">
            Latest onboard success
          </p>
          <dl className="mt-2 grid gap-1 text-sm text-brown sm:grid-cols-3">
            <div>
              <dt className="text-text-muted">Tenant code</dt>
              <dd className="font-medium">{lastOnboard.tenantCode ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Schema</dt>
              <dd className="font-medium">{lastOnboard.schemaName ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-text-muted">Admin email</dt>
              <dd className="font-medium">{lastOnboard.adminEmail ?? '—'}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-text-muted">
            Clinic login: tenant code + admin email + password (omit for Super
            Admin).
          </p>
        </Card>
      ) : null}

      <Modal
        open={editHospital !== null}
        onClose={() => setEditHospital(null)}
        title="Edit tenant"
        subtitle={editHospital?.tenantCode ? `Tenant code ${editHospital.tenantCode}` : undefined}
        size="lg"
      >
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void saveEditHospital();
          }}
        >
          <Input
            label="Clinic name"
            value={editForm.clinicName}
            onChange={(e) =>
              setEditForm((f) => ({ ...f, clinicName: e.target.value }))
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              searchable
              searchPlaceholder="Search state"
              label="State"
              placeholder="Select state"
              options={editStates}
              value={editForm.state}
              onChange={(e) =>
                setEditForm((f) => ({
                  ...f,
                  state: e.target.value,
                  city: '',
                }))
              }
            />
            <Select
              searchable
              searchPlaceholder="Search city"
              label="City"
              placeholder={editCitiesLoading ? 'Loading cities...' : 'Select city'}
              options={editCities}
              value={editForm.city}
              disabled={!editForm.state || editCitiesLoading}
              onChange={(e) =>
                setEditForm((f) => ({ ...f, city: e.target.value }))
              }
            />
          </div>
          <Input
            label="Address"
            value={editForm.addressLine1}
            onChange={(e) =>
              setEditForm((f) => ({ ...f, addressLine1: e.target.value }))
            }
          />
          {editError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {editError}
            </div>
          ) : null}
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditHospital(null)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={editSaving}>
              {editSaving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={showAddModal}
        onClose={closeAddModal}
        title="Add tenant"
        subtitle="Onboard a clinic and its admin, then share the tenant code for clinic login."
        size="2xl"
      >
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-8"
            noValidate
          >
            <section>
              <h3 className="mb-4 text-sm font-semibold text-brown">
                Clinic information
              </h3>
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_200px] lg:items-start">
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Clinic Name"
                      placeholder="Ganesha Ayurveda"
                      error={errors.clinicName?.message}
                      {...register('clinicName')}
                    />
                    <Select
                      label="Clinic Type"
                      options={[...PLATFORM_CLINIC_TYPES]}
                      error={errors.clinicType?.message}
                      {...register('clinicType')}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Select
                      searchable
                      searchPlaceholder="Search state"
                      label="State"
                      placeholder="Select state"
                      options={states}
                      error={errors.state?.message}
                      {...register('state')}
                    />
                    <Select
                      searchable
                      searchPlaceholder="Search city"
                      label="City"
                      placeholder={citiesLoading ? 'Loading cities...' : 'Select city'}
                      options={cityOptions}
                      error={errors.city?.message}
                      disabled={!selectedState || citiesLoading}
                      {...register('city')}
                    />
                    <Input
                      label="PIN code"
                      placeholder="110001"
                      error={errors.pinCode?.message}
                      {...register('pinCode')}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Address Line 1"
                      placeholder="12 Main Road"
                      error={errors.addressLine1?.message}
                      {...register('addressLine1')}
                    />
                    <Input
                      label="Address Line 2"
                      placeholder="Optional"
                      {...register('addressLine2')}
                    />
                  </div>
                  <Input
                    label="Registration Number / GST"
                    placeholder="Registration Number/ GST"
                    error={errors.registrationNumber?.message}
                    {...register('registrationNumber')}
                  />
                  <Input
                    label="Logo URL"
                    placeholder="https://cdn.example.com/logo.png"
                    error={errors.logoUrl?.message}
                    {...register('logoUrl')}
                  />
                </div>

                <FileUpload
                  label="Clinic Logo"
                  editOnly
                  actionLabel="Upload clinic logo"
                  value={logoFile}
                  error={logoFileError ?? undefined}
                  onChange={(file) => {
                    setLogoFileError(null);
                    if (file && !['image/png', 'image/jpeg'].includes(file.type)) {
                      setLogoFileError('Logo must be PNG or JPG');
                      setLogoFile(undefined);
                      return;
                    }
                    if (file && file.size > 5 * 1024 * 1024) {
                      setLogoFileError('File must be under 5MB');
                      setLogoFile(undefined);
                      return;
                    }
                    setLogoFile(file);
                    if (file) {
                      setValue('logoUrl', '', { shouldValidate: true });
                    }
                  }}
                />
              </div>
            </section>

            <section>
              <h3 className="mb-4 text-sm font-semibold text-brown">
                Clinic admin
              </h3>
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_200px] lg:items-start">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  placeholder="Clinic Admin"
                  error={errors.fullName?.message}
                  {...register('fullName')}
                />
                <Input
                  label="User Code"
                  placeholder="TES-DL-ADMIN"
                  error={errors.userCode?.message}
                  {...register('userCode')}
                />
                <Input
                  label="Mobile Number"
                  placeholder="9876543210"
                  error={errors.mobileNumber?.message}
                  {...register('mobileNumber')}
                />
                <Input
                  label="Email"
                  type="email"
                  placeholder="admin@gmail.com"
                  error={errors.email?.message}
                  {...register('email')}
                />
                <Input
                  label="Password"
                  type="password"
                  error={errors.password?.message}
                  {...register('password')}
                />
                <Input
                  label="Confirm Password"
                  type="password"
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword')}
                />
              </div>
              <FileUpload
                label="Admin Photo"
                editOnly
                actionLabel="Upload admin photo"
                value={photoFile}
                error={photoFileError ?? undefined}
                onChange={(file) => {
                  setPhotoFileError(null);
                  if (file && !['image/png', 'image/jpeg'].includes(file.type)) {
                    setPhotoFileError('Photo must be PNG or JPG');
                    setPhotoFile(undefined);
                    return;
                  }
                  if (file && file.size > 5 * 1024 * 1024) {
                    setPhotoFileError('File must be under 5MB');
                    setPhotoFile(undefined);
                    return;
                  }
                  setPhotoFile(file);
                }}
              />
              </div>
            </section>


            {submitError ? (
              <div
                role="alert"
                className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger"
              >
                <p className="font-semibold">Clinic could not be created</p>
                <p className="mt-1">{submitError}</p>
              </div>
            ) : null}

            <div className="flex justify-end border-t border-[#f0ebe3] pt-5">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating…' : 'Create clinic'}
              </Button>
            </div>
          </form>
      </Modal>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="text-lg font-bold text-brown">All clinics</h2>
        </div>
        {loadingList ? (
          <LoadingState />
        ) : listError ? (
          <div className="px-5 py-8">
            <p className="text-sm text-danger">{listError}</p>
            <Button
              type="button"
              className="mt-3"
              onClick={() => void loadHospitals()}
            >
              Retry
            </Button>
          </div>
        ) : hospitals.length === 0 ? (
          <p className="px-5 py-8 text-sm text-text-muted">
            No clinics yet. Click Add tenant to onboard the first one.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/80 text-xs text-text-muted">
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Tenant code</th>
                  <th className="px-5 py-3 font-medium">Schema</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((hospital) => {
                  const name =
                    hospital.name ?? hospital.clinicName ?? 'Clinic';
                  const status = (hospital.status ?? '—').toUpperCase();
                  return (
                    <tr
                      key={hospital.id}
                      className="border-b border-gray-50 hover:bg-gray-50/50"
                    >
                      <td className="px-5 py-4 font-medium text-brown">
                        {name}
                      </td>
                      <td className="px-5 py-4 text-brown">
                        {hospital.tenantCode ?? '—'}
                      </td>
                      <td className="px-5 py-4 text-brown">
                        {hospital.schemaName ?? '—'}
                      </td>
                      <td className="px-5 py-4 text-brown">{status}</td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="px-2.5 py-1 text-xs"
                            onClick={() => openEditHospital(hospital)}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="px-2.5 py-1 text-xs"
                            onClick={() => void openHospitalConfig(hospital)}
                          >
                            Mail
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                            onClick={() => void handleDelete(hospital)}
                          >
                            Delete
                          </Button>
                          {status === 'FAILED' ? (
                            <Button
                              type="button"
                              className="px-2.5 py-1 text-xs"
                              onClick={() => void handleRetry(hospital.id)}
                            >
                              Retry provision
                            </Button>
                          ) : null}
                          {status === 'ACTIVE' ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="px-2.5 py-1 text-xs"
                              onClick={() =>
                                void handleStatus(hospital.id, 'INACTIVE')
                              }
                            >
                              Deactivate
                            </Button>
                          ) : status === 'INACTIVE' ||
                            status === 'SUSPENDED' ? (
                            <Button
                              type="button"
                              className="px-2.5 py-1 text-xs"
                              onClick={() =>
                                void handleStatus(hospital.id, 'ACTIVE')
                              }
                            >
                              Activate
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalElements={totalElements}
              pageSize={pageSize}
              onPageChange={setPage}
              disabled={loadingList}
            />
          </div>
        )}
      </Card>

      {configHospital ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close configuration"
            onClick={() => setConfigHospital(null)}
          />
          <Card className="relative z-10 w-full max-w-lg space-y-4 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-brown">SMTP mailbox</h2>
                <p className="mt-1 text-sm text-text-muted">
                  {configHospital.clinicName ??
                    configHospital.name ??
                    'Clinic'}{' '}
                  ({configHospital.tenantCode ?? '—'})
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="px-2.5 py-1 text-xs"
                onClick={() => setConfigHospital(null)}
              >
                Close
              </Button>
            </div>

            {configLoading ? (
              <LoadingState />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="SMTP host"
                  placeholder="smtp.gmail.com"
                  value={String(mailForm.host ?? '')}
                  onChange={(e) =>
                    setMailForm((prev) => ({ ...prev, host: e.target.value }))
                  }
                />
                <Input
                  label="Port"
                  type="number"
                  value={String(mailForm.port ?? 587)}
                  onChange={(e) =>
                    setMailForm((prev) => ({
                      ...prev,
                      port: Number(e.target.value) || 587,
                    }))
                  }
                />
                <Input
                  label="Username"
                  value={String(mailForm.username ?? '')}
                  onChange={(e) =>
                    setMailForm((prev) => ({
                      ...prev,
                      username: e.target.value,
                    }))
                  }
                />
                <Input
                  label="Password"
                  type="password"
                  value={String(mailForm.password ?? '')}
                  onChange={(e) =>
                    setMailForm((prev) => ({
                      ...prev,
                      password: e.target.value,
                    }))
                  }
                />
                <Input
                  label="Sending email"
                  type="email"
                  placeholder="clinic@example.com"
                  value={String(mailForm.email ?? '')}
                  onChange={(e) =>
                    setMailForm((prev) => ({
                      ...prev,
                      email: e.target.value,
                    }))
                  }
                />
                <Input
                  label="From name"
                  value={String(mailForm.fromName ?? '')}
                  onChange={(e) =>
                    setMailForm((prev) => ({
                      ...prev,
                      fromName: e.target.value,
                    }))
                  }
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfigHospital(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={configSaving || configLoading}
                onClick={() => void saveHospitalConfig()}
              >
                {configSaving ? 'Saving…' : 'Save'}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
