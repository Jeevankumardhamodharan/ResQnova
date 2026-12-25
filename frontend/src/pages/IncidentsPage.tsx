import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ambulance, CheckCircle2, Hospital, Search, XCircle, Radio, Clock } from 'lucide-react';
import { Modal, SectionHeader, SeverityBadge, StatusPill, EmptyState } from '@/components/ui/Primitives';
import { api, formatIST } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import type { HospitalRecommendation, Incident } from '@/types';

export const IncidentsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { globalSearch, addToast } = useAppStore();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [activeOnly, setActiveOnly] = useState(false);
  const [severityFilter, setSeverityFilter] = useState('All');
  const [localSearch, setLocalSearch] = useState(globalSearch);
  const [detail, setDetail] = useState<Incident | null>(null);
  const [recommendations, setRecommendations] = useState<HospitalRecommendation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeOnly) params.set('active_only', 'true');
      if (severityFilter !== 'All') params.set('severity', severityFilter);
      if (localSearch.trim()) params.set('search', localSearch.trim());
      const { data } = await api.get(`/incidents?${params.toString()}`);
      setIncidents(data.items || []);
    } catch (err: any) {
      addToast('Failed to load incidents', err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeOnly, severityFilter, localSearch, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = useCallback(async (id: string) => {
    try {
      const { data } = await api.get(`/incidents/${id}`);
      setDetail(data);
      const rec = await api.post('/hospitals/recommend', {
        latitude: data.latitude,
        longitude: data.longitude,
        severity: data.severity,
      });
      setRecommendations(rec.data.recommendations || []);
    } catch (err: any) {
      addToast('Error loading details', err.message, 'error');
    }
  }, [addToast]);

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) openDetail(id);
  }, [searchParams, openDetail]);

  const handleAssignNearest = async () => {
    if (!detail) return;
    try {
      const { data } = await api.post('/ambulances/assign', { incident_id: detail.id });
      addToast('Ambulance Assigned', `${data.ambulance.vehicle_code} dispatched (ETA ~${Math.round(data.eta_minutes)} min)`, 'success');
      await openDetail(detail.id);
      await load();
    } catch (err: any) {
      addToast('Dispatch failed', err.message, 'error');
    }
  };

  const handlePreAlert = async (rec: HospitalRecommendation) => {
    if (!detail) return;
    try {
      await api.post('/hospitals/pre-alert', {
        incident_id: detail.id,
        hospital_id: rec.hospital_id,
        recommendation_rank: rec.recommendation_rank || 99,
        recommendation_reason: rec.recommendation_reason,
        is_override: (rec.recommendation_rank || 99) > 1,
      });
      addToast('Hospital Pre-Alert Sent', `Notified ${rec.name}`, 'success');
      await openDetail(detail.id);
      await load();
    } catch (err: any) {
      addToast('Pre-alert failed', err.message, 'error');
    }
  };

  const handleResolve = async () => {
    if (!detail) return;
    try {
      await api.post(`/incidents/${detail.id}/resolve`, { summary_note: 'Resolved from command centre.' });
      addToast('Incident Resolved', `${detail.incident_code} closed and ambulance freed.`, 'success');
      await openDetail(detail.id);
      await load();
    } catch (err: any) {
      addToast('Resolve failed', err.message, 'error');
    }
  };

  const handleCancel = async () => {
    if (!detail) return;
    try {
      await api.post(`/incidents/${detail.id}/cancel`, { reason: 'Marked safe / false alarm by operator.' });
      addToast('Alert Cancelled', `${detail.incident_code} cancelled.`, 'info');
      await openDetail(detail.id);
      await load();
    } catch (err: any) {
      addToast('Cancel failed', err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Incidents & Triage Management"
        subtitle="Inspect full emergency lifecycle, assign ambulances, rank trauma hospitals, and resolve incidents."
      />

      {/* Filter Bar */}
      <div className="rn-card p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-[var(--rn-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search by code, location, corridor..."
            className="w-full rounded-xl border bg-[var(--rn-bg)] pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-xl border bg-[var(--rn-bg)] px-3 py-1.5 text-xs"
        >
          <option value="All">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="Severe">Severe</option>
          <option value="Moderate">Moderate</option>
          <option value="Minor">Minor</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--rn-muted)] cursor-pointer">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => setActiveOnly(e.target.checked)}
            className="rounded"
          />
          Active only
        </label>
      </div>

      {/* Table */}
      {incidents.length === 0 && !loading ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No matching incidents"
          description="Try clearing your search or severity filter."
        />
      ) : (
        <div className="rn-card overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-[var(--rn-muted)] bg-[var(--rn-surface)]">
                <th className="px-4 py-3 font-medium">Incident ID</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">Channel</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Ambulance</th>
                <th className="px-4 py-3 font-medium">Detected (IST)</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-slate-700/15">
                  <td className="px-4 py-3 font-mono font-bold">{inc.incident_code}</td>
                  <td className="px-4 py-3"><SeverityBadge severity={inc.severity} /></td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{inc.location_name}</div>
                    <div className="text-[10px] text-[var(--rn-muted)]">{inc.corridor}</div>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-cyan-400">
                    {inc.transmission_method.replace(' (Simulated)', '')}
                    {inc.relay_hops > 0 && <span className="ml-1 text-amber-400">({inc.relay_hops}h)</span>}
                  </td>
                  <td className="px-4 py-3"><StatusPill status={inc.status} /></td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {inc.assigned_ambulance ? inc.assigned_ambulance.vehicle_code : '—'}
                  </td>
                  <td className="px-4 py-3 text-[10px] text-[var(--rn-muted)] whitespace-nowrap">{formatIST(inc.detected_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => openDetail(inc.id)}
                      className="rounded-lg border px-2.5 py-1 text-[11px] font-medium hover:border-blue-500/60"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Incident Detail Modal */}
      <Modal
        open={Boolean(detail)}
        onClose={() => {
          setDetail(null);
          setSearchParams({});
        }}
        title={detail ? `${detail.incident_code} — ${detail.location_name}` : 'Incident Details'}
        maxWidth="max-w-4xl"
      >
        {detail && (
          <div className="space-y-5 text-xs">
            {/* Top summary & actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={detail.severity} size="md" />
                <StatusPill status={detail.status} />
                <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] text-cyan-400">
                  <Radio className="h-3 w-3" /> {detail.transmission_method}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {detail.is_active && !detail.assigned_ambulance && (
                  <button onClick={handleAssignNearest} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-500">
                    <Ambulance className="h-3.5 w-3.5" /> Assign Nearest Ambulance
                  </button>
                )}
                {detail.is_active && (
                  <>
                    <button onClick={handleResolve} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                    </button>
                    <button onClick={handleCancel} className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 text-red-400 px-3 py-1.5 hover:bg-red-500/10">
                      <XCircle className="h-3.5 w-3.5" /> Cancel (Safe)
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Sensor & Timeline Grid */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-xl border bg-[var(--rn-bg)] p-3.5 space-y-2">
                <div className="font-semibold text-[var(--rn-text)]">Sensor &amp; ML Estimate (Experimental)</div>
                {detail.sensor_summary ? (
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div><span className="text-[var(--rn-muted)]">Impact:</span> <span className="font-mono font-bold">{detail.sensor_summary.impact_magnitude_g} g</span></div>
                    <div><span className="text-[var(--rn-muted)]">GPS Speed:</span> <span className="font-mono">{detail.sensor_summary.gps_speed_kmh} km/h</span></div>
                    <div><span className="text-[var(--rn-muted)]">Device Tilt:</span> <span className="font-mono">{detail.sensor_summary.device_tilt_deg}°</span></div>
                    <div><span className="text-[var(--rn-muted)]">Inactivity:</span> <span className="font-mono">{detail.sensor_summary.post_impact_inactivity_sec}s</span></div>
                    <div><span className="text-[var(--rn-muted)]">Model:</span> <span className="font-mono">{detail.sensor_summary.ml_model_name}</span></div>
                    <div><span className="text-[var(--rn-muted)]">Confidence:</span> <span className="font-mono">{Math.round((detail.sensor_summary.ml_confidence || 0) * 100)}%</span></div>
                  </div>
                ) : (
                  <div className="text-[var(--rn-muted)]">No sensor summary attached.</div>
                )}
              </div>

              <div className="rounded-xl border bg-[var(--rn-bg)] p-3.5">
                <div className="font-semibold mb-2 flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-cyan-400" /> Lifecycle Timeline</div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {(detail.timeline || []).map((t: any) => (
                    <div key={t.id} className="border-l-2 border-blue-500/50 pl-2.5">
                      <div className="font-medium capitalize">{(t.to_status || '').replace(/_/g, ' ')}</div>
                      <div className="text-[10px] text-[var(--rn-muted)]">{t.note}</div>
                    </div>
                  ))}
                  {(!detail.timeline || detail.timeline.length === 0) && (
                    <div className="text-[var(--rn-muted)]">Historical seeded incident — basic timestamps recorded.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Smart Ranked Hospital Recommendations */}
            <div>
              <div className="font-semibold mb-2 flex items-center gap-1.5">
                <Hospital className="h-4 w-4 text-emerald-400" /> Ranked Trauma Hospital Recommendations (Synthetic Data)
              </div>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-[11px]">
                  <thead className="bg-[var(--rn-surface)] border-b text-left text-[var(--rn-muted)]">
                    <tr>
                      <th className="px-3 py-2">Rank</th>
                      <th className="px-3 py-2">Hospital</th>
                      <th className="px-3 py-2">ETA</th>
                      <th className="px-3 py-2">Trauma</th>
                      <th className="px-3 py-2">ICU / Beds</th>
                      <th className="px-3 py-2">Reason</th>
                      <th className="px-3 py-2 text-right">Pre-Alert</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {recommendations.slice(0, 6).map((r) => (
                      <tr key={r.hospital_id} className={r.is_top_three ? 'bg-emerald-500/5' : ''}>
                        <td className="px-3 py-2 font-mono font-bold">{r.recommendation_rank ? `#${r.recommendation_rank}` : '—'}</td>
                        <td className="px-3 py-2 font-medium">{r.name}</td>
                        <td className="px-3 py-2 font-mono">{r.eta_minutes.toFixed(0)}m ({r.distance_km}km)</td>
                        <td className="px-3 py-2">{r.trauma_level}</td>
                        <td className="px-3 py-2 font-mono">{r.icu_available} / {r.available_beds}</td>
                        <td className="px-3 py-2 text-[var(--rn-muted)] max-w-[240px]">{r.recommendation_reason}</td>
                        <td className="px-3 py-2 text-right">
                          {r.is_eligible ? (
                            <button
                              onClick={() => handlePreAlert(r)}
                              className="rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-600 hover:text-white"
                            >
                              {r.recommendation_rank === 1 ? 'Send Pre-Alert' : 'Override & Alert'}
                            </button>
                          ) : (
                            <span className="text-[10px] text-red-400">Ineligible</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
