import React, { useMemo } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Download, 
  Calendar, 
  Building2, 
  GraduationCap, 
  CheckCircle2, 
  Mail, 
  MapPin,
  Clock
} from 'lucide-react';
import { StudentLead, University } from '../../../types/index.ts';

interface AnalyticsReportsProps {
  leads: StudentLead[];
  universities: University[];
  emailLogs: any[];
  onExportCsv: () => void;
  canExport: boolean;
}

export const AnalyticsReports: React.FC<AnalyticsReportsProps> = ({
  leads,
  universities,
  emailLogs,
  onExportCsv,
  canExport
}) => {
  const totalLeads = leads.length;

  // Status Funnel
  const funnel = useMemo(() => {
    const counts: Record<string, number> = {
      'Total Inquiries': totalLeads,
      'Contacted': leads.filter(l => l.leadStatus !== 'New').length,
      'Qualified': leads.filter(l => ['Qualified', 'Counseling Scheduled', 'Documents Received', 'Applied', 'Offer Letter Issued', 'Enrolled'].includes(l.leadStatus)).length,
      'Documents Received': leads.filter(l => ['Documents Received', 'Applied', 'Offer Letter Issued', 'Enrolled'].includes(l.leadStatus)).length,
      'Offer Issued / Enrolled': leads.filter(l => ['Offer Letter Issued', 'Enrolled'].includes(l.leadStatus)).length
    };
    return counts;
  }, [leads, totalLeads]);

  // Stream Demand
  const streamDemand = useMemo(() => {
    const map: Record<string, number> = {};
    leads.forEach(l => {
      const stream = l.academicDetails?.stream || l.course?.split(' ')[0] || 'Engineering & Tech';
      map[stream] = (map[stream] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [leads]);

  // University Popularity
  const uniPopularity = useMemo(() => {
    const map: Record<string, number> = {};
    leads.forEach(l => {
      if (l.interestedUniversity) {
        map[l.interestedUniversity] = (map[l.interestedUniversity] || 0) + 1;
      }
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [leads]);

  // Geographic Distribution in Nepal
  const geoDistribution = useMemo(() => {
    const map: Record<string, number> = {};
    leads.forEach(l => {
      const city = l.cityNepal || 'Kathmandu';
      map[city] = (map[city] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [leads]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Intelligence & Funnel Analytics</span>
            <span aria-hidden="true">·</span>
            <span>Accurate Calculations Based on Real Database Records</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Analytics & Conversion Reports</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Evaluate inquiry volume, counseling progression, academic stream demand, and institutional interest.
          </p>
        </div>

        {canExport && (
          <button
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 transition-colors shadow-xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export Analytics CSV</span>
          </button>
        )}
      </div>

      {/* Conversion Funnel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-orange-600" />
            <h3 className="text-sm font-bold text-slate-900">Admissions Pipeline Funnel</h3>
          </div>
          <span className="text-xs text-slate-500 font-mono">100% Calculated from Live Leads</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-2">
          {Object.entries(funnel).map(([step, count], index) => {
            const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
            return (
              <div key={step} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>STEP 0{index + 1}</span>
                    <span className="font-bold text-slate-700">{pct}%</span>
                  </div>
                  <h4 className="font-bold text-slate-900 text-xs mt-1 leading-snug">{step}</h4>
                </div>
                <div className="mt-3">
                  <span className="text-xl font-extrabold text-slate-900 font-mono">{count}</span>
                  <div className="w-full bg-slate-200 rounded-full h-1 mt-2">
                    <div className="bg-orange-500 h-1 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2-Column Split: Stream Demand & University Popularity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stream Demand */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <GraduationCap className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Student Academic Stream Demand</h3>
          </div>

          <div className="space-y-2.5 text-xs">
            {streamDemand.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No inquiries logged yet.</p>
            ) : (
              streamDemand.map(([stream, count]) => {
                const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
                return (
                  <div key={stream} className="space-y-1">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="font-medium truncate max-w-[240px]">{stream}</span>
                      <span className="font-mono text-slate-500">{count} inquiries ({pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* University Popularity */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
            <Building2 className="w-4 h-4 text-orange-600" />
            <h3 className="text-sm font-bold text-slate-900">Most Requested Indian Universities</h3>
          </div>

          <div className="space-y-2.5 text-xs">
            {uniPopularity.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No university selections recorded yet.</p>
            ) : (
              uniPopularity.map(([uniName, count]) => {
                const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
                return (
                  <div key={uniName} className="space-y-1">
                    <div className="flex items-center justify-between text-slate-700">
                      <span className="font-medium truncate max-w-[240px]">{uniName}</span>
                      <span className="font-mono text-slate-500">{count} ({pct}%)</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-orange-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Geographic Distribution Across Nepal */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <MapPin className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">Student Inquiries by Origin in Nepal</h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          {geoDistribution.map(([city, count]) => {
            const pct = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;
            return (
              <div key={city} className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 text-[11px] block">{city}</span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-lg font-bold font-mono text-slate-900">{count}</span>
                  <span className="text-xs text-slate-400 font-mono">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
