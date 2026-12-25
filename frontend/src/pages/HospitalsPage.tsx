import React, { useCallback, useEffect, useState } from 'react';
import { Hospital as HospIcon, CheckCircle2, XCircle, Star, RefreshCw, AlertTriangle } from 'lucide-react';
import { SectionHeader, SeverityBadge, StatusPill } from '@/components/ui/Primitives';
import { api, formatRelativeTime } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import type { Hospital, HospitalRecommendation } from '@/types';

export const HospitalsPage: React.FC = () => {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [recs, setRecs] = useState<HospitalRecommendation[]>([]);
  const [recSeverity, setRecSeverity] = useState('Critical');
  const [editing, setEditing] = useState<Hospital | null>(null);
  const { addToast } = useAppStore();

  const load = useCallback(async () => {
    try {
      const [hRes, rRes, recRes] = await Promise.all([
        api.get('/hospitals'),
        api.get('/hospitals/requests'),
        api.post('/hospitals/recommend', { latitude: 12.9010, longitude: 80.2279, severity: recSeverity }),
      ]);
      setHospitals(hRes.data.items || []);
      setRequests(rRes.data.items || []);
      setRecs(recRes.data.recommendations || []);
    } catch (err: any) {
      addToast('Failed to load hospitals', err.message, 'error');
    }
  }, [recSeverity, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecision = async (reqId: string, action: 'accept' | 'decline') => {
    try {
      const payload = action === 'decline'
        ? { request_id: reqId, rejection_reason: 'ICU trauma bay temporarily occupied (Demo).' }
        : { request_id: reqId };
      const { data } = await api.post(`/hospitals/${action}`, payload);
      if (action === 'accept') {
        addToast('Pre-Alert Accepted', 'ED & trauma team confirmed. Dispatcher notified.', 'success');
      } else {
        addToast('Pre-Alert Declined', `Dispatcher notified with ${data.alternatives?.eligible_count ?? 0} alternatives.`, 'warning');
      }
      await load();
    } catch (err: any) {
      addToast('Action failed', err.message, 'error');
    }
  };

  const handleSaveCapacity = async (h: Hospital) => {
    try {
      await api.patch(`/hospitals/${h.id}/availability`, {
        ed_status: h.ed_status,
        available_beds: h.available_beds,
        icu_available: h.icu_available,
        trauma_team_ready: h.trauma_team_ready,
      });
      addToast('Capacity Updated', `${h.name} availability saved.`, 'success');
      setEditing(null);
      await load();
    } catch (err: any) {
      addToast('Save failed', err.message, 'error');
    }
  };

  const pendingReqs = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Hospital Network & Pre-Alert Console"
        subtitle="Fictional Chennai hospitals with synthetic capacity data. Filtered by trauma eligibility BEFORE ranking by ETA."
        right={
          <button onClick={load} className="inline-flex items-center gap-1.5 rounded-xl border bg-[var(--rn-card)] px-3 py-1.5 text-xs text-[var(--rn-muted)]">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      />

      {/* Incoming Pre-Alerts Queue */}
      <div className="rn-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold">Incoming Emergency Pre-Alerts ({pendingReqs.length} Pending)</h2>
          <span className="text-[10px] text-[var(--rn-muted)]">Hospital Admin Action Panel</span>
        </div>
        {pendingReqs.length === 0 ? (
          <div className="text-xs text-[var(--rn-muted)] py-4 text-center">No pending pre-alerts. Send one from Active Incidents or Accident Simulator.</div>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {pendingReqs.map((req) => (
              <div key={req.id} className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-amber-300">{req.patient_ref} ({req.incident_code})</span>
                  <SeverityBadge severity={req.severity} />
                </div>
                <div className="font-medium">{req.hospital_name}</div>
                <div className="text-[11px] text-[var(--rn-muted)]">{req.location_name} · ETA ~{Math.round(req.eta_minutes)} min ({req.distance_km} km)</div>
                <div className="text-[10px] text-cyan-300">{req.recommendation_reason}</div>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => handleDecision(req.id, 'accept')}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 font-semibold text-white hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Accept Emergency
                  </button>
                  <button
                    onClick={() => handleDecision(req.id, 'decline')}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-red-500/40 text-red-400 py-1.5 font-semibold hover:bg-red-500/10"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Decline (Trigger Alt)
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Smart Hospital Recommendation Comparison Table */}
      <div className="rn-card overflow-hidden">
        <div className="px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">Ranked Hospital Recommendation Comparison</h2>
            <p className="text-[10px] text-[var(--rn-muted)]">Reference crash site: OMR Sholinganallur (12.9010, 80.2279) · Top 3 eligible highlighted</p>
          </div>
          <select
            value={recSeverity}
            onChange={(e) => setRecSeverity(e.target.value)}
            className="rounded-lg border bg-[var(--rn-bg)] px-2.5 py-1 text-xs"
          >
            <option value="Critical">Critical Trauma</option>
            <option value="Severe">Severe Trauma</option>
            <option value="Moderate">Moderate Trauma</option>
            <option value="Minor">Minor Injury</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--rn-surface)] border-b text-left text-[var(--rn-muted)]">
              <tr>
                <th className="px-3 py-2.5">Rank</th>
                <th className="px-3 py-2.5">Hospital Name</th>
                <th className="px-3 py-2.5">Distance / ETA</th>
                <th className="px-3 py-2.5">Trauma</th>
                <th className="px-3 py-2.5">Beds / ICU</th>
                <th className="px-3 py-2.5">Specialists</th>
                <th className="px-3 py-2.5">Recommendation Reason</th>
                <th className="px-3 py-2.5">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {recs.map((r) => (
                <tr key={r.hospital_id} className={r.is_top_three ? 'bg-emerald-500/5' : !r.is_eligible ? 'opacity-65' : ''}>
                  <td className="px-3 py-2.5 font-mono font-bold">
                    {r.is_top_three ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Star className="h-3 w-3 fill-emerald-400" /> #{r.recommendation_rank}
                      </span>
                    ) : r.recommendation_rank ? `#${r.recommendation_rank}` : (
                      <span className="text-red-400"><AlertTriangle className="h-3.5 w-3.5" /></span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-medium">{r.name}</td>
                  <td className="px-3 py-2.5 font-mono">{r.distance_km} km / ~{Math.round(r.eta_minutes)}m</td>
                  <td className="px-3 py-2.5">{r.trauma_level}</td>
                  <td className="px-3 py-2.5 font-mono">{r.available_beds} / {r.icu_available}</td>
                  <td className="px-3 py-2.5 text-[11px] text-[var(--rn-muted)]">{r.specialists_summary}</td>
                  <td className="px-3 py-2.5 text-[11px] max-w-[260px] text-[var(--rn-muted)]">{r.recommendation_reason}</td>
                  <td className="px-3 py-2.5 text-[10px] text-[var(--rn-muted)] whitespace-nowrap">{formatRelativeTime(r.availability_updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Capacity Management Cards */}
      <div>
        <h2 className="text-sm font-semibold mb-3">Hospital Capacity Management (Click to Edit Synthetic Status)</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {hospitals.map((h) => {
            const isEdit = editing?.id === h.id;
            const current = isEdit ? editing : h;
            return (
              <div key={h.id} className="rn-card p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[var(--rn-text)] flex items-center gap-1.5">
                      <HospIcon className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      {h.name}
                    </div>
                    <div className="text-[10px] text-[var(--rn-muted)] mt-0.5">{h.trauma_level} · {h.corridor}</div>
                  </div>
                  <StatusPill status={h.ed_status} />
                </div>

                {isEdit ? (
                  <div className="space-y-2 pt-2 border-t">
                    <select
                      value={current.ed_status}
                      onChange={(e) => setEditing({ ...current, ed_status: e.target.value })}
                      className="w-full rounded-lg border bg-[var(--rn-bg)] px-2 py-1 text-xs"
                    >
                      <option value="Accepting">Accepting</option>
                      <option value="Limited">Limited</option>
                      <option value="Diverting">Diverting</option>
                      <option value="Unavailable">Unavailable</option>
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[10px] text-[var(--rn-muted)]">
                        Beds
                        <input
                          type="number"
                          min={0}
                          value={current.available_beds}
                          onChange={(e) => setEditing({ ...current, available_beds: Number(e.target.value) })}
                          className="mt-0.5 w-full rounded-lg border bg-[var(--rn-bg)] px-2 py-1 text-xs"
                        />
                      </label>
                      <label className="text-[10px] text-[var(--rn-muted)]">
                        ICU
                        <input
                          type="number"
                          min={0}
                          value={current.icu_available}
                          onChange={(e) => setEditing({ ...current, icu_available: Number(e.target.value) })}
                          className="mt-0.5 w-full rounded-lg border bg-[var(--rn-bg)] px-2 py-1 text-xs"
                        />
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleSaveCapacity(current)} className="flex-1 rounded-lg bg-emerald-600 py-1 font-semibold text-white">Save</button>
                      <button onClick={() => setEditing(null)} className="flex-1 rounded-lg border py-1">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between pt-2 border-t text-[11px]">
                    <span className="text-[var(--rn-muted)]">
                      Beds <b className="text-[var(--rn-text)] font-mono">{h.available_beds}/{h.total_beds}</b> · ICU <b className="text-[var(--rn-text)] font-mono">{h.icu_available}/{h.icu_total}</b>
                    </span>
                    <button onClick={() => setEditing(h)} className="text-cyan-400 hover:underline font-medium">Update</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
