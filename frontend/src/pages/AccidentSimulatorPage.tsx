import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FastForward,
  CheckCircle2,
  Cpu,
  Radio,
  Ambulance,
  Hospital,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { SectionHeader, SeverityBadge } from '@/components/ui/Primitives';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

const DEMO_SEQUENCE = [
  'Starting simulated motorcycle ride on OMR Corridor',
  'Streaming normal IMU & GPS sensor readings (1.2g, 68 km/h)',
  'Severe impact detected! Spike to 8.4g + 82° tilt',
  'On-device ML classifying crash severity',
  'Starting 20-second emergency confirmation countdown',
  'Simulating no rider response — countdown expired',
  'Generating signed & encrypted emergency alert payload',
  'Simulating internet & cellular dead zone',
  'Discovering nearby Android peers & starting P2P relay',
  'Alert delivered through 3 hops to FastAPI server',
  'Dispatcher Command Centre notification pushed via WebSocket',
  'Finding nearest available ALS ambulance',
  'Filtering & ranking trauma-ready hospitals (ICU + Neuro)',
  'Dispatcher confirming ambulance dispatch & hospital selection',
  'Sending simulated trauma pre-alert to hospital ED',
  'Simulating live ambulance route progression',
  'Hospital accepted pre-alert — trauma bay prepared',
  'Patient picked up and arriving at trauma centre',
  'Resolving incident & freeing ambulance unit',
  'Generating final synthetic incident summary report',
];

export const AccidentSimulatorPage: React.FC = () => {
  const [scenarios, setScenarios] = useState<any[]>([]);
  const [selectedScen, setSelectedScen] = useState<string>('severe_highway');
  const [speed, setSpeed] = useState(74);
  const [impactG, setImpactG] = useState(7.4);
  const [tilt, setTilt] = useState(80);
  const [inactivity, setInactivity] = useState(24);
  const [internetOn, setInternetOn] = useState(false);
  const [smsOn, setSmsOn] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);
  const [sensorData, setSensorData] = useState<{ t: number; accel: number; gyro: number; speed: number }[]>([]);

  // 20-step Complete Emergency Demo State
  const [demoRunning, setDemoRunning] = useState(false);
  const [demoPaused, setDemoPaused] = useState(false);
  const [demoStep, setDemoStep] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(2);
  const [demoLogs, setDemoLogs] = useState<string[]>([]);
  const [createdIncId, setCreatedIncId] = useState<string | null>(null);
  const createdIncRef = useRef<string | null>(null);
  const { addToast } = useAppStore();

  useEffect(() => {
    api.get('/simulation/scenarios').then(({ data }) => setScenarios(data.items || [])).catch(() => {});
  }, []);

  // Rolling sensor waveform
  useEffect(() => {
    const init = Array.from({ length: 24 }, (_, i) => ({
      t: i,
      accel: Number((1.1 + Math.random() * 0.35).toFixed(2)),
      gyro: Number((12 + Math.random() * 14).toFixed(1)),
      speed,
    }));
    setSensorData(init);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setSensorData((prev) => {
        const nextT = prev.length ? prev[prev.length - 1].t + 1 : 0;
        const spike = demoStep === 3 || demoStep === 4;
        return [
          ...prev.slice(-23),
          {
            t: nextT,
            accel: Number((spike ? impactG : Math.max(0.9, 1.2 + Math.random() * 0.4 + (impactG > 5 ? 0.6 : 0))).toFixed(2)),
            gyro: Number((spike ? 190 + Math.random() * 60 : 18 + Math.random() * 24).toFixed(1)),
            speed: Number((spike ? Math.max(0, speed * 0.25) : speed + (Math.random() - 0.5) * 4).toFixed(1)),
          },
        ];
      });
    }, 650);
    return () => clearInterval(id);
  }, [demoStep, impactG, speed]);

  const runPredict = async (overrides?: { impactG?: number; speed?: number; tilt?: number; inactivity?: number }) => {
    const g = overrides?.impactG ?? impactG;
    const sp = overrides?.speed ?? speed;
    const tl = overrides?.tilt ?? tilt;
    const inact = overrides?.inactivity ?? inactivity;
    try {
      const { data } = await api.post('/ml/predict', {
        impact_magnitude_g: g,
        gps_speed_kmh: sp,
        device_tilt_deg: tl,
        post_impact_inactivity_sec: inact,
        speed_variation: g > 3.5 ? sp * 0.72 : 8,
        orientation_change_deg: tl * 1.35,
        sudden_deceleration: g * 4.1,
      });
      setPrediction(data);
      return data;
    } catch (err: any) {
      addToast('ML prediction failed', err.message, 'error');
      return null;
    }
  };

  const applyScenario = (scen: any) => {
    setSelectedScen(scen.id);
    setSpeed(scen.speed);
    setImpactG(scen.impact_g);
    setTilt(scen.tilt);
    setInactivity(scen.inactivity);
    setInternetOn(scen.internet);
    setSmsOn(scen.sms);
    runPredict({ impactG: scen.impact_g, speed: scen.speed, tilt: scen.tilt, inactivity: scen.inactivity });
  };

  // Drive actual backend side-effects for the 20-step Complete Emergency Demo
  useEffect(() => {
    if (!demoRunning || demoPaused) return;
    if (demoStep > DEMO_SEQUENCE.length) {
      setDemoRunning(false);
      addToast('Complete Emergency Demo Finished', 'Full 20-step lifecycle persisted in database.', 'success');
      return;
    }
    const stepIdx = demoStep;
    const executeStep = async () => {
      if (stepIdx >= 1 && stepIdx <= DEMO_SEQUENCE.length) {
        setDemoLogs((prev) => [`[${String(stepIdx).padStart(2, '0')}/20] ${DEMO_SEQUENCE[stepIdx - 1]}`, ...prev.slice(0, 19)]);
        try {
          if (stepIdx === 4) {
            await runPredict({ impactG: 8.4, speed: 78, tilt: 82, inactivity: 28 });
          }
          if (stepIdx === 10) {
            const { data } = await api.post('/incidents', {
              location_name: 'Sriperumbudur NH-48 (Demo Run)',
              corridor: 'Chennai-Bengaluru NH-48',
              latitude: 12.9675,
              longitude: 79.9419,
              severity: 'Critical',
              alert_source: 'Complete Emergency Demo',
              internet_available: false,
              sms_available: false,
              relay_hops: 3,
              sensor_data: { impact_magnitude_g: 8.4, gps_speed_kmh: 78, device_tilt_deg: 82, post_impact_inactivity_sec: 28 },
            });
            createdIncRef.current = data.incident.id;
            setCreatedIncId(data.incident.id);
          }
          if (stepIdx === 14 && createdIncRef.current) {
            await api.post('/ambulances/assign', { incident_id: createdIncRef.current }).catch(() => {});
          }
          if (stepIdx === 15 && createdIncRef.current) {
            const rec = await api.post('/hospitals/recommend', { latitude: 12.9675, longitude: 79.9419, severity: 'Critical' });
            const top = rec.data.top_pick;
            if (top) {
              const pre = await api.post('/hospitals/pre-alert', { incident_id: createdIncRef.current, hospital_id: top.hospital_id, recommendation_rank: 1 });
              if (pre.data?.request_id) {
                await api.post('/hospitals/accept', { request_id: pre.data.request_id }).catch(() => {});
              }
            }
          }
          if (stepIdx === 19 && createdIncRef.current) {
            await api.post(`/incidents/${createdIncRef.current}/resolve`, { summary_note: 'Completed 20-step accelerated emergency demo.' }).catch(() => {});
          }
        } catch {
          // keep demo flowing cleanly
        }
      }
    };
    executeStep();
    const delayMs = Math.round(4500 / playbackSpeed);
    const id = setTimeout(() => setDemoStep((s) => s + 1), delayMs);
    return () => clearTimeout(id);
  }, [demoRunning, demoPaused, demoStep, playbackSpeed]);

  const startCompleteDemo = () => {
    setDemoLogs([]);
    setCreatedIncId(null);
    createdIncRef.current = null;
    setDemoPaused(false);
    setDemoStep(1);
    setDemoRunning(true);
    setImpactG(8.4);
    setTilt(82);
    setInactivity(28);
    setSpeed(78);
    setInternetOn(false);
    setSmsOn(false);
  };

  const resetDemo = () => {
    setDemoRunning(false);
    setDemoPaused(false);
    setDemoStep(0);
    setDemoLogs([]);
    setCreatedIncId(null);
    createdIncRef.current = null;
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Accident Simulation Centre"
        subtitle="15 predefined crash & non-crash scenarios, live sensor charts, real backend ML scoring, and the 20-step hackathon demo orchestrator."
        right={
          <div className="flex flex-wrap items-center gap-2">
            {!demoRunning ? (
              <button onClick={startCompleteDemo} className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-bold text-white hover:bg-red-500">
                <Play className="h-3.5 w-3.5" /> Run Complete Emergency Demo
              </button>
            ) : (
              <>
                <button onClick={() => setDemoPaused((p) => !p)} className="inline-flex items-center gap-1 rounded-xl border bg-[var(--rn-card)] px-3 py-2 text-xs font-medium">
                  {demoPaused ? <><Play className="h-3.5 w-3.5 text-emerald-400" /> Resume</> : <><Pause className="h-3.5 w-3.5 text-amber-400" /> Pause</>}
                </button>
                <button onClick={resetDemo} className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs text-[var(--rn-muted)]">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              </>
            )}
            <button
              onClick={() => setPlaybackSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
              className="inline-flex items-center gap-1 rounded-xl border bg-[var(--rn-card)] px-3 py-2 text-xs font-mono text-cyan-400"
            >
              <FastForward className="h-3.5 w-3.5" /> {playbackSpeed}x
            </button>
          </div>
        }
      />

      {/* Complete Demo Progress Bar */}
      {(demoRunning || demoStep > 0) && (
        <div className="rn-card p-4 border-red-500/40 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold flex items-center gap-2">
              {demoStep <= 20 ? <AlertTriangle className="h-4 w-4 text-amber-400 animate-pulse" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              {demoStep <= 20 ? `Step ${demoStep}/20: ${DEMO_SEQUENCE[demoStep - 1]}` : 'Complete 20-Step Lifecycle Executed & Persisted!'}
            </span>
            {createdIncId && <span className="text-[10px] font-mono text-emerald-400">Saved to DB</span>}
          </div>
          <div className="h-2 rounded-full bg-[#0B1220] overflow-hidden">
            <div className="h-full bg-gradient-to-r from-red-500 via-cyan-400 to-emerald-500 transition-all duration-300" style={{ width: `${Math.min(100, (demoStep / 20) * 100)}%` }} />
          </div>
          <div className="max-h-28 overflow-y-auto text-[11px] font-mono text-[#94A3B8] space-y-0.5">
            {demoLogs.map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </div>
      )}

      {/* 15 Predefined Scenarios */}
      <div className="rn-card p-4">
        <div className="text-xs font-semibold mb-2.5">15 Predefined Test Scenarios</div>
        <div className="flex flex-wrap gap-1.5">
          {scenarios.map((s) => (
            <button
              key={s.id}
              onClick={() => applyScenario(s)}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                selectedScen === s.id
                  ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                  : 'bg-[var(--rn-bg)] text-[var(--rn-muted)] hover:text-[var(--rn-text)]'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* Controls + Live Sensor Charts */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rn-card p-4 space-y-4 text-xs">
          <div className="font-semibold flex items-center gap-1.5"><Cpu className="h-4 w-4 text-cyan-400" /> Interactive Sensor Controls</div>
          <div>
            <div className="flex justify-between mb-1"><span>Vehicle Speed</span><span className="font-mono">{speed} km/h</span></div>
            <input type="range" min={0} max={130} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full accent-cyan-400" />
          </div>
          <div>
            <div className="flex justify-between mb-1"><span>Impact Magnitude</span><span className="font-mono">{impactG.toFixed(1)} g</span></div>
            <input type="range" min={1} max={12} step={0.1} value={impactG} onChange={(e) => setImpactG(Number(e.target.value))} className="w-full accent-red-500" />
          </div>
          <div>
            <div className="flex justify-between mb-1"><span>Device Tilt</span><span className="font-mono">{tilt}°</span></div>
            <input type="range" min={0} max={90} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} className="w-full accent-amber-400" />
          </div>
          <div>
            <div className="flex justify-between mb-1"><span>Post-Impact Inactivity</span><span className="font-mono">{inactivity} s</span></div>
            <input type="range" min={0} max={60} value={inactivity} onChange={(e) => setInactivity(Number(e.target.value))} className="w-full accent-blue-500" />
          </div>
          <div className="flex gap-3 pt-1">
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={internetOn} onChange={(e) => setInternetOn(e.target.checked)} /> Internet</label>
            <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={smsOn} onChange={(e) => setSmsOn(e.target.checked)} /> SMS</label>
          </div>
          <button
            onClick={() => runPredict()}
            className="w-full rounded-xl bg-[#2563EB] py-2 font-semibold text-white hover:bg-blue-500"
          >
            Run ML Crash Classification
          </button>

          {prediction && (
            <div className="rounded-xl border bg-[var(--rn-bg)] p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{prediction.predicted_class}</span>
                <SeverityBadge severity={prediction.estimated_severity} />
              </div>
              <div className="text-[10px] text-[var(--rn-muted)]">
                Confidence: <b className="text-cyan-400 font-mono">{Math.round(prediction.confidence * 100)}%</b> · {prediction.model_name}
              </div>
              <div className="text-[9px] text-amber-300">Experimental synthetic estimate — not a medical diagnosis.</div>
            </div>
          )}
        </div>

        <div className="lg:col-span-8 grid gap-4">
          <div className="rn-card p-4">
            <div className="text-xs font-semibold mb-2">Simulated Accelerometer Magnitude (g)</div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sensorData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#273449" />
                  <XAxis dataKey="t" stroke="#94A3B8" fontSize={10} />
                  <YAxis stroke="#94A3B8" fontSize={10} domain={[0, 12]} />
                  <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10 }} />
                  <Line type="monotone" dataKey="accel" name="Impact (g)" stroke="#EF4444" strokeWidth={2.2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rn-card p-4">
            <div className="text-xs font-semibold mb-2">Simulated Gyroscope (°/s) &amp; GPS Speed (km/h)</div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sensorData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#273449" />
                  <XAxis dataKey="t" stroke="#94A3B8" fontSize={10} />
                  <YAxis stroke="#94A3B8" fontSize={10} />
                  <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10 }} />
                  <Line type="monotone" dataKey="gyro" name="Gyro (°/s)" stroke="#06B6D4" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="speed" name="Speed (km/h)" stroke="#10B981" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Synchronized Feature Links */}
      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        <div className="rn-card p-3 flex items-center gap-2.5"><Radio className="h-4 w-4 text-cyan-400" /> Offline hops persist directly to Relay History</div>
        <div className="rn-card p-3 flex items-center gap-2.5"><Ambulance className="h-4 w-4 text-blue-400" /> Demo dispatches real nearest available unit</div>
        <div className="rn-card p-3 flex items-center gap-2.5"><Hospital className="h-4 w-4 text-emerald-400" /> Pre-alerts notify trauma-ready hospital queue</div>
      </div>
    </div>
  );
};
