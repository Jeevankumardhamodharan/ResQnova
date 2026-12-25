import React, { useEffect, useState } from 'react';
import { Cpu, AlertCircle, ShieldCheck, FlaskConical } from 'lucide-react';
import { SectionHeader, SeverityBadge } from '@/components/ui/Primitives';
import { api } from '@/services/api';

export const CrashDetectionMLPage: React.FC = () => {
  const [metrics, setMetrics] = useState<any>(null);
  const [info, setInfo] = useState<any>(null);
  const [impactG, setImpactG] = useState(5.2);
  const [tilt, setTilt] = useState(65);
  const [speed, setSpeed] = useState(50);
  const [inact, setInact] = useState(14);
  const [testPred, setTestPred] = useState<any>(null);

  useEffect(() => {
    Promise.all([api.get('/ml/metrics'), api.get('/ml/info')])
      .then(([m, i]) => {
        setMetrics(m.data);
        setInfo(i.data);
      })
      .catch(() => {});
  }, []);

  const runTest = async () => {
    const { data } = await api.post('/ml/predict', {
      impact_magnitude_g: impactG,
      device_tilt_deg: tilt,
      gps_speed_kmh: speed,
      post_impact_inactivity_sec: inact,
      speed_variation: impactG * 7.5,
      orientation_change_deg: tilt * 1.4,
      sudden_deceleration: impactG * 4.2,
    });
    setTestPred(data);
  };

  const selectedModel = metrics?.models?.find((m: any) => m.model_name === metrics.selected_model);

  return (
    <div className="space-y-5">
      <SectionHeader
        title="AI Crash Detection & Evaluation Metrics"
        subtitle="Real evaluation metrics generated strictly from our reproducible synthetic IMU+GPS dataset using session-grouped train/val/test splits."
      />

      {/* Disclaimer Banner */}
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
        <div>
          <strong>Synthetic Data Disclaimer:</strong> Metrics below are computed on synthetic simulated sensor sessions — NOT real-world crash recordings. Crash severity is an experimental engineering estimate, not a validated medical diagnostic system.
        </div>
      </div>

      {/* Model Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rn-card p-4">
          <div className="text-[var(--rn-muted)] text-[10px] uppercase">Active Backend Model</div>
          <div className="text-sm font-bold text-cyan-400 mt-1">{info?.active_model || 'Loading...'}</div>
          <div className="text-[10px] text-[var(--rn-muted)] mt-1">{info?.model_loaded ? 'Loaded & active' : 'Heuristic fallback'}</div>
        </div>
        <div className="rn-card p-4">
          <div className="text-[var(--rn-muted)] text-[10px] uppercase">Total Samples / Sessions</div>
          <div className="text-xl font-bold font-mono mt-1">{metrics?.total_samples ?? '—'} / {metrics?.unique_sessions ?? '—'}</div>
          <div className="text-[10px] text-[var(--rn-muted)] mt-1">Zero session leakage split</div>
        </div>
        <div className="rn-card p-4">
          <div className="text-[var(--rn-muted)] text-[10px] uppercase">Synthetic Test Macro F1</div>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
            {selectedModel ? `${(selectedModel.test_f1_macro * 100).toFixed(1)}%` : '—'}
          </div>
          <div className="text-[10px] text-[var(--rn-muted)] mt-1">Held-out synthetic test sessions</div>
        </div>
        <div className="rn-card p-4">
          <div className="text-[var(--rn-muted)] text-[10px] uppercase">TFLite Export Status</div>
          <div className="text-sm font-bold text-amber-300 mt-1">{metrics?.tflite_exported ? 'Exported' : 'JSON Weights Ready'}</div>
          <div className="text-[10px] text-[var(--rn-muted)] mt-1">See Python 3.14 / TF note below</div>
        </div>
      </div>

      {/* Model Comparison Table */}
      <div className="rn-card overflow-x-auto">
        <div className="px-4 py-3 border-b text-xs font-semibold flex items-center gap-2"><Cpu className="h-4 w-4 text-blue-400" /> Model Comparison (Synthetic Test Set)</div>
        <table className="w-full text-xs">
          <thead className="bg-[var(--rn-surface)] border-b text-left text-[var(--rn-muted)]">
            <tr>
              <th className="px-4 py-2.5">Model</th>
              <th className="px-4 py-2.5">Val Macro F1</th>
              <th className="px-4 py-2.5">Test Accuracy</th>
              <th className="px-4 py-2.5">Test Precision</th>
              <th className="px-4 py-2.5">Test Recall</th>
              <th className="px-4 py-2.5">Test Macro F1</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(metrics?.models || []).map((m: any) => (
              <tr key={m.model_name} className={m.model_name === metrics.selected_model ? 'bg-blue-500/10' : ''}>
                <td className="px-4 py-2.5 font-semibold">
                  {m.model_name}
                  {m.model_name === metrics.selected_model && (
                    <span className="ml-2 rounded-full bg-emerald-500/20 text-emerald-300 px-2 py-0.5 text-[9px] uppercase">Selected</span>
                  )}
                </td>
                <td className="px-4 py-2.5 font-mono">{(m.val_macro_f1 * 100).toFixed(2)}%</td>
                <td className="px-4 py-2.5 font-mono">{(m.test_accuracy * 100).toFixed(2)}%</td>
                <td className="px-4 py-2.5 font-mono">{(m.test_precision_macro * 100).toFixed(2)}%</td>
                <td className="px-4 py-2.5 font-mono">{(m.test_recall_macro * 100).toFixed(2)}%</td>
                <td className="px-4 py-2.5 font-mono font-bold text-cyan-400">{(m.test_f1_macro * 100).toFixed(2)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Confusion Matrix + Interactive Feature Tester */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rn-card p-4 overflow-x-auto">
          <div className="text-xs font-semibold mb-3">Confusion Matrix — {selectedModel?.model_name}</div>
          {selectedModel?.confusion_matrix && (
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr>
                  <th className="p-2 text-left text-[var(--rn-muted)]">True \ Pred</th>
                  {metrics.classes.map((c: string) => (
                    <th key={c} className="p-2 text-center text-[var(--rn-muted)]">{c.replace('Potential ', '').replace(' Crash', '')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {selectedModel.confusion_matrix.map((row: number[], ri: number) => (
                  <tr key={ri}>
                    <td className="p-2 font-medium text-[var(--rn-muted)] whitespace-nowrap">{metrics.classes[ri].replace('Potential ', '').replace(' Crash', '')}</td>
                    {row.map((val: number, ci: number) => (
                      <td
                        key={ci}
                        className={`p-2 text-center font-mono rounded border border-[#273449] ${
                          ri === ci && val > 0 ? 'bg-emerald-500/25 text-emerald-200 font-bold' : val > 0 ? 'bg-red-500/20 text-red-300' : 'text-[#64748b]'
                        }`}
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="lg:col-span-5 rn-card p-4 space-y-3 text-xs">
          <div className="font-semibold flex items-center gap-1.5"><FlaskConical className="h-4 w-4 text-cyan-400" /> Interactive Inference Tester</div>
          <label className="block">Impact (g): <b className="font-mono">{impactG}</b><input type="range" min={1} max={12} step={0.1} value={impactG} onChange={(e) => setImpactG(Number(e.target.value))} className="w-full accent-red-500" /></label>
          <label className="block">Tilt (°): <b className="font-mono">{tilt}</b><input type="range" min={0} max={90} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} className="w-full accent-amber-400" /></label>
          <label className="block">Speed (km/h): <b className="font-mono">{speed}</b><input type="range" min={0} max={120} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-full accent-cyan-400" /></label>
          <label className="block">Inactivity (s): <b className="font-mono">{inact}</b><input type="range" min={0} max={60} value={inact} onChange={(e) => setInact(Number(e.target.value))} className="w-full accent-blue-500" /></label>
          <button onClick={runTest} className="w-full rounded-xl bg-blue-600 py-2 font-semibold text-white hover:bg-blue-500">Test Model Inference</button>
          {testPred && (
            <div className="rounded-xl border bg-[var(--rn-bg)] p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold">{testPred.predicted_class}</span>
                <SeverityBadge severity={testPred.estimated_severity} />
              </div>
              <div className="text-[10px] text-[var(--rn-muted)]">Confidence: {Math.round(testPred.confidence * 100)}% · {testPred.inference_source}</div>
            </div>
          )}
        </div>
      </div>

      {/* Limitations & Hard-Negative Stats */}
      <div className="grid md:grid-cols-2 gap-4 text-xs">
        <div className="rn-card p-4 space-y-2">
          <div className="font-semibold flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-400" /> Non-Crash Hard-Negative Test Results</div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            {Object.entries(metrics?.hard_negative_evaluation || {}).map(([scen, stats]: [string, any]) => (
              <div key={scen} className="rounded-lg border bg-[var(--rn-bg)] px-2.5 py-2 flex justify-between">
                <span className="capitalize text-[var(--rn-muted)]">{scen.replace(/_/g, ' ')}</span>
                <span className={`font-mono font-bold ${stats.false_positives > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {stats.false_positives}/{stats.total} FP
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="rn-card p-4 space-y-2">
          <div className="font-semibold">Documented Limitations &amp; Environment Note</div>
          <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--rn-muted)]">
            {(metrics?.limitations || []).map((l: string) => <li key={l}>{l}</li>)}
          </ul>
          <p className="text-[10px] text-amber-300 pt-1">{metrics?.tensorflow_status}</p>
        </div>
      </div>
    </div>
  );
};
