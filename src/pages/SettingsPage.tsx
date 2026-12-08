import { useState } from 'react';
import { PageShell } from '@/components/layout/PageShell';
import { ClinicSettingsTab } from '@/components/settings/ClinicSettingsTab';
import { RoleManagementTab } from '@/components/settings/RoleManagementTab';
import { UserManagementTab } from '@/components/settings/UserManagementTab';
import { AppIcon } from '@/components/ui/AppIcon';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { assets } from '@/lib/assets';
import { SETTINGS_TABS } from '@/data/mock/settings';
import { cn } from '@/lib/utils';
import type { SettingsTab } from '@/types';
import { DocterManagementTab } from '@/components/settings/DocterManagementTab';
import { TherapistManagementTab } from '@/components/settings/TherapistManagementTab';

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('clinic');
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [addRoleOpen, setAddRoleOpen] = useState(false);

  return (
    <PageShell>
      {/* Fixed height + overflow-hidden locks the card inside the viewport */}
      <Card className="flex h-[calc(100vh-11rem)] flex-col overflow-hidden p-6 sm:px-8 sm:py-7">
        {/* shrink-0 keeps the tabs pinned at the top */}
        <div className="shrink-0 flex flex-wrap items-end justify-between gap-3 border-b border-[#eadfc8]">
          <nav
            className="flex w-full min-w-0 gap-6 overflow-x-auto whitespace-nowrap sm:flex-1 sm:grid sm:w-auto sm:grid-cols-5 sm:gap-0 sm:overflow-visible"
            aria-label="Settings sections"
          >
            {SETTINGS_TABS.map((tab) => {
              const isCurrent = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className="flex shrink-0 justify-start"
                >
                  <span
                    className={cn(
                      'relative pb-3 text-sm font-medium transition-colors',
                      isCurrent ? 'text-gold' : 'text-brown',
                    )}
                  >
                    {tab.label}
                    {isCurrent ? (
                      <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-gold" />
                    ) : null}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* min-h-0 + flex-1 + overflow-y-auto makes ONLY the tab content scroll */}
        <div className="min-h-0 flex-1 overflow-y-auto pt-6 pr-1">
          {activeTab === 'clinic' && <ClinicSettingsTab />}
          {activeTab === 'users' && (
            <UserManagementTab
              addUserOpen={addUserOpen}
              onAddUserOpen={() => setAddUserOpen(true)}
              onAddUserClose={() => setAddUserOpen(false)}
            />
          )}
          {activeTab === 'roles' && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <Button
                  className="gap-1.5 px-4 py-2 text-sm"
                  onClick={() => setAddRoleOpen(true)}
                >
                  <AppIcon src={assets.icons.add} className="h-4 w-4" />
                  Add New Role
                </Button>
              </div>
              <RoleManagementTab
                addRoleOpen={addRoleOpen}
                onAddRoleOpen={() => setAddRoleOpen(true)}
                onAddRoleClose={() => setAddRoleOpen(false)}
              />
            </div>
          )}
          {activeTab === 'docter' && <DocterManagementTab />}
          {activeTab === 'therapist' && <TherapistManagementTab />}
        </div>
      </Card>
    </PageShell>
  );
}