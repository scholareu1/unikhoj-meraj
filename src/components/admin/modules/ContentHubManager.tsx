import React, { Suspense, lazy, useState } from 'react';
import { Building2, Award, GitCompare, Users, Sparkles } from 'lucide-react';
import type {
  PublishStatus,
  Scholarship,
  SeniorMentor,
  StudentLead,
  UniMatchRuleConfig,
  University
} from '../../../types/index.ts';
import { CompareDatasetManager } from './CompareDatasetManager.tsx';

const UniversityManagement = lazy(() =>
  import('./UniversityManagement.tsx').then((m) => ({ default: m.UniversityManagement }))
);
const ScholarshipManagement = lazy(() =>
  import('./ScholarshipManagement.tsx').then((m) => ({ default: m.ScholarshipManagement }))
);
const StudentConnectionsManagement = lazy(() =>
  import('./StudentConnectionsManagement.tsx').then((m) => ({ default: m.StudentConnectionsManagement }))
);
const UniMatchManagement = lazy(() =>
  import('./UniMatchManagement.tsx').then((m) => ({ default: m.UniMatchManagement }))
);

export type ContentHubTab = 'universities' | 'scholarships' | 'compare' | 'connections' | 'unimatch';

interface ContentHubManagerProps {
  initialTab?: ContentHubTab;
  adminToken: string | null;
  universities: University[];
  scholarships: Scholarship[];
  mentors: SeniorMentor[];
  appointments: any[];
  leads: StudentLead[];
  uniMatchConfig: UniMatchRuleConfig;
  onAddUniversity: (u?: any) => void;
  onUpdateUniversity: (u: University) => void;
  onToggleFeatured?: (id: string, nextFeatured: boolean) => void;
  onTogglePublic?: (id: string, nextStatus: PublishStatus) => void;
  onDeleteUniversity: (id: string) => void;
  onAddScholarship: (s?: any) => void;
  onUpdateScholarship: (s: Scholarship) => void;
  onDeleteScholarship: (id: string) => void;
  onSaveAppointment: (apt: any) => Promise<boolean>;
  onAddMentor: (m: SeniorMentor) => void;
  onUpdateMentor: (m: SeniorMentor) => void;
  onToggleMentorActive: (id: string, nextActive: boolean) => void;
  onDeleteMentor: (id: string) => void;
  onUpdateUniMatchConfig: (cfg: UniMatchRuleConfig) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

const HUB_TABS: Array<{ id: ContentHubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'universities', label: 'Universities', icon: Building2 },
  { id: 'scholarships', label: 'Scholarships', icon: Award },
  { id: 'compare', label: 'Compare Universities', icon: GitCompare },
  { id: 'connections', label: 'Student Connections', icon: Users },
  { id: 'unimatch', label: 'Try Match (Uni-AI)', icon: Sparkles }
];

export const ContentHubManager: React.FC<ContentHubManagerProps> = ({
  initialTab = 'universities',
  adminToken,
  universities,
  scholarships,
  mentors,
  appointments,
  leads,
  uniMatchConfig,
  onAddUniversity,
  onUpdateUniversity,
  onToggleFeatured,
  onTogglePublic,
  onDeleteUniversity,
  onAddScholarship,
  onUpdateScholarship,
  onDeleteScholarship,
  onSaveAppointment,
  onAddMentor,
  onUpdateMentor,
  onToggleMentorActive,
  onDeleteMentor,
  onUpdateUniMatchConfig,
  onToast
}) => {
  const [activeSubTab, setActiveSubTab] = useState<ContentHubTab>(initialTab);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Content Hub</h2>
        <p className="text-xs text-slate-500">
          Unified workspace for universities, scholarships, comparison datasets, mentors, and Uni-AI Match.
        </p>
      </div>

      {/* Linear/Vercel compact segmented tab bar */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 min-w-max">
          {HUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                data-testid={`content-hub-tab-${tab.id}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Suspense
        fallback={
          <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
        }
      >
        {activeSubTab === 'universities' && (
          <UniversityManagement
            universities={universities}
            adminToken={adminToken}
            onToast={onToast}
            onAddUniversity={onAddUniversity}
            onUpdateUniversity={onUpdateUniversity}
            onToggleFeatured={onToggleFeatured}
            onTogglePublic={onTogglePublic}
            onDeleteUniversity={onDeleteUniversity}
            canEdit={true}
            canDelete={true}
          />
        )}

        {activeSubTab === 'scholarships' && (
          <ScholarshipManagement
            scholarships={scholarships}
            onAddScholarship={onAddScholarship}
            onUpdateScholarship={onUpdateScholarship}
            onDeleteScholarship={onDeleteScholarship}
            canEdit={true}
            canDelete={true}
          />
        )}

        {activeSubTab === 'compare' && (
          <CompareDatasetManager
            universities={universities}
            adminToken={adminToken}
            onToast={onToast}
          />
        )}

        {activeSubTab === 'connections' && (
          <StudentConnectionsManagement
            mentors={mentors}
            universities={universities}
            appointments={appointments}
            onSaveAppointment={onSaveAppointment}
            onAddMentor={onAddMentor}
            onUpdateMentor={onUpdateMentor}
            onToggleMentorActive={onToggleMentorActive}
            onDeleteMentor={onDeleteMentor}
            canEdit={true}
          />
        )}

        {activeSubTab === 'unimatch' && (
          <UniMatchManagement
            universities={universities}
            leads={leads}
            uniMatchConfig={uniMatchConfig}
            onUpdateUniMatchConfig={onUpdateUniMatchConfig}
            onEditUniversity={onUpdateUniversity}
            canManageContent={true}
          />
        )}
      </Suspense>
    </div>
  );
};
