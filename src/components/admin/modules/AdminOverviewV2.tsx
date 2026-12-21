import React from 'react';
import {
  Users,
  FileCheck2,
  Building2,
  Bell,
  MessageSquarePlus,
  ArrowUpRight,
  Layers,
  ShieldCheck
} from 'lucide-react';
import type { AdminV2Section } from '../../../utils/adminV2.ts';

interface AdminOverviewV2Props {
  totalLeads: number;
  pendingDocumentVerifications: number;
  activeUniversities: number;
  activeStoriesNotifications: number;
  todaysAdmissionQueries: number;
  loading?: boolean;
  onNavigate: (section: AdminV2Section) => void;
  onOpenAnalyticsFilter?: (filter: 'all' | 'pending_verification') => void;
}

export const AdminOverviewV2: React.FC<AdminOverviewV2Props> = ({
  totalLeads,
  pendingDocumentVerifications,
  activeUniversities,
  activeStoriesNotifications,
  todaysAdmissionQueries,
  loading = false,
  onNavigate,
  onOpenAnalyticsFilter
}) => {
  const kpis = [
    {
      label: 'Total Leads',
      value: totalLeads,
      icon: Users,
      accent: 'text-slate-900',
      iconBg: 'bg-slate-100 text-slate-700',
      target: 'leads' as AdminV2Section
    },
    {
      label: 'Pending Verifications',
      value: pendingDocumentVerifications,
      icon: FileCheck2,
      accent: pendingDocumentVerifications > 0 ? 'text-amber-700' : 'text-emerald-700',
      iconBg: pendingDocumentVerifications > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700',
      target: 'verification' as AdminV2Section
    },
    {
      label: 'Active Universities',
      value: activeUniversities,
      icon: Building2,
      accent: 'text-slate-900',
      iconBg: 'bg-indigo-50 text-indigo-700',
      target: 'content' as AdminV2Section
    },
    {
      label: 'Active Stories / Alerts',
      value: activeStoriesNotifications,
      icon: Bell,
      accent: 'text-slate-900',
      iconBg: 'bg-sky-50 text-sky-700',
      target: 'studio' as AdminV2Section
    },
    {
      label: "Today's Queries",
      value: todaysAdmissionQueries,
      icon: MessageSquarePlus,
      accent: 'text-slate-900',
      iconBg: 'bg-violet-50 text-violet-700',
      target: 'leads' as AdminV2Section
    }
  ];

  const shortcuts = [
    {
      title: 'Content Hub',
      desc: 'Universities, Scholarships, Compare pairs, Mentors & Uni-AI Match',
      icon: Layers,
      target: 'content' as AdminV2Section
    },
    {
      title: 'Verification Desk',
      desc: 'Review uploaded student documents, remarks & instant WhatsApp/Email alerts',
      icon: ShieldCheck,
      target: 'verification' as AdminV2Section
    },
    {
      title: 'Notifications & Stories Studio',
      desc: 'Publish live announcements and reorder story highlights in real time',
      icon: Bell,
      target: 'studio' as AdminV2Section
    },
    {
      title: 'Leads & Admission Queries',
      desc: 'Deduplicated student CRM with 1-click WhatsApp & direct Call actions',
      icon: Users,
      target: 'leads' as AdminV2Section
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Executive Overview</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Live snapshot of inquiries, pending document verifications, catalog coverage, and active announcements.
        </p>
      </div>

      {/* 5 Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.target)}
              className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 hover:shadow-xs transition group cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${kpi.iconBg}`}>
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 transition" />
              </div>
              <p className="text-[11px] font-medium text-slate-500 mt-3">{kpi.label}</p>
              {loading ? (
                <div className="h-7 w-14 rounded bg-slate-100 animate-pulse mt-1" />
              ) : (
                <div className="flex items-end justify-between gap-2 mt-0.5">
                  <p className={`text-2xl font-semibold tracking-tight tabular-nums ${kpi.accent}`}>
                    {kpi.value}
                  </p>
                  {onOpenAnalyticsFilter && (kpi.label === 'Total Leads' || kpi.label === 'Pending Verifications') && (
                    <span
                      role="link"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAnalyticsFilter(kpi.label === 'Pending Verifications' ? 'pending_verification' : 'all');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          onOpenAnalyticsFilter(kpi.label === 'Pending Verifications' ? 'pending_verification' : 'all');
                        }
                      }}
                      className="text-[10px] font-medium text-indigo-600 hover:text-indigo-800 hover:underline pb-0.5"
                    >
                      Analytics →
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {shortcuts.map((sc) => {
          const Icon = sc.icon;
          return (
            <button
              key={sc.title}
              type="button"
              onClick={() => onNavigate(sc.target)}
              className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-900/30 hover:bg-slate-50/50 transition flex items-start gap-3.5 cursor-pointer group"
            >
              <span className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 text-slate-700 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900 transition">
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{sc.title}</p>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 transition" />
                </div>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{sc.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
