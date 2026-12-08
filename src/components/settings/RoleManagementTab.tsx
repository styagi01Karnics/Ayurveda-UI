import { useEffect, useRef, useState } from 'react';
import { Pencil, Users, Trash2 } from 'lucide-react';
import { useToast } from '@/app/ToastContext';
import { AddRoleModal } from '@/components/settings/AddRoleModal';
import { DeleteClinicItemModal } from '@/components/settings/DeleteClinicItemModal';
import {
  createRole,
  deleteRole,
  getRoles,
  getUiPages,
  updateRole,
  type TenantRoleResponse,
} from '@/lib/api/roles';
import { ApiError } from '@/lib/api/client';
import {
  ALL_PAGE_CODES,
  type PageCode,
} from '@/lib/pagePermissions';
import type { RoleFormValues } from '@/lib/validation/settings.schema';
import { cn } from '@/lib/utils';
import type { SettingsRoleRecord } from '@/types';

interface RoleManagementTabProps {
  addRoleOpen: boolean;
  onAddRoleOpen: () => void;
  onAddRoleClose: () => void;
}

function accessLevelFor(pageCodes: string[]): string {
  if (pageCodes.length >= ALL_PAGE_CODES.length) return 'Full Access';
  if (pageCodes.length >= 5) return 'Limited Access';
  return 'Clinical Access';
}

function mapApiRole(role: TenantRoleResponse): SettingsRoleRecord {
  return {
    id: role.id,
    name: role.roleName,
    status: role.active === false ? 'Inactive' : 'Active',
    accessLevel: accessLevelFor(role.pageCodes ?? []),
    description: role.description ?? '',
    permissions: role.pageCodes ?? [],
    userCount: role.userCount ?? 0,
  };
}

export function RoleManagementTab({
  addRoleOpen,
  onAddRoleOpen,
  onAddRoleClose,
}: RoleManagementTabProps) {
  const { showToast } = useToast();
  const [roles, setRoles] = useState<SettingsRoleRecord[]>([]);
  const [permissionModules, setPermissionModules] =
    useState<readonly PageCode[]>(ALL_PAGE_CODES);
  const [editTarget, setEditTarget] = useState<SettingsRoleRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SettingsRoleRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const editTriggeredRef = useRef(false);

  const isProtectedRole = (name: string) => {
    const lower = name.toLowerCase();
    return lower === 'admin' || lower === 'doctor';
  };

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [apiRoles, uiPages] = await Promise.all([
          getRoles(),
          getUiPages(),
        ]);
        if (cancelled) return;
        setRoles(apiRoles.map(mapApiRole));
        const codes = uiPages
          .map((page) => page.pageCode)
          .filter((code): code is PageCode =>
            ALL_PAGE_CODES.includes(code as PageCode),
          );
        setPermissionModules(codes.length > 0 ? codes : ALL_PAGE_CODES);
      } catch {
        if (cancelled) return;
        setRoles([]);
        setPermissionModules(ALL_PAGE_CODES);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (addRoleOpen && !editTriggeredRef.current) {
      setEditTarget(null);
    }
    editTriggeredRef.current = false;
  }, [addRoleOpen]);

  const handleDeleteClick = (role: SettingsRoleRecord) => {
    if ((role.userCount ?? 0) > 0) {
      showToast({
        title: 'Cannot delete role',
        message: 'Before deleting the role, user count should be zero.',
        variant: 'error',
      });
      return;
    }
    setDeleteTarget(role);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRole(deleteTarget.id);
      setRoles((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      showToast({
        title: 'Role deleted',
        message: `${deleteTarget.name} has been deleted.`,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        showToast({
          title: 'Error',
          message: err.message,
          variant: 'error',
        });
      } else {
        showToast({
          title: 'Error',
          message: 'Something went wrong while deleting the role.',
          variant: 'error',
        });
      }
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleCloseModal = () => {
    setEditTarget(null);
    onAddRoleClose();
  };
const handleSubmit = async (values: RoleFormValues) => {
  setSubmitting(true);
  const active = values.status === 'Active';
  const payload = {
    roleName: values.name,
    description: values.description?.trim() || undefined,
    pageCodes: values.permissions,
    active,
  };

  try {
    if (editTarget) {
      const updated = await updateRole(editTarget.id, payload);
      setRoles((prev) =>
        prev.map((role) =>
          role.id === editTarget.id ? mapApiRole(updated) : role,
        ),
      );
      showToast({
        title: 'Role Updated',
        message: `${values.name} has been updated successfully.`,
      });
    } else {
      const created = await createRole(payload);
      setRoles((prev) => [...prev, mapApiRole(created)]);
      showToast({
        title: 'Role Added',
        message: `${values.name} has been created successfully.`,
      });
    }

    // Only closes when the API call succeeds
    handleCloseModal();
  } catch (error: unknown) {
    const err = error as {
      response?: { data?: { message?: string; error?: string } };
      message?: string;
    };

    const errorMessage =
      err?.response?.data?.message ||
      err?.response?.data?.error ||
      err?.message ||
      'Something went wrong while saving the role.';
    showToast({
      title: 'Error',
      message: errorMessage,
      variant: 'error', });
    throw error;
  } finally {
    setSubmitting(false);
  }
};
  return (
    <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {roles.map((role) => (
        <article
          key={role.id}
          className="relative flex min-h-[260px] flex-col rounded-2xl bg-[#faf6ee] p-5"
        >
          <button
            type="button"
            onClick={() => {
              editTriggeredRef.current = true;
              setEditTarget(role);
              onAddRoleOpen();
            }}
            className="absolute right-4 top-4 rounded-full border border-[#eadfc8] bg-[#faf6ee] p-2 text-gold hover:bg-gold/10"
            aria-label={`Edit ${role.name}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          {!isProtectedRole(role.name) && (
            <button
              type="button"
              onClick={() => handleDeleteClick(role)}
              className="absolute right-14 top-4 rounded-full border border-[#eadfc8] bg-[#faf6ee] p-2 text-danger hover:bg-danger/10"
              aria-label={`Delete ${role.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}

          <div className="pr-10">
            <h3 className="text-lg font-semibold text-gold">{role.name}</h3>
            <span
              className={cn(
                'mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium',
                role.status === 'Active'
                  ? 'bg-success/15 text-success'
                  : 'bg-gray-100 text-text-muted',
              )}
            >
              {role.status}
            </span>
          </div>

          <div className="mt-4 flex-1 border-t border-dashed border-[#eadfc8] pt-4">
            <p className="text-xs text-text-muted">{role.accessLevel}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {role.permissions.map((permission) => (
                <span
                  key={permission}
                  className="rounded-full bg-[#f3ead6] px-2.5 py-1 text-xs text-brown"
                >
                  {permission}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-auto flex items-center gap-1.5 pt-5 text-xs text-text-muted">
            <Users className="h-4 w-4" />
            <span>
              {role.userCount} {role.userCount === 1 ? 'user' : 'users'}
            </span>
          </div>
        </article>
      ))}

      <AddRoleModal
        open={addRoleOpen || Boolean(editTarget)}
        onClose={handleCloseModal}
        onSubmit={handleSubmit}
        role={editTarget}
        permissionModules={permissionModules}
        submitting={submitting}
      />

      <DeleteClinicItemModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        itemType="Role"
      />
    </div>
  );
}
