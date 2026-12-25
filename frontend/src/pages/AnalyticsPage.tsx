import React, { useEffect, useState } from 'react';
import { Download, Printer, Target } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { SectionHeader, KpiCard } from '@/components/ui/Primitives';
import { api } from '@/services/api';
import type { DashboardAnalytics } from '@/types';

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<DashboardAnalytics | null>(null);
  const [days, setDays] = useState(30);
  const [severity, setSeverity] = useState('All');

  useEffect(() => {
    const q = new URLSearchParams({ days: String(days) });
    if (severity !== 'All') q.set('severity', severity);
    api.get(`/analytics/dashboard?${q.toString()}`).then((r) => setData(r.data)).catch(() => {});
  }, [days, severity]);

  const exportCsv = () => {
    window.open('/api/analytics/export/csv', '_blank');
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Analytics & Operational Reporting"
        subtitle="Calculated dynamically from stored incident events & timestamps. Presentation pilot targets are shown separately."
        right={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-xl border bg-[var(--rn-card)] px-3 py-1.5 text-xs">
              <option value={1}>Today</option>
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
            <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="rounded-xl border bg-[var(--rn-card)] px-3 py-1.5 text-xs">
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="Severe">Severe</option>
              <option value="Moderate">Moderate</option>
              <option value="Minor">Minor</option>
            </select>
            <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border bg-[var(--rn-card)] px-3 py-1.5 text-xs">
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard title="Total Incidents" value={data?.kpis.total_incidents ?? 0} subtitle={`Resolved: ${data?.kpis.resolved_incidents ?? 0}`} icon={<Target className="h-4 w-4" />} accent="blue" />
        <KpiCard title="Offline Relay Success" value={`${data?.metrics.offline_relay_success_pct ?? 0}%`} subtitle={`${data?.metrics.total_relay_events ?? 0} hop events`} icon={<Target className="h-4 w-4" />} accent="cyan" />
        <KpiCard title="Hospital Acceptance" value={`${data?.metrics.hospital_acceptance_pct ?? 0}%`} subtitle="Pre-alert decisions" icon={<Target className="h-4 w-4" />} accent="green" />
        <KpiCard title="False Alarm Cancel" value={`${data?.metrics.false_alarm_cancellation_pct ?? 0}%`} subtitle="Rider 'I Am Safe' cancels" icon={<Target className="h-4 w-4" />} accent="amber" />
      </div>

      {/* Pilot Targets vs Synthetic Demo (strictly separated) */}
      <div className="rn-card p-4 border-amber-500/30 bg-amber-500/5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold text-amber-300 uppercase tracking-wide">Pilot Targets (Presentation — NOT Measured Achievements)</span>
          <span className="text-[10px] text-[var(--rn-muted)]">Source: Road Safety Hackathon 2027 Deck</span>
        </div>
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border bg-[var(--rn-bg)] p-3">
            <div className="text-[var(--rn-muted)] text-[10px]">Crash-to-Dispatch Target</div>
            <div className="text-lg font-bold text-cyan-400 font-mono">&le; 60 sec</div>
            <div className="text-[10px] text-[var(--rn-muted)]">Synthetic demo avg: {data?.kpis.avg_dispatch_seconds ?? 0}s</div>
          </div>
          <div className="rounded-xl border bg-[var(--rn-bg)] p-3">
            <div className="text-[var(--rn-muted)] text-[10px]">Golden-Hour Arrival Target</div>
            <div className="text-lg font-bold text-emerald-400 font-mono">&gt; 50%</div>
            <div className="text-[10px] text-[var(--rn-muted)]">India baseline today: ~20%</div>
          </div>
          <div className="rounded-xl border bg-[var(--rn-bg)] p-3">
            <div className="text-[var(--rn-muted)] text-[10px]">Avg Synthetic Arrival Time</div>
            <div className="text-lg font-bold text-slate-200 font-mono">{data?.metrics.avg_hospital_arrival_minutes ?? 0} min</div>
            <div className="text-[10px] text-[var(--rn-muted)]">Calculated from seeded synthetic timestamps</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rn-card p-4">
          <div className="text-xs font-semibold mb-3">Daily Incident Trend</div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#273449" />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={10} />
                <YAxis stroke="#94A3B8" fontSize={10} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10 }} />
                <Area type="monotone" dataKey="total" stroke="#2563EB" fill="#2563EB" fillOpacity={0.2} />
                <Area type="monotone" dataKey="resolved" stroke="#10B981" fill="#10B981" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rn-card p-4">
          <div className="text-xs font-semibold mb-3">Accident Hotspots by Corridor (Synthetic)</div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.hotspots || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#273449" />
                <XAxis type="number" stroke="#94A3B8" fontSize={10} allowDecimals={false} />
                <YAxis type="category" dataKey="corridor" stroke="#94A3B8" fontSize={10} width={140} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10 }} />
                <Bar dataKey="incidents" fill="#06B6D4" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="rn-card p-4">
        <div className="text-xs font-semibold mb-3">Alert Transmission Channels</div>
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.channel_distribution || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#273449" />
              <XAxis dataKey="name" stroke="#94A3B8" fontSize={10} />
              <YAxis stroke="#94A3B8" fontSize={10} allowDecimals={false} />
              <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10 }} />
              <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
