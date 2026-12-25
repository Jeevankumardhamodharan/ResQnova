import React from 'react';
import { X, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

export const SeverityBadge: React.FC<{ severity: string; size?: 'sm' | 'md' }> = ({ severity, size = 'sm' }) => {
  const s = (severity || 'Moderate').toLowerCase();
  const styles =
    s === 'critical'
      ? 'bg-red-500/15 text-red-400 border-red-500/40'
      : s === 'severe'
      ? 'bg-orange-500/15 text-orange-400 border-orange-500/40'
      : s === 'moderate'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
      : s === 'minor'
      ? 'bg-cyan-500/15 text-cyan-400 border-cyan-500/40'
      : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold uppercase tracking-wide ${styles} ${
        size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          s === 'critical' ? 'bg-red-500 animate-pulse' : s === 'severe' ? 'bg-orange-400' : s === 'moderate' ? 'bg-amber-400' : s === 'minor' ? 'bg-cyan-400' : 'bg-emerald-400'
        }`}
      />
      {severity}
    </span>
  );
};

export const StatusPill: React.FC<{ status: string }> = ({ status }) => {
  const label = (status || '').replace(/_/g, ' ');
  const s = (status || '').toLowerCase();
  const cls =
    s === 'resolved' || s === 'accepted' || s === 'available' || s === 'delivered' || s === 'acknowledged' || s === 'completed' || s === 'accepting'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
      : s === 'alerted' || s === 'pending' || s === 'limited' || s === 'sent_mock_sms'
      ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
      : s === 'declined' || s === 'diverting' || s === 'unavailable' || s === 'failed'
      ? 'bg-red-500/15 text-red-400 border-red-500/30'
      : s === 'cancelled_safe'
      ? 'bg-slate-500/15 text-slate-400 border-slate-500/30'
      : 'bg-blue-500/15 text-blue-400 border-blue-500/30';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${cls}`}>
      {label}
    </span>
  );
};

export const KpiCard: React.FC<{
  title: string;
  value: string | number;
  subtitle: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'red' | 'green' | 'amber' | 'cyan';
  trend?: string;
}> = ({ title, value, subtitle, icon, accent = 'blue', trend }) => {
  const colorMap = {
    blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
    red: 'text-red-400 bg-red-500/10 border-red-500/20',
    green: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  }[accent];

  return (
    <div className="rn-card p-4 transition-colors hover:border-blue-500/40">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[var(--rn-muted)]">{title}</span>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg border ${colorMap}`}>
          {icon}
        </div>
      </div>
      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight tabular-nums text-[var(--rn-text)]">{value}</span>
        {trend && <span className="text-[11px] font-medium text-[var(--rn-muted)]">{trend}</span>}
      </div>
      <p className="mt-1 text-[11px] text-[var(--rn-muted)] truncate">{subtitle}</p>
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="rn-card flex flex-col items-center justify-center p-10 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-[var(--rn-text)]">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-[var(--rn-muted)]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const LoadingSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-14 rounded-xl bg-slate-800/60" />
    ))}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className={`rn-card w-full ${maxWidth} max-h-[90vh] overflow-y-auto shadow-2xl`}>
        <div className="flex items-center justify-between border-b px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[var(--rn-text)]">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--rn-muted)] hover:bg-slate-700/40 hover:text-[var(--rn-text)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useAppStore();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> :
          t.type === 'error' ? <AlertCircle className="h-4 w-4 text-red-400" /> :
          t.type === 'warning' ? <AlertTriangle className="h-4 w-4 text-amber-400" /> :
          <Info className="h-4 w-4 text-cyan-400" />;
        return (
          <div key={t.id} className="rn-card flex items-start gap-2.5 p-3 shadow-xl">
            <div className="mt-0.5 shrink-0">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[var(--rn-text)]">{t.title}</p>
              <p className="mt-0.5 text-[11px] text-[var(--rn-muted)]">{t.message}</p>
            </div>
            <button onClick={() => dismissToast(t.id)} className="text-[var(--rn-muted)] hover:text-[var(--rn-text)]">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}> = ({ title, subtitle, right }) => (
  <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
    <div>
      <h1 className="text-xl font-bold tracking-tight text-[var(--rn-text)]">{title}</h1>
      {subtitle && <p className="mt-0.5 text-xs text-[var(--rn-muted)]">{subtitle}</p>}
    </div>
    {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
  </div>
);
