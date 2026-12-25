import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
import { ResQNovaLogo } from '@/components/ResQNovaLogo';
import { api } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('rider');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { setAuth, addToast } = useAppStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', { full_name: fullName, email, phone, password, role });
      setAuth(data.access_token, data.user);
      addToast('Account created', `Signed in as ${data.user.role_display}`, 'success');
      navigate('/app');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#273449] bg-[#172033] p-7 shadow-2xl">
        <Link to="/" className="mb-5 inline-block">
          <ResQNovaLogo size={32} showWordmark subtitle="Create Account" />
        </Link>
        <h1 className="text-xl font-bold">Register for ResQ-Nova</h1>
        <p className="text-xs text-[#94A3B8] mt-1">Prototype environment — do not enter real sensitive medical records.</p>
        {error && <div className="mt-3 rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">{error}</div>}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="text-[11px] text-[#94A3B8]">Full Name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#273449] bg-[#0B1220] px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="text-[11px] text-[#94A3B8]">Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[#273449] bg-[#0B1220] px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="text-[11px] text-[#94A3B8]">Phone (Optional)</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-[#273449] bg-[#0B1220] px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="text-[11px] text-[#94A3B8]">Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)} className="mt-1 w-full rounded-xl border border-[#273449] bg-[#0B1220] px-3 py-2 text-xs">
              <option value="rider">Rider</option>
              <option value="dispatcher">Emergency Dispatcher</option>
              <option value="ambulance_driver">Ambulance Driver</option>
              <option value="hospital_admin">Hospital Administrator</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-[#94A3B8]">Password</label>
            <div className="relative mt-1">
              <input type={showPw ? 'text' : 'password'} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#273449] bg-[#0B1220] px-3 pr-9 py-2 text-xs" />
              <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b]">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button disabled={loading} type="submit" className="w-full rounded-xl bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-blue-500 inline-flex items-center justify-center gap-2">
            {loading ? 'Creating...' : 'Create Account'} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>
        <p className="mt-4 text-xs text-[#94A3B8]">Already have an account? <Link to="/login" className="text-cyan-400 hover:underline">Sign in</Link></p>
      </div>
    </div>
  );
};
