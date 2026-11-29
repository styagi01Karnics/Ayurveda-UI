import { Settings2 } from 'lucide-react';
import { SettingsActionButton } from '@/components/settings/ClinicSettingsTab';
import { formatAuthRole } from '@/lib/auth';
import { cn } from '@/lib/utils';
import type { SettingsUserRecord } from '@/types';

interface UsersTableProps {
  records: SettingsUserRecord[];
  onRoleChange: (userId: string, newRole: string) => void;
  onEdit: (user: SettingsUserRecord) => void;
  onDelete: (user: SettingsUserRecord) => void;
}

function formatDisplayPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91-${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91-${digits.slice(2)}`;
  }
  return phone || '—';
}

export function UsersTable({ records, onRoleChange, onEdit, onDelete }: UsersTableProps) {
  return (
    <div className="custom-scrollbar max-h-[calc(100vh-22rem)] w-full min-w-0 overflow-auto">
      <table className="w-full min-w-[900px] border-collapse text-left text-sm">
        <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_#EFF0F6]">
          <tr className="text-[12px] font-medium text-[#838A9A]">
            <th className="bg-white px-5 py-3.5 font-medium">User Name</th>
            <th className="bg-white px-5 py-3.5 font-medium">Phone Number</th>
            <th className="bg-white px-5 py-3.5 font-medium">Email</th>
            <th className="bg-white px-5 py-3.5 font-medium">Status</th>
            <th className="bg-white px-5 py-3.5 font-medium">Assigned Role</th>
            <th className="bg-white px-5 py-3.5 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {records.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-5 py-12 text-center text-[#838A9A]">
                No users found matching your filters.
              </td>
            </tr>
          ) : (
            records.map((record) => (
              <tr key={record.id} className="border-b border-[#EFF0F6]">
                <td className="px-5 py-4 font-medium text-[#422C23]">
                  {record.fullName}
                </td>
                <td className="px-5 py-4">
                  <p className="mt-0.5 text-xs text-[#67554D]">
                    {formatDisplayPhone(record.phone)}
                  </p>
                </td>
                <td className="px-5 py-4 text-[#422C23]">{record.email}</td>
                <td className="px-5 py-4">
                  <span
                    className={cn(
                      'text-sm font-medium',
                      record.status === 'Active'
                        ? 'text-success'
                        : 'text-[#838A9A]',
                    )}
                  >
                    {record.status}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <span className="inline-flex rounded-full bg-[#FAF4E5] px-3 py-1 text-xs font-medium text-[#422C23]">
                    {formatAuthRole(record.tenantRoleName)}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <SettingsActionButton
                      label={`Edit ${record.fullName}`}
                      variant="edit"
                      onClick={() => onEdit(record)}
                    />
                    <SettingsActionButton
                      label={`Delete ${record.fullName}`}
                      variant="delete"
                      onClick={() => onDelete(record)}
                    />
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}