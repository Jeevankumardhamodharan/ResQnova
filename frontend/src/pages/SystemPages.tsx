import React, { useEffect, useState } from 'react';
import { RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { SectionHeader, SeverityBadge, StatusPill } from '@/components/ui/Primitives';
import { api, formatIST } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

export const AlertHistoryPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    api.get('/relay/alerts').then((r) => setItems(r.data.items || [])).catch(() => {});
  }, []);
  return (
    <div className="space-y-4">
      <SectionHeader title="Emergency Alert History" subtitle="Signed & verified emergency alert packets across all three communication levels." />
      <div className="rn-card overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[var(--rn-surface)] border-b text-left text-[var(--rn-muted)]">
            <tr>
              <th className="px-3 py-2.5">Alert / Packet</th>
              <th className="px-3 py-2.5">Incident</th>
              <th className="px-3 py-2.5">Severity</th>
              <th className="px-3 py-2.5">Channel</th>
              <th className="px-3 py-2.5">Hops</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">Signature</th>
              <th className="px-3 py-2.5">Time (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2 font-mono font-semibold">{a.packet_id}</td>
                <td className="px-3 py-2 font-mono">{a.incident_code}</td>
                <td className="px-3 py-2"><SeverityBadge severity={a.severity} /></td>
                <td className="px-3 py-2 text-cyan-400">{a.channel}</td>
                <td className="px-3 py-2 font-mono">{a.hop_count}</td>
                <td className="px-3 py-2"><StatusPill status={a.delivery_status} /></td>
                <td className="px-3 py-2 text-emerald-400 text-[10px]">{a.signature_verified ? 'HMAC Verified' : 'Unverified'}</td>
                <td className="px-3 py-2 text-[10px] text-[var(--rn-muted)] whitespace-nowrap">{formatIST(a.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AuditLogsPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const load = () => api.get('/system/audit-logs').then((r) => setItems(r.data.items || [])).catch(() => {});
  useEffect(() => { load(); }, []);
  return (
    <div className="space-y-4">
      <SectionHeader title="Security & Operational Audit Logs" subtitle="Immutable trail of authentication, dispatches, hospital decisions, and relay verifications." right={<button onClick={load} className="inline-flex items-center gap-1 rounded-xl border bg-[var(--rn-card)] px-3 py-1.5 text-xs"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>} />
      <div className="rn-card overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[var(--rn-surface)] border-b text-left text-[var(--rn-muted)]">
            <tr>
              <th className="px-3 py-2.5">Action</th>
              <th className="px-3 py-2.5">Actor</th>
              <th className="px-3 py-2.5">Role</th>
              <th className="px-3 py-2.5">Entity</th>
              <th className="px-3 py-2.5">Time (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2 font-mono text-cyan-400">{a.action}</td>
                <td className="px-3 py-2">{a.actor_email}</td>
                <td className="px-3 py-2"><span className="rounded bg-[var(--rn-bg)] border px-1.5 py-0.5 text-[10px]">{a.actor_role}</span></td>
                <td className="px-3 py-2 font-mono text-[10px] text-[var(--rn-muted)]">{a.entity_type}:{a.entity_id || '—'}</td>
                <td className="px-3 py-2 text-[10px] text-[var(--rn-muted)] whitespace-nowrap">{formatIST(a.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const UsersPage: React.FC = () => {
  const [riders, setRiders] = useState<any[]>([]);
  const [demoAccounts, setDemoAccounts] = useState<any[]>([]);
  useEffect(() => {
    api.get('/system/riders').then((r) => setRiders(r.data.items || [])).catch(() => {});
    api.get('/auth/demo-accounts').then((r) => setDemoAccounts(r.data.accounts || [])).catch(() => {});
  }, []);
  return (
    <div className="space-y-5">
      <SectionHeader title="User & Rider Management" subtitle="Demo RBAC accounts (disabled in production) and seeded rider profiles." />
      <div className="rn-card p-4">
        <h2 className="text-sm font-semibold mb-3">Role-Based Accounts (Demo Mode)</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {demoAccounts.map((u) => (
            <div key={u.id} className="rounded-xl border bg-[var(--rn-bg)] p-3">
              <div className="font-semibold">{u.full_name}</div>
              <div className="text-[11px] text-cyan-400 mt-0.5">{u.email}</div>
              <div className="text-[10px] text-[var(--rn-muted)] mt-1 uppercase">{u.role_display}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="rn-card overflow-x-auto">
        <div className="px-4 py-3 border-b text-xs font-semibold">Seeded Demo Riders ({riders.length})</div>
        <table className="w-full text-xs">
          <thead className="bg-[var(--rn-surface)] border-b text-left text-[var(--rn-muted)]">
            <tr>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">Vehicle</th>
              <th className="px-3 py-2">Blood Group</th>
              <th className="px-3 py-2">Consent</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {riders.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2 font-mono font-bold">{r.rider_code}</td>
                <td className="px-3 py-2">{r.full_name}</td>
                <td className="px-3 py-2 font-mono text-[11px]">{r.vehicle_number} ({r.vehicle_type})</td>
                <td className="px-3 py-2 font-mono">{r.blood_group || '—'}</td>
                <td className="px-3 py-2 text-emerald-400 text-[11px]">GPS + Nearby Relay</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { theme, toggleTheme, addToast } = useAppStore();
  const [sys, setSys] = useState<any>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    api.get('/system/status').then((r) => setSys(r.data)).catch(() => {});
  }, []);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.post('/simulation/reset-demo-data');
      addToast('Demo Data Reset', 'Seeded Chennai hospitals, ambulances, riders, and incidents restored.', 'success');
    } catch (err: any) {
      addToast('Reset failed', err.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <SectionHeader title="System Settings & Environment Status" subtitle="Configure appearance, inspect active adapters, and safely reset demo data." />
      <div className="rn-card p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold">Interface Theme</div>
            <div className="text-[var(--rn-muted)]">Switch between dark command centre and optional light mode.</div>
          </div>
          <button onClick={toggleTheme} className="rounded-xl border px-4 py-2 font-medium">
            Current: {theme === 'dark' ? 'Dark' : 'Light'} (Toggle)
          </button>
        </div>
        <div className="border-t pt-4 grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border bg-[var(--rn-bg)] p-3">
            <div className="text-[10px] text-[var(--rn-muted)]">Database Backend</div>
            <div className="font-mono font-semibold text-cyan-400 mt-0.5">{sys?.database_backend || 'sqlite'}</div>
          </div>
          <div className="rounded-xl border bg-[var(--rn-bg)] p-3">
            <div className="text-[10px] text-[var(--rn-muted)]">MQTT Broker Mode</div>
            <div className="font-mono font-semibold text-emerald-400 mt-0.5">{sys?.mqtt?.mode || 'in-process-fallback'}</div>
          </div>
          <div className="rounded-xl border bg-[var(--rn-bg)] p-3">
            <div className="text-[10px] text-[var(--rn-muted)]">Safety Guard</div>
            <div className="font-semibold text-emerald-400 mt-0.5 flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Real 112/108 Dispatch Blocked</div>
          </div>
          <div className="rounded-xl border bg-[var(--rn-bg)] p-3">
            <div className="text-[10px] text-[var(--rn-muted)]">Mock SMS Gateway</div>
            <div className="font-semibold text-amber-300 mt-0.5">{sys?.mock_sms_enabled ? 'Enabled (Simulated)' : 'Disabled'}</div>
          </div>
        </div>
        <div className="border-t pt-4 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold">Reset Demonstration Data</div>
            <div className="text-[var(--rn-muted)]">Restores fictional Chennai seed records without affecting non-demo accounts.</div>
          </div>
          <button
            disabled={resetting}
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> {resetting ? 'Resetting...' : 'Reset Demo Data'}
          </button>
        </div>
      </div>
    </div>
  );
};
