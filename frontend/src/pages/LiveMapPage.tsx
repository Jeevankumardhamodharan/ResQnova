import React, { useEffect, useState } from 'react';
import { EmergencyMap } from '@/components/EmergencyMap';
import { SectionHeader, SeverityBadge, StatusPill } from '@/components/ui/Primitives';
import { api } from '@/services/api';
import type { Ambulance, Hospital, Incident } from '@/types';

export const LiveMapPage: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [hospitals, setHospitals] = useState<HospType[]>([]);
  const [ambulances, setAmbulances] = useState<Ambulance[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  type HospType = Hospital;

  useEffect(() => {
    const load = async () => {
      const [i, h, a] = await Promise.all([
        api.get('/incidents?active_only=true'),
        api.get('/hospitals'),
        api.get('/ambulances'),
      ]);
      setIncidents(i.data.items || []);
      setHospitals(h.data.items || []);
      setAmbulances(a.data.items || []);
    };
    load();
    const id = setInterval(load, 8000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Live Emergency Map"
        subtitle="Real-time geospatial view across Chennai corridors (OpenStreetMap + Leaflet with offline vector corridor fallback)"
      />
      <div className="grid xl:grid-cols-12 gap-4">
        <div className="xl:col-span-9">
          <EmergencyMap
            incidents={incidents}
            hospitals={hospitals}
            ambulances={ambulances}
            selectedIncidentId={selectedId}
            onSelectIncident={(inc) => setSelectedId(inc.id)}
            height="640px"
          />
        </div>
        <div className="xl:col-span-3 rn-card p-3.5 h-[640px] flex flex-col">
          <div className="text-xs font-semibold mb-2">Active Incidents ({incidents.length})</div>
          <div className="flex-1 overflow-y-auto space-y-2">
            {incidents.map((inc) => (
              <button
                key={inc.id}
                onClick={() => setSelectedId(inc.id)}
                className={`w-full text-left rounded-xl border p-2.5 transition-colors ${
                  selectedId === inc.id ? 'border-blue-500 bg-blue-600/10' : 'bg-[var(--rn-bg)] hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-mono font-bold">{inc.incident_code}</span>
                  <SeverityBadge severity={inc.severity} />
                </div>
                <div className="text-[11px] mt-1 truncate">{inc.location_name}</div>
                <div className="mt-1.5"><StatusPill status={inc.status} /></div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
