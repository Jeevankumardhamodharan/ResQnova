import React, { useCallback, useEffect, useState } from 'react';
import { Ambulance as AmbIcon, Navigation, CheckCircle2, Phone, MapPin, ShieldCheck } from 'lucide-react';
import { SectionHeader, StatusPill, KpiCard } from '@/components/ui/Primitives';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';
import type { Ambulance } from '@/types';

const WORKFLOW = [
  'Available',
  'Assigned',
  'En Route',
  'Reached Accident Location',
  'Patient Picked Up',
  'En Route to Hospital',
  'Reached Hospital',
  'Completed',
];

export const AmbulancesPage: React.FC = () => {
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [selectedDriverAmbId, setSelectedDriverAmbId] = useState<string | null>(null);
  const { addToast } = useAppStore();

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/ambulances');
      const items: Ambulance[] = data.items || [];
      setAmbulances(items);
      if (!selectedDriverAmbId) {
        const busy = items.find((a) => a.active_incident_id) || items[0];
        if (busy) setSelectedDriverAmbId(busy.id);
      }
    } catch (err: any) {
      addToast('Failed to load ambulances', err.message, 'error');
    }
  }, [addToast, selectedDriverAmbId]);

  useEffect(() => {
    load();
  }, [load]);

  const driverAmb = ambulances.find((a) => a.id === selectedDriverAmbId);

  const handleAdvanceStatus = async (amb: Ambulance, nextStatus: string) => {
    try {
      await api.patch(`/ambulances/${amb.id}/status`, { status: nextStatus });
      addToast('Status Updated', `${amb.vehicle_code} → ${nextStatus}`, 'success');
      await load();
    } catch (err: any) {
      addToast('Update failed', err.message, 'error');
    }
  };

  const handleSimulateStepMove = async (amb: Ambulance) => {
    if (!amb.route_coords || amb.route_coords.length < 2) return;
    const mid = amb.route_coords[Math.floor(amb.route_coords.length / 2)];
    try {
      await api.patch(`/ambulances/${amb.id}/location`, { latitude: mid[0], longitude: mid[1] });
      addToast('GPS Updated', `${amb.vehicle_code} moved along route corridor`, 'info');
      await load();
    } catch (err: any) {
      addToast('Move failed', err.message, 'error');
    }
  };

  const avail = ambulances.filter((a) => a.status === 'Available').length;
  const active = ambulances.filter((a) => a.active_incident_id).length;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Ambulance Dispatch & Driver Console"
        subtitle="Track fleet status across Chennai stations, prevent concurrent double-booking, and operate the mobile driver workflow."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard title="Total Fleet" value={ambulances.length} subtitle="ALS, BLS & Trauma Vans" icon={<AmbIcon className="h-4 w-4" />} accent="blue" />
        <KpiCard title="Available Units" value={avail} subtitle="Standby at stations" icon={<CheckCircle2 className="h-4 w-4" />} accent="green" />
        <KpiCard title="Active Dispatches" value={active} subtitle="Assigned to incidents" icon={<Navigation className="h-4 w-4" />} accent="cyan" />
        <KpiCard title="Concurrency Guard" value="Enabled" subtitle="Blocks double assignment" icon={<ShieldCheck className="h-4 w-4" />} accent="amber" />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Fleet Table */}
        <div className="lg:col-span-8 rn-card overflow-x-auto">
          <div className="px-4 py-3 border-b text-xs font-semibold">Registered Fleet (Fictional Demo Units)</div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-[var(--rn-muted)] bg-[var(--rn-surface)]">
                <th className="px-3 py-2.5">Unit</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Driver</th>
                <th className="px-3 py-2.5">Station</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Active Incident</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {ambulances.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => setSelectedDriverAmbId(a.id)}
                  className={`cursor-pointer hover:bg-slate-700/20 ${selectedDriverAmbId === a.id ? 'bg-blue-600/10' : ''}`}
                >
                  <td className="px-3 py-2.5 font-mono font-bold">{a.vehicle_code}</td>
                  <td className="px-3 py-2.5">{a.ambulance_type}</td>
                  <td className="px-3 py-2.5">
                    <div>{a.driver_name}</div>
                    <div className="text-[10px] text-[var(--rn-muted)]">{a.registration_number}</div>
                  </td>
                  <td className="px-3 py-2.5 text-[var(--rn-muted)]">{a.station_name}</td>
                  <td className="px-3 py-2.5"><StatusPill status={a.status} /></td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-cyan-400">
                    {a.active_incident_code || '—'}
                    {a.eta_minutes ? <span className="ml-1 text-amber-400">({Math.round(a.eta_minutes)}m)</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile-Optimized Ambulance Driver Dashboard */}
        <div className="lg:col-span-4">
          <div className="rn-card border-2 border-blue-500/30 p-4 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-semibold">Driver Mobile View</div>
                <div className="text-base font-bold">{driverAmb?.vehicle_code || 'Select Unit'}</div>
              </div>
              {driverAmb && <StatusPill status={driverAmb.status} />}
            </div>

            {driverAmb && (
              <>
                <div className="rounded-xl border bg-[var(--rn-bg)] p-3 text-xs space-y-1.5">
                  <div className="flex items-center justify-between"><span className="text-[var(--rn-muted)]">Driver</span><span className="font-medium">{driverAmb.driver_name}</span></div>
                  <div className="flex items-center justify-between"><span className="text-[var(--rn-muted)]">Contact</span><span className="inline-flex items-center gap-1 font-mono text-[11px]"><Phone className="h-3 w-3" />{driverAmb.driver_phone}</span></div>
                  <div className="flex items-center justify-between"><span className="text-[var(--rn-muted)]">GPS</span><span className="inline-flex items-center gap-1 font-mono text-[11px]"><MapPin className="h-3 w-3" />{driverAmb.latitude.toFixed(4)}, {driverAmb.longitude.toFixed(4)}</span></div>
                  <div className="pt-1 flex flex-wrap gap-1">
                    {driverAmb.equipment_list.map((eq) => (
                      <span key={eq} className="rounded bg-[var(--rn-card)] border px-1.5 py-0.5 text-[10px] text-[var(--rn-muted)]">{eq}</span>
                    ))}
                  </div>
                </div>

                {driverAmb.active_incident_code ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs space-y-1">
                    <div className="font-semibold text-amber-300">Active Mission: {driverAmb.active_incident_code}</div>
                    <div className="text-[11px] text-slate-200">{driverAmb.active_incident_location}</div>
                    <div className="text-[11px] text-cyan-300">Remaining: {driverAmb.distance_km ?? '—'} km · ETA ~{driverAmb.eta_minutes ? Math.round(driverAmb.eta_minutes) : '—'} min</div>
                    <button
                      onClick={() => handleSimulateStepMove(driverAmb)}
                      className="mt-2 w-full rounded-lg bg-cyan-600 py-1.5 text-[11px] font-semibold text-white hover:bg-cyan-500"
                    >
                      Simulate GPS Progress Along Route
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl border bg-[var(--rn-bg)] p-3 text-xs text-[var(--rn-muted)] text-center">
                    Unit standing by at {driverAmb.station_name}.
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--rn-muted)]">8-Stage Status Workflow</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {WORKFLOW.map((stage) => {
                      const isCurrent = driverAmb.status === stage;
                      return (
                        <button
                          key={stage}
                          onClick={() => handleAdvanceStatus(driverAmb, stage)}
                          className={`rounded-lg border px-3 py-2 text-left text-[11px] font-medium transition-colors ${
                            isCurrent
                              ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                              : 'bg-[var(--rn-bg)] text-[var(--rn-muted)] hover:text-[var(--rn-text)] hover:border-slate-500'
                          }`}
                        >
                          {isCurrent ? '● ' : '○ '}{stage}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
