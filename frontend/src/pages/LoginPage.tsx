import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight, ShieldAlert } from 'lucide-react';
import { ResQNovaLogo } from '@/components/ResQNovaLogo';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

const DEMO_ROLES = [
  { role: 'dispatcher', label: 'Emergency Dispatcher', email: 'dispatcher@resqnova.demo', dest: '/app' },
  { role: 'rider', label: 'Rider (Mobile Sim)', email: 'rider@resqnova.demo', dest: '/app/rider' },
  { role: 'ambulance_driver', label: 'Ambulance Driver', email: 'driver@resqnova.demo', dest: '/app/ambulances' },
  { role: 'hospital_admin', label: 'Hospital Admin', email: 'hospital@resqnova.demo', dest: '/app/hospitals' },
  { role: 'system_admin', label: 'System Administrator', email: 'admin@resqnova.demo', dest: '/app' },
];

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('dispatcher@resqnova.demo');
  const [password, setPassword] = useState('DemoPassword@2027');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { setAuth, demoLogin, addToast } = useAppStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      setAuth(data.access_token, data.user);
      addToast('Welcome back', `Signed in as ${data.user.role_display}`, 'success');
      navigate('/app');
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role: string, dest: string) => {
    setError('');
    setLoading(true);
    try {
      await demoLogin(role);
      navigate(dest);
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 rounded-2xl border border-[#273449] bg-[#111827] overflow-hidden shadow-2xl">
        {/* Left: Standard login */}
        <div className="p-7 sm:p-9 flex flex-col justify-center">
          <Link to="/" className="mb-6 inline-block">
            <ResQNovaLogo size={34} showWordmark subtitle="Emergency Response" />
          </Link>
          <h1 className="text-xl font-bold">Sign in to Command Portal</h1>
          <p className="text-xs text-[#94A3B8] mt-1">Role-based JWT authentication protecting emergency operations.</p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Email Address</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#273449] bg-[#0B1220] pl-9 pr-3 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Password</label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-[#273449] bg-[#0B1220] pl-9 pr-9 py-2.5 text-xs focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>
          <p className="mt-4 text-xs text-[#94A3B8]">
            Need an account?{' '}
            <Link to="/register" className="text-cyan-400 hover:underline">Register here</Link>
          </p>
        </div>

        {/* Right: Development-only 1-click demo login */}
        <div className="p-7 sm:p-9 bg-[#172033] border-t md:border-t-0 md:border-l border-[#273449] flex flex-col justify-center">
          <span className="inline-flex w-fit items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
            Dev-Only Demo Access
          </span>
          <h2 className="text-base font-bold mt-3">One-Click Role Exploration</h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            Designed for hackathon judges. Disabled automatically when <code className="text-cyan-300">APP_ENV=production</code>.
          </p>
          <div className="mt-4 space-y-2">
            {DEMO_ROLES.map((d) => (
              <button
                key={d.role}
                disabled={loading}
                onClick={() => handleDemo(d.role, d.dest)}
                className="w-full rounded-xl border border-[#273449] bg-[#0B1220] px-4 py-2.5 text-left hover:border-cyan-500/50 transition-colors flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-100">{d.label}</div>
                  <div className="text-[10px] text-[#64748b]">{d.email}</div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-cyan-400" />
              </button>
            ))}
          </div>
          <p className="mt-4 text-[10px] text-[#64748b]">
            Demo password for manual login: <code className="text-slate-300">DemoPassword@2027</code>
          </p>
        </div>
      </div>
    </div>
  );
};
