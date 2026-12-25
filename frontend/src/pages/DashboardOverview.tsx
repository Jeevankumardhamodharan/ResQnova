import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ambulance,
  CheckCircle2,
  Clock,
  Hospital,
  Radio,
  RefreshCw,
  ShieldAlert,
  ArrowRight,
  FlaskConical,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { EmergencyMap } from '@/components/EmergencyMap';
import { KpiCard, SeverityBadge, StatusPill, LoadingSkeleton } from '@/components/ui/Primitives';
import { api, formatRelativeTime } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import type { Ambulance as AmbType, DashboardAnalytics, Hospital as HospType, Incident } from '@/types';

const SEV_COLORS = ['#EF4444', '#F97316', '#F59E0B', '#06B6D4'];

export const DashboardOverview: React.FC = () => {
  const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [hospitals, setHospitals] = useState<HospType[]>([]);
  const [ambulances, setAmbulances] = useState<AmbType[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const navigate = useNavigate();
  const { addToast } = useAppStore();

  const loadAll = useCallback(async () => {
    try {
      const [aRes, iRes, hRes, mRes] = await Promise.all([
        api.get('/analytics/dashboard?days=30'),
        api.get('/incidents?limit=60'),
        api.get('/hospitals'),
        api.get('/ambulances'),
      ]);
      setAnalytics(aRes.data);
      const incItems: Incident[] = iRes.data.items || [];
      setIncidents(incItems);
      setHospitals(hRes.data.items || []);
      setAmbulances(mRes.data.items || []);
      if (!selectedId) {
        const firstActive = incItems.find((x) => x.is_active);
        if (firstActive) setSelectedId(firstActive.id);
      }
    } catch (err: any) {
      addToast('Failed to load dashboard', err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, selectedId]);

  useEffect(() => {
    loadAll();
    const id = setInterval(loadAll, 8000);
    return () => clearInterval(id);
  }, [loadAll]);

  const activeIncidents = incidents.filter((i) => i.is_active);

  const handleQuickDispatch = async (inc: Incident) => {
    setDispatchingId(inc.id);
    try {
      const { data } = await api.post('/ambulances/assign', { incident_id: inc.id });
      addToast(
        'Ambulance Dispatched',
        `${data.ambulance.vehicle_code} assigned to ${inc.incident_code} (ETA ~${Math.round(data.eta_minutes)} min)`,
        'success'
      );
      await loadAll();
    } catch (err: any) {
      addToast('Dispatch failed', err.message, 'error');
    } finally {
      setDispatchingId(null);
    }
  };

  if (loading && !analytics) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rn-card h-28 animate-pulse bg-slate-800/40" />
          ))}
        </div>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  const kpis = analytics?.kpis;

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Emergency Command Centre</h1>
          <p className="text-xs text-[var(--rn-muted)]">
            Real-time monitoring across Chennai corridors (OMR, ECR, Tambaram/GST, Guindy, NH-48 Sriperumbudur) · Synthetic demo data
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/app/simulator')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Run Complete Emergency Demo
          </button>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl border bg-[var(--rn-card)] px-3 py-2 text-xs text-[var(--rn-muted)] hover:text-[var(--rn-text)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* 6 Dynamic KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <KpiCard
          title="Active Emergencies"
          value={kpis?.active_emergencies ?? 0}
          subtitle="Open lifecycle incidents"
          icon={<AlertTriangle className="h-4 w-4" />}
          accent="amber"
        />
        <KpiCard
          title="Critical Incidents"
          value={kpis?.critical_incidents ?? 0}
          subtitle="Immediate trauma triage"
          icon={<ShieldAlert className="h-4 w-4" />}
          accent="red"
        />
        <KpiCard
          title="Available Ambulances"
          value={`${kpis?.available_ambulances ?? 0}/${kpis?.total_ambulances ?? 0}`}
          subtitle="Ready for dispatch"
          icon={<Ambulance className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          title="Trauma-Ready Hospitals"
          value={`${kpis?.trauma_ready_hospitals ?? 0}/${kpis?.total_hospitals ?? 0}`}
          subtitle="L1/L2 accepting patients"
          icon={<Hospital className="h-4 w-4" />}
          accent="green"
        />
        <KpiCard
          title="Avg Dispatch Time"
          value={`${kpis?.avg_dispatch_seconds ?? 0}s`}
          subtitle="Target ≤ 60s (pilot)"
          icon={<Clock className="h-4 w-4" />}
          accent="cyan"
        />
        <KpiCard
          title="Resolved Incidents"
          value={kpis?.resolved_incidents ?? 0}
          subtitle={`${kpis?.cancelled_false_alarms ?? 0} false alarms cancelled`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="green"
        />
      </div>

      {/* Main 65% Map / 35% Incoming Alerts Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 min-w-0">
          <EmergencyMap
            incidents={activeIncidents.length > 0 ? activeIncidents : incidents.slice(0, 10)}
            hospitals={hospitals}
            ambulances={ambulances}
            selectedIncidentId={selectedId}
            onSelectIncident={(inc) => setSelectedId(inc.id)}
            height="475px"
          />
        </div>

        {/* Incoming Alert Panel (~35%) */}
        <div className="xl:col-span-4 rn-card flex flex-col h-[475px] overflow-hidden">
          <div className="px-4 py-3 border-b flex items-center justify-between shrink-0">
            <div>
              <h2 className="text-sm font-semibold">Incoming Emergency Alerts</h2>
              <p className="text-[10px] text-[var(--rn-muted)]">{activeIncidents.length} active requiring coordination</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" /> LIVE
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y">
            {activeIncidents.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--rn-muted)]">
                No active emergencies right now. Use Accident Simulator to trigger a demo scenario.
              </div>
            ) : (
              activeIncidents.map((inc) => (
                <div
                  key={inc.id}
                  onClick={() => setSelectedId(inc.id)}
                  className={`p-3.5 cursor-pointer transition-colors hover:bg-slate-700/20 ${
                    selectedId === inc.id ? 'bg-blue-600/10 border-l-2 border-l-blue-500' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold font-mono">{inc.incident_code}</span>
                    <SeverityBadge severity={inc.severity} />
                  </div>
                  <div className="mt-1 text-xs font-medium text-[var(--rn-text)] truncate">{inc.location_name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--rn-muted)]">
                    <span>{inc.latitude.toFixed(4)}, {inc.longitude.toFixed(4)}</span>
                    <span>·</span>
                    <span>{formatRelativeTime(inc.detected_at)}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[10px]">
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--rn-bg)] border px-1.5 py-0.5 text-cyan-400">
                      <Radio className="h-2.5 w-2.5" />
                      {inc.transmission_method.replace(' (Simulated)', '')}
                    </span>
                    {inc.relay_hops > 0 && (
                      <span className="rounded bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 text-amber-400">
                        {inc.relay_hops} hops
                      </span>
                    )}
                  </div>
                  {inc.assigned_ambulance ? (
                    <div className="mt-2 text-[10px] text-emerald-400 font-medium">
                      Assigned: {inc.assigned_ambulance.vehicle_code} · ETA ~{inc.eta_minutes?.toFixed(0) ?? '—'} min
                    </div>
                  ) : null}
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/app/incidents?id=${inc.id}`);
                      }}
                      className="flex-1 rounded-lg border bg-[var(--rn-bg)] px-2.5 py-1.5 text-[11px] font-medium hover:border-blue-500/50"
                    >
                      View Details
                    </button>
                    {!inc.assigned_ambulance && (
                      <button
                        disabled={dispatchingId === inc.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickDispatch(inc);
                        }}
                        className="flex-1 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                      >
                        {dispatchingId === inc.id ? 'Assigning...' : 'Dispatch Ambulance'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Charts & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rn-card p-4">
          <div className="text-xs font-semibold mb-0.5">Emergency Trend (Last 14 Days)</div>
          <div className="text-[10px] text-[var(--rn-muted)] mb-3">Calculated dynamically from stored incident events</div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.trends || []}>
                <defs>
                  <linearGradient id="trGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#273449" />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={10} />
                <YAxis stroke="#94A3B8" fontSize={10} allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10, fontSize: 11 }} />
                <Area type="monotone" dataKey="total" name="Total" stroke="#2563EB" strokeWidth={2} fill="url(#trGrad)" />
                <Area type="monotone" dataKey="critical" name="Critical/Severe" stroke="#EF4444" strokeWidth={1.8} fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 rn-card p-4">
          <div className="text-xs font-semibold mb-0.5">Severity Distribution</div>
          <div className="text-[10px] text-[var(--rn-muted)] mb-2">Experimental ML estimates</div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics?.severity_distribution || []}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={42}
                  outerRadius={68}
                  paddingAngle={3}
                >
                  {(analytics?.severity_distribution || []).map((_, idx) => (
                    <Cell key={idx} fill={SEV_COLORS[idx % SEV_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10, fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-1 text-[10px]">
            {(analytics?.severity_distribution || []).map((s, idx) => (
              <div key={s.name} className="flex items-center justify-between gap-1 text-[var(--rn-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: SEV_COLORS[idx] }} />
                  {s.name}
                </span>
                <span className="font-mono text-[var(--rn-text)]">{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rn-card p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-xs font-semibold">Recent Incidents</div>
              <div className="text-[10px] text-[var(--rn-muted)]">Latest stored events</div>
            </div>
            <button
              onClick={() => navigate('/app/incidents')}
              className="text-[11px] text-cyan-400 hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="border-b text-left text-[var(--rn-muted)]">
                  <th className="pb-2 font-medium">ID</th>
                  <th className="pb-2 font-medium">Severity</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {incidents.slice(0, 6).map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => navigate(`/app/incidents?id=${inc.id}`)}
                    className="cursor-pointer hover:bg-slate-700/20"
                  >
                    <td className="py-2 font-mono font-medium">{inc.incident_code}</td>
                    <td className="py-2"><SeverityBadge severity={inc.severity} /></td>
                    <td className="py-2"><StatusPill status={inc.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
