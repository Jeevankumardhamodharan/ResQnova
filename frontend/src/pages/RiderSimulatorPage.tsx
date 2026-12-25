import React, { useCallback, useEffect, useState } from 'react';
import { BatteryCharging, MapPin, Play, Square, ShieldAlert, Wifi, PhoneCall, CheckCircle2, AlertTriangle } from 'lucide-react';
import { SectionHeader } from '@/components/ui/Primitives';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

export const RiderSimulatorPage: React.FC = () => {
  const [riding, setRiding] = useState(true);
  const [speed, setSpeed] = useState(52);
  const [durationSec, setDurationSec] = useState(412);
  const [distanceKm, setDistanceKm] = useState(6.4);
  const [countdownActive, setCountdownActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(20);
  const [detectedSeverity, setDetectedSeverity] = useState('Severe');
  const [alertSentInfo, setAlertSentInfo] = useState<string | null>(null);
  const { addToast, internetSimulated, smsSimulated } = useAppStore();

  useEffect(() => {
    if (!riding || countdownActive) return;
    const id = setInterval(() => {
      setDurationSec((s) => s + 1);
      setDistanceKm((d) => Number((d + 0.014).toFixed(2)));
      setSpeed((sp) => Math.max(22, Math.min(78, Math.round(sp + (Math.random() - 0.5) * 6))));
    }, 1000);
    return () => clearInterval(id);
  }, [riding, countdownActive]);

  const sendSosAlert = useCallback(async (source: string) => {
    setCountdownActive(false);
    try {
      const { data } = await api.post('/incidents', {
        location_name: 'OMR IT Expressway — Sholinganallur (Rider Sim)',
        corridor: 'OMR Corridor',
        latitude: 12.9010 + (Math.random() - 0.5) * 0.01,
        longitude: 80.2279 + (Math.random() - 0.5) * 0.01,
        severity: detectedSeverity,
        alert_source: source,
        internet_available: internetSimulated,
        sms_available: smsSimulated,
        relay_hops: !internetSimulated && !smsSimulated ? 3 : 0,
        sensor_data: {
          accel_x: 42.1, accel_y: -25.6, accel_z: 11.4,
          impact_magnitude_g: detectedSeverity === 'Critical' ? 9.4 : 7.2,
          gps_speed_kmh: speed,
          device_tilt_deg: 82.0,
          post_impact_inactivity_sec: 20.0,
        },
      });
      setAlertSentInfo(`Emergency Alert Generated: ${data.incident.incident_code} (${data.incident.transmission_method})`);
      addToast('SOS Alert Transmitted', `${data.incident.incident_code} received by Command Centre.`, 'error');
    } catch (err: any) {
      addToast('Alert error', err.message, 'error');
    }
  }, [detectedSeverity, internetSimulated, smsSimulated, speed, addToast]);

  // 20-second confirmation countdown
  useEffect(() => {
    if (!countdownActive) return;
    if (secondsLeft <= 0) {
      sendSosAlert('Auto-Send (No Rider Response)');
      return;
    }
    const id = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [countdownActive, secondsLeft, sendSosAlert]);

  const triggerSimulatedCrash = (sev: string) => {
    setDetectedSeverity(sev);
    setAlertSentInfo(null);
    setSecondsLeft(20);
    setCountdownActive(true);
    // Gentle audio beep if supported
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 660;
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
    } catch {
      // audio optional
    }
  };

  const handleIAmSafe = () => {
    setCountdownActive(false);
    setAlertSentInfo('Cancelled safely by rider ("I Am Safe"). No emergency alert sent.');
    addToast('Alert Cancelled', 'False alarm logged. Returning to ride monitoring.', 'success');
  };

  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  const ringCircumference = 2 * Math.PI * 56;
  const ringOffset = ringCircumference * (1 - secondsLeft / 20);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Rider Mobile Application Simulator"
        subtitle="Browser simulator for the native Kotlin/Jetpack Compose Android Rider app. Clearly labelled simulated sensor readings."
      />

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Phone Mockup */}
        <div className="lg:col-span-5 flex justify-center">
          <div className="w-[340px] max-w-full rounded-[32px] border-4 border-[#334155] bg-[#0B1220] p-4 shadow-2xl space-y-4">
            {/* Status bar */}
            <div className="flex items-center justify-between text-[10px] text-[#94A3B8] px-1">
              <span className="font-mono">SIMULATED ANDROID</span>
              <div className="flex items-center gap-2">
                <Wifi className={`h-3 w-3 ${internetSimulated ? 'text-emerald-400' : 'text-red-400'}`} />
                <span className="inline-flex items-center gap-0.5"><BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />84%</span>
              </div>
            </div>

            {/* Protection banner */}
            <div className={`rounded-2xl border p-3 flex items-center justify-between ${riding ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-slate-700 bg-slate-800/40'}`}>
              <div>
                <div className="text-[10px] uppercase font-bold tracking-wider text-emerald-400">
                  {riding ? 'Crash Protection Active' : 'Monitoring Paused'}
                </div>
                <div className="text-[11px] text-slate-200 mt-0.5">Foreground Service Running (Sim)</div>
              </div>
              <button
                onClick={() => setRiding((r) => !r)}
                className="rounded-xl bg-[#172033] border px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
              >
                {riding ? <><Square className="h-3 w-3 text-amber-400" /> Stop</> : <><Play className="h-3 w-3 text-emerald-400" /> Start</>}
              </button>
            </div>

            {/* Speed & Metrics */}
            <div className="rounded-2xl border border-[#273449] bg-[#172033] p-5 text-center">
              <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">GPS Speed (Simulated)</div>
              <div className="text-5xl font-extrabold font-mono text-cyan-400 mt-1 tabular-nums">{riding ? speed : 0}</div>
              <div className="text-xs text-[#94A3B8]">km/h</div>
              <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-[#273449] text-xs">
                <div>
                  <div className="text-[10px] text-[#94A3B8]">Duration</div>
                  <div className="font-mono font-semibold">{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#94A3B8]">Distance</div>
                  <div className="font-mono font-semibold">{distanceKm.toFixed(2)} km</div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#273449] bg-[#111827] px-3 py-2 flex items-center gap-2 text-[11px] text-[#94A3B8]">
              <MapPin className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">12.9010°N, 80.2279°E · OMR Sholinganallur (±4m)</span>
            </div>

            {/* Giant SOS Button */}
            <button
              onClick={() => triggerSimulatedCrash('Critical')}
              className="w-full rounded-2xl bg-[#EF4444] py-4 font-bold text-sm text-white shadow-lg shadow-red-600/20 hover:bg-red-500 transition-colors flex items-center justify-center gap-2"
            >
              <PhoneCall className="h-4 w-4" />
              MANUAL SOS (DEMO)
            </button>
          </div>
        </div>

        {/* Controls & Rider Info */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rn-card p-5 space-y-3">
            <h2 className="text-sm font-semibold">Trigger Simulated Crash Confirmation (20-Second Countdown)</h2>
            <p className="text-xs text-[#94A3B8]">
              Test the full-screen confirmation prompt riders see after a detected impact. Tap &ldquo;I Am Safe&rdquo; to cancel false alarms or let the countdown expire to auto-send.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button onClick={() => triggerSimulatedCrash('Minor')} className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20">
                Simulate Minor Crash
              </button>
              <button onClick={() => triggerSimulatedCrash('Severe')} className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20">
                Simulate Severe Crash
              </button>
              <button onClick={() => triggerSimulatedCrash('Critical')} className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20">
                Simulate Critical Crash
              </button>
            </div>
            {alertSentInfo && (
              <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{alertSentInfo}</span>
              </div>
            )}
          </div>

          <div className="rn-card p-5 grid sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="text-[var(--rn-muted)] text-[10px] uppercase font-semibold">Demo Rider Profile</div>
              <div className="font-semibold mt-1">Arjun Krishnan (RDR-001)</div>
              <div className="text-[var(--rn-muted)]">TN-07-RN-1017 · Motorcycle</div>
              <div className="text-[var(--rn-muted)] mt-1">Blood Group: O+ (Restricted Demo Info)</div>
            </div>
            <div>
              <div className="text-[var(--rn-muted)] text-[10px] uppercase font-semibold">Emergency Contacts (Mock)</div>
              <div className="font-semibold mt-1">Primary Family Contact</div>
              <div className="text-[var(--rn-muted)] font-mono">+91-94440-30001 (SIMULATED SMS)</div>
              <div className="text-[10px] text-amber-300 mt-1">Consent-based location sharing &amp; nearby relay enabled.</div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen 20-Second Emergency Confirmation Overlay */}
      {countdownActive && (
        <div className="fixed inset-0 z-[100] bg-[#0B1220]/95 backdrop-blur-md flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl border-2 border-red-500/60 bg-[#172033] p-8 text-center shadow-2xl space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-red-500/20 border border-red-500/40 px-3 py-1 text-xs font-bold text-red-400">
              <AlertTriangle className="h-4 w-4 animate-pulse" />
              POSSIBLE CRASH DETECTED
            </div>
            <div className="text-sm text-slate-300">
              Estimated Severity: <strong className="text-red-400">{detectedSeverity}</strong> (Experimental)
            </div>
            <div className="text-[11px] text-[#94A3B8]">
              GPS: 12.9010°N, 80.2279°E · OMR Sholinganallur
            </div>

            {/* Animated SVG Circular Countdown */}
            <div className="relative h-36 w-36 mx-auto flex items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 132 132">
                <circle cx="66" cy="66" r="56" stroke="#273449" strokeWidth="10" fill="none" />
                <circle
                  cx="66"
                  cy="66"
                  r="56"
                  stroke="#EF4444"
                  strokeWidth="10"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.9s linear' }}
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="text-4xl font-extrabold font-mono text-white">{secondsLeft}</span>
                <span className="text-[10px] text-[#94A3B8]">seconds</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleIAmSafe}
                className="rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white hover:bg-emerald-500"
              >
                I Am Safe
              </button>
              <button
                onClick={() => sendSosAlert('Manual Send SOS Now')}
                className="rounded-2xl bg-red-600 py-3.5 text-sm font-bold text-white hover:bg-red-500 inline-flex items-center justify-center gap-1.5"
              >
                <ShieldAlert className="h-4 w-4" /> Send SOS Now
              </button>
            </div>
            <p className="text-[10px] text-[#64748b]">
              Prototype demonstration only — does not contact real 112/108 services.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
