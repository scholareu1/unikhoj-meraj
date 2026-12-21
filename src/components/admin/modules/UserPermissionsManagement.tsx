import React from 'react';
import { 
  ShieldCheck, 
  UserCheck, 
  Lock, 
  Key, 
  History, 
  Check, 
  X, 
  Info,
  Layers,
  Clock
} from 'lucide-react';
import { AdminRole, ADMIN_ROLES } from '../types.ts';

interface UserPermissionsManagementProps {
  currentRole: AdminRole;
  onChangeRole: (role: AdminRole) => void;
  auditLogs: any[];
  adminToken: string | null;
}

const PERMISSIONS_LIST = [
  { name: 'View Student Inquiries & Leads', key: 'viewLeads', super_admin: true, counselor: true, content_manager: false, analyst: true },
  { name: 'Edit Lead Status & Add Notes', key: 'editLeads', super_admin: true, counselor: true, content_manager: false, analyst: false },
  { name: 'Bulk Delete & Purge Leads', key: 'deleteLeads', super_admin: true, counselor: false, content_manager: false, analyst: false },
  { name: 'Export Student Leads to CSV', key: 'exportCsv', super_admin: true, counselor: true, content_manager: false, analyst: false },
  { name: 'Manage University Profiles & Fees', key: 'manageUnis', super_admin: true, counselor: false, content_manager: true, analyst: false },
  { name: 'Manage Courses & Degree Pathways', key: 'manageCourses', super_admin: true, counselor: false, content_manager: true, analyst: false },
  { name: 'Manage Scholarships & Deadlines', key: 'manageSchols', super_admin: true, counselor: false, content_manager: true, analyst: false },
  { name: 'Manage Admission Case Files', key: 'manageAdmissions', super_admin: true, counselor: true, content_manager: false, analyst: false },
  { name: 'Access Email Server & Trigger Test', key: 'manageEmail', super_admin: true, counselor: false, content_manager: false, analyst: false },
  { name: 'View Analytics & Funnel Reports', key: 'viewAnalytics', super_admin: true, counselor: true, content_manager: false, analyst: true },
  { name: 'System Settings & Database Reset', key: 'manageSystem', super_admin: true, counselor: false, content_manager: false, analyst: false }
];

export const UserPermissionsManagement: React.FC<UserPermissionsManagementProps> = ({
  currentRole,
  onChangeRole,
  auditLogs,
  adminToken
}) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Security & Governance</span>
            <span aria-hidden="true">·</span>
            <span>Role-Based Access Control (RBAC)</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">User Roles & Permissions</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure access levels, switch operational roles for counseling vs content desking, and review audit trail.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-orange-50 text-orange-800 border border-orange-200 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-orange-600" />
            <span>Active Role: {ADMIN_ROLES[currentRole].title}</span>
          </span>
        </div>
      </div>

      {/* Role Selection Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(Object.keys(ADMIN_ROLES) as AdminRole[]).map((rKey) => {
          const cfg = ADMIN_ROLES[rKey];
          const isSelected = currentRole === rKey;

          return (
            <div
              key={rKey}
              onClick={() => onChangeRole(rKey)}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                isSelected 
                  ? 'bg-orange-50/50 border-orange-500 shadow-sm ring-1 ring-orange-500' 
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold uppercase tracking-wider ${isSelected ? 'text-orange-700' : 'text-slate-500'}`}>
                    {cfg.badgeLabel}
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-orange-600" />}
                </div>
                <h3 className="font-bold text-slate-900 text-sm mt-1">{cfg.title}</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{cfg.description}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>{cfg.allowedTabs.length} Modules Allowed</span>
                <span className={`font-semibold ${isSelected ? 'text-orange-600' : 'text-slate-600'}`}>
                  {isSelected ? 'Active' : 'Switch Role →'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Permissions Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Enterprise Permissions Matrix</h3>
            <p className="text-xs text-slate-500 mt-0.5">Server-side and client-side enforced functional boundaries</p>
          </div>
          <span className="text-xs text-slate-400 font-mono">Enforced across API endpoints</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Capability / Operation</th>
                <th className="py-3 px-4 text-center">Super Admin</th>
                <th className="py-3 px-4 text-center">Counselor</th>
                <th className="py-3 px-4 text-center">Content Mgr</th>
                <th className="py-3 px-4 text-center">Analyst</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSIONS_LIST.map((p) => (
                <tr key={p.key} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-800">{p.name}</td>
                  <td className="py-3 px-4 text-center">
                    {p.super_admin ? <Check className="w-4 h-4 text-emerald-600 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.counselor ? <Check className="w-4 h-4 text-emerald-600 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.content_manager ? <Check className="w-4 h-4 text-emerald-600 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {p.analyst ? <Check className="w-4 h-4 text-emerald-600 mx-auto" /> : <X className="w-4 h-4 text-slate-300 mx-auto" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Trail Log */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">Administrative Audit Trail ({auditLogs.length} Events)</h3>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">Immutable audit logging</span>
        </div>

        <div className="space-y-2 text-xs">
          {auditLogs.length === 0 ? (
            <p className="text-slate-400 py-4 text-center">No audit trail records logged yet.</p>
          ) : (
            auditLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="p-3 bg-slate-50 rounded-lg flex items-start justify-between gap-3 border border-slate-100">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{log.action}</span>
                    <span className="text-slate-400 font-mono text-[10px]">by {log.actor || 'Administrator'}</span>
                  </div>
                  <p className="text-slate-600 text-[11px]">{log.details}</p>
                </div>
                <div className="text-[10px] font-mono text-slate-400 shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
