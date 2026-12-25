import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Maximize2, Minimize2, Crosshair, Layers } from 'lucide-react';
import type { Ambulance, Hospital, Incident } from '@/types';
import { SeverityBadge } from './ui/Primitives';

const CHENNAI_CENTER: [number, number] = [12.95, 80.14];

function createDivIcon(color: string, label: string, pulse = false) {
  return L.divIcon({
    className: 'rn-custom-marker',
    html: `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;">
        ${pulse ? `<span style="position:absolute;inset:-4px;border-radius:9999px;background:${color};opacity:0.35;" class="animate-pulse-ring"></span>` : ''}
        <div style="width:24px;height:24px;border-radius:9999px;background:${color};border:2px solid #F8FAFC;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.45);">
          ${label}
        </div>
      </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

const MapController: React.FC<{ center: [number, number]; zoom?: number }> = ({ center, zoom = 11 }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [center, zoom, map]);
  return null;
};

interface EmergencyMapProps {
  incidents: Incident[];
  hospitals: Hospital[];
  ambulances: Ambulance[];
  selectedIncidentId?: string | null;
  onSelectIncident?: (inc: Incident) => void;
  height?: string;
}

export const EmergencyMap: React.FC<EmergencyMapProps> = ({
  incidents,
  hospitals,
  ambulances,
  selectedIncidentId,
  onSelectIncident,
  height = '470px',
}) => {
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [fullscreen, setFullscreen] = useState(false);
  const [center, setCenter] = useState<[number, number]>(CHENNAI_CENTER);
  const [showFallback, setShowFallback] = useState(false);
  const [tileErrors, setTileErrors] = useState(0);

  const filteredIncidents = useMemo(
    () =>
      incidents.filter((inc) =>
        severityFilter === 'All' ? true : inc.severity.toLowerCase() === severityFilter.toLowerCase()
      ),
    [incidents, severityFilter]
  );

  useEffect(() => {
    const sel = incidents.find((i) => i.id === selectedIncidentId);
    if (sel) {
      setCenter([sel.latitude, sel.longitude]);
    }
  }, [selectedIncidentId, incidents]);

  useEffect(() => {
    if (tileErrors >= 4) setShowFallback(true);
  }, [tileErrors]);

  // Project lat/lng onto fallback SVG viewport if offline tiles fail
  const project = (lat: number, lng: number) => {
    const minLat = 12.76, maxLat = 13.09;
    const minLng = 79.74, maxLng = 80.32;
    const x = ((lng - minLng) / (maxLng - minLng)) * 100;
    const y = ((maxLat - lat) / (maxLat - minLat)) * 100;
    return { x: Math.max(4, Math.min(96, x)), y: Math.max(6, Math.min(94, y)) };
  };

  return (
    <div
      className={`rn-card relative overflow-hidden flex flex-col ${
        fullscreen ? 'fixed inset-3 z-50 h-[calc(100vh-24px)]' : ''
      }`}
      style={fullscreen ? undefined : { height }}
    >
      {/* Floating top controls */}
      <div className="z-[400] flex flex-wrap items-center justify-between gap-2 border-b bg-[var(--rn-surface)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Critical', 'Severe', 'Moderate', 'Minor'].map((sev) => (
            <button
              key={sev}
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                severityFilter === sev
                  ? 'bg-blue-600 text-white'
                  : 'border bg-[var(--rn-card)] text-[var(--rn-muted)] hover:text-[var(--rn-text)]'
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowFallback((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border bg-[var(--rn-card)] px-2 py-1 text-[11px] text-[var(--rn-muted)] hover:text-[var(--rn-text)]"
            title="Toggle vector fallback map"
          >
            <Layers className="h-3.5 w-3.5" />
            {showFallback ? 'Leaflet Tiles' : 'Corridor Grid'}
          </button>
          <button
            onClick={() => setCenter([...CHENNAI_CENTER])}
            className="rounded-lg border bg-[var(--rn-card)] p-1.5 text-[var(--rn-muted)] hover:text-[var(--rn-text)]"
            title="Re-centre on Chennai"
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setFullscreen((f) => !f)}
            className="rounded-lg border bg-[var(--rn-card)] p-1.5 text-[var(--rn-muted)] hover:text-[var(--rn-text)]"
            title="Toggle fullscreen"
          >
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Map Body */}
      <div className="relative flex-1 min-h-0">
        {!showFallback ? (
          <MapContainer
            center={center}
            zoom={11}
            className="h-full w-full"
            scrollWheelZoom={true}
            zoomControl={true}
          >
            <MapController center={center} zoom={selectedIncidentId ? 12 : 11} />
            <TileLayer
              attribution='&copy; OpenStreetMap contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              eventHandlers={{
                tileerror: () => setTileErrors((n) => n + 1),
              }}
            />

            {/* Routing Polylines */}
            {filteredIncidents.map((inc) =>
              inc.route_coords && inc.route_coords.length > 1 ? (
                <Polyline
                  key={`route-${inc.id}`}
                  positions={inc.route_coords}
                  pathOptions={{
                    color: inc.severity === 'Critical' ? '#EF4444' : '#06B6D4',
                    weight: inc.id === selectedIncidentId ? 4.5 : 3,
                    opacity: 0.85,
                    dashArray: '8 6',
                  }}
                />
              ) : null
            )}

            {/* Hospital Markers */}
            {hospitals.map((h) => (
              <Marker
                key={`hosp-${h.id}`}
                position={[h.latitude, h.longitude]}
                icon={createDivIcon(
                  h.ed_status === 'Diverting' ? '#64748B' : '#10B981',
                  'H'
                )}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[180px]">
                    <div className="font-semibold">{h.name}</div>
                    <div className="text-slate-300">{h.trauma_level} · {h.ed_status}</div>
                    <div className="text-emerald-400">ICU: {h.icu_available}/{h.icu_total} · Beds: {h.available_beds}/{h.total_beds}</div>
                    <div className="text-[10px] text-slate-400">Synthetic demo capacity</div>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Ambulance Markers */}
            {ambulances.map((a) => (
              <Marker
                key={`amb-${a.id}`}
                position={[a.latitude, a.longitude]}
                icon={createDivIcon(
                  a.status === 'Available' ? '#2563EB' : '#06B6D4',
                  'A'
                )}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[160px]">
                    <div className="font-semibold">{a.vehicle_code} ({a.ambulance_type})</div>
                    <div className="text-slate-300">Driver: {a.driver_name}</div>
                    <div className="text-cyan-400">Status: {a.status}</div>
                    {a.eta_minutes ? <div className="text-amber-400">ETA: ~{a.eta_minutes.toFixed(0)} min</div> : null}
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Incident Markers */}
            {filteredIncidents.map((inc) => (
              <Marker
                key={`inc-${inc.id}`}
                position={[inc.latitude, inc.longitude]}
                icon={createDivIcon(
                  inc.severity === 'Critical' ? '#EF4444' : inc.severity === 'Severe' ? '#F97316' : inc.severity === 'Moderate' ? '#F59E0B' : '#06B6D4',
                  '!',
                  inc.is_active && (inc.severity === 'Critical' || inc.severity === 'Severe')
                )}
                eventHandlers={{
                  click: () => onSelectIncident?.(inc),
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1.5 min-w-[200px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{inc.incident_code}</span>
                      <SeverityBadge severity={inc.severity} />
                    </div>
                    <div className="font-medium text-slate-200">{inc.location_name}</div>
                    <div className="text-[11px] text-slate-400">{inc.transmission_method}</div>
                    <div className="text-[11px] text-cyan-400">Status: {inc.status.replace(/_/g, ' ')}</div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        ) : (
          /* Offline Vector Corridor Grid Fallback */
          <div className="relative h-full w-full bg-[#0a1324] overflow-hidden">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
              <defs>
                <pattern id="rnGrid" width="8" height="8" patternUnits="userSpaceOnUse">
                  <path d="M 8 0 L 0 0 0 8" fill="none" stroke="#1e293b" strokeWidth="0.3" />
                </pattern>
              </defs>
              <rect width="100" height="100" fill="url(#rnGrid)" />
              {/* Stylized Chennai highway corridors */}
              <path d="M 10 62 L 42 50 L 68 42 L 86 24" stroke="#334155" strokeWidth="1.2" fill="none" strokeDasharray="2 1" />
              <path d="M 82 14 L 84 52 L 80 86" stroke="#334155" strokeWidth="1.2" fill="none" />
              <path d="M 90 14 L 91 54 L 89 88" stroke="#1e3a5f" strokeWidth="1.0" fill="none" />
              <path d="M 55 82 L 66 56 L 78 32" stroke="#334155" strokeWidth="0.9" fill="none" />

              <text x="14" y="67" fill="#64748b" fontSize="2.4">NH-48 Sriperumbudur</text>
              <text x="53" y="75" fill="#64748b" fontSize="2.4">GST / Tambaram</text>
              <text x="72" y="21" fill="#64748b" fontSize="2.4">Guindy</text>
              <text x="73" y="68" fill="#64748b" fontSize="2.4">OMR</text>
              <text x="86" y="45" fill="#64748b" fontSize="2.4">ECR</text>

              {/* Route lines */}
              {filteredIncidents.map((inc) => {
                if (!inc.route_coords || inc.route_coords.length < 2) return null;
                const d = inc.route_coords
                  .map((pt, i) => {
                    const p = project(pt[0], pt[1]);
                    return `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`;
                  })
                  .join(' ');
                return <path key={`fr-${inc.id}`} d={d} stroke="#06B6D4" strokeWidth="0.6" strokeDasharray="1.5 1" fill="none" />;
              })}

              {hospitals.map((h) => {
                const p = project(h.latitude, h.longitude);
                return (
                  <g key={`fh-${h.id}`}>
                    <circle cx={p.x} cy={p.y} r="1.5" fill={h.ed_status === 'Diverting' ? '#64748B' : '#10B981'} />
                  </g>
                );
              })}
              {ambulances.map((a) => {
                const p = project(a.latitude, a.longitude);
                return <circle key={`fa-${a.id}`} cx={p.x} cy={p.y} r="1.1" fill={a.status === 'Available' ? '#2563EB' : '#06B6D4'} />;
              })}
              {filteredIncidents.map((inc) => {
                const p = project(inc.latitude, inc.longitude);
                return (
                  <g key={`fi-${inc.id}`} onClick={() => onSelectIncident?.(inc)} style={{ cursor: 'pointer' }}>
                    <circle cx={p.x} cy={p.y} r="3" fill={inc.severity === 'Critical' ? '#EF4444' : '#F59E0B'} opacity="0.3" />
                    <circle cx={p.x} cy={p.y} r="1.6" fill={inc.severity === 'Critical' ? '#EF4444' : '#F59E0B'} />
                  </g>
                );
              })}
            </svg>
            <div className="absolute top-3 left-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[10px] text-amber-300">
              Offline Vector Corridor Grid (Fallback) — Chennai Region
            </div>
          </div>
        )}

        {/* Map Legend */}
        <div className="z-[400] absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-xl border bg-[#0B1220]/90 px-3 py-1.5 text-[10px] text-slate-300 backdrop-blur-sm">
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Moderate/Severe</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Trauma Hospital</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Ambulance</span>
          <span className="inline-flex items-center gap-1"><span className="h-0.5 w-4 bg-cyan-400" /> Route</span>
        </div>
      </div>
    </div>
  );
};
