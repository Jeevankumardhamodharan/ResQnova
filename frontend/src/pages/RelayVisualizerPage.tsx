import React, { useCallback, useEffect, useState } from 'react';
import {
  Wifi,
  WifiOff,
  Smartphone,
  Server,
  ShieldCheck,
  Plus,
  Minus,
  RotateCcw,
  Send,
  Signal,
  Radio,
} from 'lucide-react';
import { SectionHeader, StatusPill } from '@/components/ui/Primitives';
import { api, formatIST } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

export const RelayVisualizerPage: React.FC = () => {
  const [internetOn, setInternetOn] = useState(false);
  const [cellularOn, setCellularOn] = useState(false);
  const [nearbyOn, setNearbyOn] = useState(true);
  const [relayPeers, setRelayPeers] = useState(['Nearby Device A', 'Nearby Device B', 'Connected Device C']);
  const [activeHop, setActiveHop] = useState<number>(-1);
  const [lastResult, setLastResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [sending, setSending] = useState(false);
  const { setNetworkSim, addToast } = useAppStore();

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/relay/history?limit=25');
      setHistory(data.items || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    setNetworkSim(internetOn, cellularOn);
  }, [internetOn, cellularOn, setNetworkSim]);

  const nodes = internetOn
    ? ['Accident Device', 'Emergency Server', 'Dispatcher Dashboard']
    : cellularOn
    ? ['Accident Device', 'Mock SMS Gateway (112)', 'Emergency Server', 'Dispatcher Dashboard']
    : nearbyOn && relayPeers.length > 0
    ? ['Accident Device', ...relayPeers, 'Emergency Server', 'Dispatcher Dashboard']
    : ['Accident Device (Queued Locally)'];

  const handleTransmit = async () => {
    setSending(true);
    setActiveHop(0);
    try {
      const chain = internetOn
        ? ['Accident Device', 'Emergency Server']
        : cellularOn
        ? ['Accident Device', 'Mock SMS Gateway (112)', 'Emergency Server']
        : ['Accident Device', ...relayPeers, 'Emergency Server'];

      // Animate hop-by-hop visually
      for (let i = 0; i < nodes.length; i++) {
        setActiveHop(i);
        await new Promise((r) => setTimeout(r, 520));
      }

      if (!internetOn && !cellularOn && (!nearbyOn || relayPeers.length === 0)) {
        addToast('Queued Offline', 'No network or nearby peers. Encrypted packet stored locally awaiting connectivity.', 'warning');
        setLastResult({
          channel: 'Offline Local Queue (Pending Sync)',
          hop_count: 0,
          delivery_status: 'queued',
          packet_id: `PKT-Q-${Math.floor(1000 + Math.random() * 8999)}`,
        });
      } else {
        const { data } = await api.post('/relay/submit', {
          latitude: 12.9010,
          longitude: 80.2279,
          severity: 'Severe',
          internet_available: internetOn,
          sms_available: cellularOn,
          relay_chain: chain,
          max_hops: 5,
          ttl_seconds: 3600,
        });
        setLastResult(data);
        addToast('Relay Delivery Complete', `${data.packet_id} via ${data.channel}`, 'success');
        await loadHistory();
      }
    } catch (err: any) {
      addToast('Transmission failed', err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const addPeer = () => {
    if (relayPeers.length >= 4) return;
    const label = `Nearby Device ${String.fromCharCode(65 + relayPeers.length)}`;
    setRelayPeers([...relayPeers, label]);
  };
  const removePeer = () => {
    if (relayPeers.length <= 1) return;
    setRelayPeers(relayPeers.slice(0, -1));
  };

  const restoreAll = () => {
    setInternetOn(true);
    setCellularOn(true);
    setNearbyOn(true);
    setActiveHop(-1);
  };

  const resetSim = () => {
    setInternetOn(false);
    setCellularOn(false);
    setNearbyOn(true);
    setRelayPeers(['Nearby Device A', 'Nearby Device B', 'Connected Device C']);
    setActiveHop(-1);
    setLastResult(null);
  };

  const levelLabel = internetOn
    ? { level: 'LEVEL 1', title: 'Internet Available (FastAPI / MQTT)', color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' }
    : cellularOn
    ? { level: 'LEVEL 2', title: 'SMS Fallback (Simulated 112 Gateway)', color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' }
    : { level: 'LEVEL 3', title: 'Complete Dead Zone — Nearby P2P Relay', color: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10' };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Offline-First Emergency Relay Visualizer"
        subtitle="Primary innovation: 3-level resilient alert forwarding with encrypted envelopes, HMAC signing, deduplication, and hop limits. Browser visualization is a simulation."
        right={
          <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase ${levelLabel.color}`}>
            {levelLabel.level}: {levelLabel.title}
          </span>
        }
      />

      {/* Interactive Controls */}
      <div className="rn-card p-4 flex flex-wrap items-center gap-2.5">
        <button
          onClick={() => setInternetOn((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
            internetOn ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300' : 'bg-red-600/15 border-red-500/40 text-red-300'
          }`}
        >
          {internetOn ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          Internet: {internetOn ? 'ON' : 'OFF'}
        </button>
        <button
          onClick={() => setCellularOn((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
            cellularOn ? 'bg-amber-600/20 border-amber-500/40 text-amber-300' : 'bg-red-600/15 border-red-500/40 text-red-300'
          }`}
        >
          <Signal className="h-3.5 w-3.5" />
          Cellular / SMS: {cellularOn ? 'ON' : 'OFF'}
        </button>
        <button
          onClick={() => setNearbyOn((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
            nearbyOn ? 'bg-cyan-600/20 border-cyan-500/40 text-cyan-300' : 'bg-slate-700/30 border-slate-600 text-slate-400'
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          Nearby Peers: {nearbyOn ? 'ON' : 'OFF'}
        </button>
        <button onClick={addPeer} className="inline-flex items-center gap-1 rounded-xl border bg-[var(--rn-bg)] px-2.5 py-2 text-xs hover:border-cyan-500/50">
          <Plus className="h-3.5 w-3.5" /> Add Relay
        </button>
        <button onClick={removePeer} className="inline-flex items-center gap-1 rounded-xl border bg-[var(--rn-bg)] px-2.5 py-2 text-xs hover:border-red-500/50">
          <Minus className="h-3.5 w-3.5" /> Remove Relay
        </button>
        <div className="flex-1" />
        <button onClick={restoreAll} className="rounded-xl border px-3 py-2 text-xs text-emerald-400 hover:bg-emerald-500/10">Restore Connectivity</button>
        <button onClick={resetSim} className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs text-[var(--rn-muted)] hover:text-white">
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
        <button
          disabled={sending}
          onClick={handleTransmit}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? 'Relaying Packet...' : 'Transmit Alert Packet'}
        </button>
      </div>

      {/* Animated Relay Topology Canvas */}
      <div className="rn-card p-6 bg-[#0B1220]">
        <div className="flex items-center justify-between mb-6 text-xs">
          <span className="font-semibold text-slate-200">Live Hop-by-Hop Packet Path (Simulated)</span>
          <span className="text-[11px] text-[#94A3B8]">Max Hops: 5 · TTL: 3600s · Encryption: Fernet AES · Signature: HMAC-SHA256</span>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-4 py-4">
          {nodes.map((node, idx) => {
            const isActive = activeHop === idx;
            const isPassed = activeHop > idx;
            const isServer = node.includes('Server');
            const isDisp = node.includes('Dispatcher');
            const Icon = isServer ? Server : isDisp ? ShieldCheck : Smartphone;
            return (
              <React.Fragment key={node + idx}>
                <div className="flex flex-col items-center min-w-[110px] flex-1">
                  <div
                    className={`relative h-16 w-16 rounded-2xl border-2 flex items-center justify-center transition-all duration-300 ${
                      isActive
                        ? 'border-cyan-400 bg-cyan-500/20 scale-110 shadow-lg shadow-cyan-500/20'
                        : isPassed
                        ? 'border-emerald-500 bg-emerald-500/15'
                        : idx === 0
                        ? 'border-red-500/70 bg-red-500/10'
                        : 'border-[#273449] bg-[#172033]'
                    }`}
                  >
                    {isActive && <span className="absolute -inset-1.5 rounded-2xl border border-cyan-400 animate-ping opacity-60" />}
                    <Icon className={`h-6 w-6 ${isActive ? 'text-cyan-300' : isPassed ? 'text-emerald-400' : idx === 0 ? 'text-red-400' : 'text-slate-300'}`} />
                  </div>
                  <div className="mt-2.5 text-[11px] font-semibold text-center text-slate-200">{node}</div>
                  <div className="text-[10px] text-[#64748b]">
                    {isActive ? 'Packet Here' : isPassed ? 'Verified ✓' : idx === 0 ? 'Origin' : `Hop ${idx}`}
                  </div>
                </div>
                {idx < nodes.length - 1 && (
                  <div className="hidden lg:flex flex-col items-center flex-1 max-w-[80px]">
                    <div
                      className={`h-1 w-full rounded-full transition-colors duration-300 ${
                        activeHop > idx ? 'bg-emerald-500' : activeHop === idx ? 'bg-cyan-400 animate-pulse' : 'bg-[#273449]'
                      }`}
                    />
                    <span className="text-[9px] text-[#64748b] mt-1 font-mono">
                      {internetOn ? 'TLS' : cellularOn ? 'SMS' : 'P2P'}
                    </span>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Last Packet Cryptographic Envelope */}
        {lastResult && (
          <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div><span className="text-[#94A3B8] block text-[10px]">Packet ID</span><span className="font-mono font-bold text-emerald-300">{lastResult.packet_id}</span></div>
            <div><span className="text-[#94A3B8] block text-[10px]">Channel</span><span className="font-medium">{lastResult.channel}</span></div>
            <div><span className="text-[#94A3B8] block text-[10px]">Hops / Status</span><span className="font-mono">{lastResult.hop_count} hop(s) · {lastResult.delivery_status}</span></div>
            <div><span className="text-[#94A3B8] block text-[10px]">HMAC-SHA256</span><span className="font-mono text-[10px] text-cyan-300">{lastResult.signature_hmac || 'Queued locally'}</span></div>
          </div>
        )}
      </div>

      {/* Relay Event Log */}
      <div className="rn-card overflow-x-auto">
        <div className="px-4 py-3 border-b text-xs font-semibold">Stored Relay Event History</div>
        <table className="w-full text-[11px]">
          <thead className="bg-[var(--rn-surface)] border-b text-left text-[var(--rn-muted)]">
            <tr>
              <th className="px-3 py-2">Packet</th>
              <th className="px-3 py-2">From → To</th>
              <th className="px-3 py-2">Hop</th>
              <th className="px-3 py-2">Transport</th>
              <th className="px-3 py-2">Latency</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Time (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {history.map((e) => (
              <tr key={e.id}>
                <td className="px-3 py-2 font-mono font-bold">{e.packet_id}</td>
                <td className="px-3 py-2">{e.from_node} → {e.to_node}</td>
                <td className="px-3 py-2 font-mono">#{e.hop_number}</td>
                <td className="px-3 py-2 text-cyan-400">{e.transport}</td>
                <td className="px-3 py-2 font-mono">{e.latency_ms} ms</td>
                <td className="px-3 py-2"><StatusPill status={e.status} /></td>
                <td className="px-3 py-2 text-[var(--rn-muted)] whitespace-nowrap">{formatIST(e.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
