import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Ambulance,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Hospital,
  Lock,
  Radio,
  ShieldCheck,
  Smartphone,
  Timer,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ResQNovaLogo } from '@/components/ResQNovaLogo';

const LETHALITY_DATA = [
  { year: '2005', rate: 21.6 },
  { year: '2010', rate: 26.8 },
  { year: '2015', rate: 29.0 },
  { year: '2021', rate: 37.3 },
  { year: '2024', rate: 36.3 },
  { year: '2025', rate: 36.7 },
];

const DEMO_STEPS = [
  { id: 0, label: 'Riding', title: 'Normal ride monitoring', desc: 'On-device IMU & GPS quietly track motion at low power.' },
  { id: 1, label: 'Detect', title: 'Crash impact detected', desc: '8.4g spike + tilt + stillness scored by lightweight ML.' },
  { id: 2, label: 'Relay', title: 'Phone-to-phone offline relay', desc: 'No signal? Encrypted alert hops via nearby phones to server.' },
  { id: 3, label: 'Route', title: 'Ambulance & trauma routing', desc: 'Nearest ALS unit dispatched to a trauma-ready hospital.' },
];

const FAQS = [
  {
    q: 'Does ResQ-Nova require extra hardware on the motorcycle?',
    a: 'No. ResQ-Nova runs entirely on the rider’s existing Android smartphone using built-in accelerometer, gyroscope, and GPS sensors.',
  },
  {
    q: 'What happens if there is zero internet or cellular signal at the crash site?',
    a: 'ResQ-Nova uses a three-level fallback: (1) HTTPS/MQTT when online, (2) compact simulated SMS fallback when data is down, and (3) encrypted local queue relayed hop-by-hop via consent-based Google Nearby Connections until a peer reaches connectivity.',
  },
  {
    q: 'How are false alarms like potholes or phone drops prevented?',
    a: 'The ML pipeline is trained with hard-negative scenarios (braking, potholes, phone drops, sharp turns) plus a mandatory 20-second interactive confirmation countdown allowing the rider to tap "I Am Safe".',
  },
  {
    q: 'Does it automatically send victims to the nearest hospital?',
    a: 'No. Hospitals are first filtered by real capability rules (trauma level, ED status, ICU beds, specialists) and then ranked by estimated travel time, freshness, and capacity headroom.',
  },
  {
    q: 'Is this connected to live 112/108 emergency services right now?',
    a: 'No. This is a research and hackathon prototype. All SMS gateways, hospital capacities, patient records, and 112/108 notifications use safe mock adapters and synthetic Chennai data.',
  },
];

const TECH_STACK = [
  { name: 'Kotlin & Jetpack Compose', role: 'Native Android Rider App' },
  { name: 'TensorFlow Lite', role: 'On-Device Severity Inference' },
  { name: 'Google Nearby API', role: 'Offline P2P Emergency Relay' },
  { name: 'Python & FastAPI', role: 'Command API & WebSockets' },
  { name: 'MQTT / Mosquitto', role: 'Low-Latency Alert Broker' },
  { name: 'PostgreSQL + PostGIS', role: 'Geospatial DB (SQLite fallback)' },
  { name: 'React + TypeScript', role: 'Command Centre & Simulators' },
  { name: 'OpenStreetMap + Leaflet', role: 'Live Map & OSRM Routing' },
];

export const LandingPage: React.FC = () => {
  const [heroStage, setHeroStage] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const id = setInterval(() => {
      setHeroStage((s) => (s + 1) % 4);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen bg-[#0B1220] text-[#F8FAFC]">
      {/* Sticky Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#273449] bg-[#0B1220]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#home">
            <ResQNovaLogo size={34} showWordmark subtitle="Team Nova Minds" />
          </a>
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#94A3B8]">
            <a href="#home" className="hover:text-white transition-colors">Home</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#technology" className="hover:text-white transition-colors">Technology</a>
            <a href="#impact" className="hover:text-white transition-colors">Impact</a>
            <a href="#team" className="hover:text-white transition-colors">About Us</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-xl border border-[#273449] bg-[#172033] px-3.5 py-2 text-xs font-medium hover:border-blue-500/50 transition-colors"
            >
              Login
            </Link>
            <Link
              to="/app"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              Launch Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Hero Section */}
      <section id="home" className="relative overflow-hidden border-b border-[#273449]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
              Road Safety Hackathon 2027 · IIT Madras
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Every Second <span className="text-[#06B6D4]">Matters.</span>
            </h1>
            <h2 className="text-lg sm:text-xl font-semibold text-slate-200">
              Intelligent Emergency Response for Safer Roads.
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed max-w-xl">
              ResQ-Nova connects intelligent crash detection, offline emergency communication and trauma-ready hospital coordination to reduce emergency response delays.
            </p>
            <p className="text-xs font-medium text-cyan-400 italic">
              &ldquo;Detect the crash. Relay the alert. Route to the right trauma centre.&rdquo;
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/app/simulator"
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                Launch Live Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#architecture"
                className="inline-flex items-center gap-2 rounded-xl border border-[#273449] bg-[#172033] px-5 py-3 text-sm font-medium text-slate-200 hover:border-cyan-500/40 transition-colors"
              >
                Explore Technology
              </a>
            </div>
            <div className="pt-2 flex flex-wrap gap-4 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> No extra hardware</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Offline-first relay</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Zero paid API keys</span>
            </div>
          </div>

          {/* Interactive SVG Highway Emergency Sequence */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#273449] bg-[#111827] p-5 shadow-2xl">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="text-xs font-semibold text-slate-200">Live Lifecycle Preview (Simulated)</div>
                  <div className="text-[11px] text-[#94A3B8]">{DEMO_STEPS[heroStage].title}</div>
                </div>
                <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-blue-300">
                  Stage {heroStage + 1}/4
                </span>
              </div>

              <svg viewBox="0 0 600 260" className="w-full h-auto rounded-xl bg-[#0B1220] border border-[#273449]">
                {/* Highway Corridor */}
                <rect x="0" y="165" width="600" height="58" fill="#172033" />
                <line x1="0" y1="194" x2="600" y2="194" stroke="#334155" strokeWidth="2.5" strokeDasharray="16 12" />
                <text x="20" y="242" fill="#64748b" fontSize="11">NH-48 / OMR Highway Blackspot (Demo Corridor)</text>

                {/* Relay Arcs */}
                <path
                  d="M 135 170 Q 195 75 255 110"
                  fill="none"
                  stroke={heroStage >= 2 ? '#06B6D4' : '#273449'}
                  strokeWidth={heroStage === 2 ? '3' : '1.5'}
                  strokeDasharray="6 5"
                />
                <path
                  d="M 255 110 Q 335 45 405 110"
                  fill="none"
                  stroke={heroStage >= 2 ? '#06B6D4' : '#273449'}
                  strokeWidth={heroStage === 2 ? '3' : '1.5'}
                  strokeDasharray="6 5"
                />
                <path
                  d="M 405 110 Q 460 120 505 145"
                  fill="none"
                  stroke={heroStage >= 2 ? '#10B981' : '#273449'}
                  strokeWidth={heroStage >= 2 ? '3' : '1.5'}
                />

                {/* Motorcycle Rider Node */}
                <g transform={`translate(${heroStage === 0 ? 95 : 135}, 182)`}>
                  {heroStage === 1 && (
                    <circle r="30" fill="none" stroke="#EF4444" strokeWidth="2.5" opacity="0.65" />
                  )}
                  <circle r="15" fill={heroStage >= 1 ? '#EF4444' : '#2563EB'} stroke="#F8FAFC" strokeWidth="2" />
                  <text y="4" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">
                    {heroStage >= 1 ? 'SOS' : 'R1'}
                  </text>
                </g>

                {/* Nearby Relay Phone A & B */}
                <g transform="translate(255, 110)">
                  <rect x="-14" y="-20" width="28" height="40" rx="5" fill="#172033" stroke={heroStage >= 2 ? '#06B6D4' : '#475569'} strokeWidth="2" />
                  <text y="4" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="600">P-A</text>
                  <text y="34" textAnchor="middle" fill="#94A3B8" fontSize="9">Nearby A</text>
                </g>
                <g transform="translate(405, 110)">
                  <rect x="-14" y="-20" width="28" height="40" rx="5" fill="#172033" stroke={heroStage >= 2 ? '#10B981' : '#475569'} strokeWidth="2" />
                  <text y="4" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="600">P-B</text>
                  <text y="34" textAnchor="middle" fill="#94A3B8" fontSize="9">Connected</text>
                </g>

                {/* Ambulance Moving along Highway */}
                <g transform={`translate(${heroStage === 3 ? 285 : 460}, 182)`} style={{ transition: 'transform 1.1s ease' }}>
                  <rect x="-20" y="-12" width="40" height="24" rx="5" fill="#2563EB" stroke="#F8FAFC" strokeWidth="1.5" />
                  <text y="4" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="700">ALS</text>
                </g>

                {/* Trauma Centre Hospital */}
                <g transform="translate(525, 152)">
                  <rect x="-24" y="-28" width="48" height="44" rx="8" fill="#172033" stroke="#10B981" strokeWidth="2.5" />
                  <text y="-5" textAnchor="middle" fill="#10B981" fontSize="14" fontWeight="800">H</text>
                  <text y="8" textAnchor="middle" fill="#94A3B8" fontSize="7.5">Trauma L1</text>
                </g>
              </svg>

              {/* Stage Selector Buttons */}
              <div className="grid grid-cols-4 gap-2 mt-4">
                {DEMO_STEPS.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setHeroStage(st.id)}
                    className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors ${
                      heroStage === st.id
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                        : 'border-[#273449] bg-[#172033] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-xs text-[#94A3B8]">{DEMO_STEPS[heroStage].desc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Road Safety Problem Overview */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-red-400">The Problem</span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Crashes are getting deadlier.</h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              After a highway crash, nobody knows quickly where it happened, how severe it is, or which hospital can actually treat the victim. Those lost minutes cost lives.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl border border-[#273449] bg-[#172033] p-4">
                <div className="text-2xl font-bold text-red-400 tabular-nums">1,77,175</div>
                <div className="text-[11px] text-[#94A3B8] mt-1">Road deaths in India (2024)</div>
              </div>
              <div className="rounded-xl border border-[#273449] bg-[#172033] p-4">
                <div className="text-2xl font-bold text-amber-400 tabular-nums">36.3</div>
                <div className="text-[11px] text-[#94A3B8] mt-1">Deaths per 100 crashes (21.6 in 2005)</div>
              </div>
              <div className="rounded-xl border border-[#273449] bg-[#172033] p-4">
                <div className="text-2xl font-bold text-cyan-400 tabular-nums">~20%</div>
                <div className="text-[11px] text-[#94A3B8] mt-1">Reach care in the golden hour</div>
              </div>
              <div className="rounded-xl border border-[#273449] bg-[#172033] p-4">
                <div className="text-2xl font-bold text-slate-100 tabular-nums">37 min</div>
                <div className="text-[11px] text-[#94A3B8] mt-1">To locate a caller in a 112 drill</div>
              </div>
            </div>
            <p className="text-[10px] text-[#64748b]">
              Sources: MoRTH Road Accidents in India 2024 &amp; 2025; Oxford Human Rights Hub (2025); ThePrint (2026).
            </p>
          </div>
          <div className="lg:col-span-7 rounded-2xl border border-[#273449] bg-[#172033] p-5">
            <div className="text-xs font-semibold text-slate-200 mb-1">Deaths per 100 Crashes in India (2005–2025)</div>
            <div className="text-[11px] text-[#94A3B8] mb-4">Rising crash lethality trend cited in project presentation</div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={LETHALITY_DATA}>
                  <defs>
                    <linearGradient id="lethalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#273449" />
                  <XAxis dataKey="year" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} domain={[15, 42]} />
                  <Tooltip contentStyle={{ background: '#111827', border: '1px solid #273449', borderRadius: 10 }} />
                  <Area type="monotone" dataKey="rate" name="Deaths / 100 crashes" stroke="#EF4444" strokeWidth={2.5} fill="url(#lethalGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Emergency Response Challenges */}
      <section className="border-y border-[#273449] bg-[#111827]/60 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: AlertTriangle, title: 'Delayed Detection', text: 'Unconscious solo riders on highway stretches cannot dial 112/108 for help.' },
              { icon: WifiOff, title: 'Network Dead Zones', text: 'Poor rural or highway mobile data blocks cloud-only crash alert apps.' },
              { icon: Hospital, title: 'Wrong Hospital Trips', text: 'Sending severe trauma to a non-trauma clinic wastes precious golden-hour minutes.' },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-[#273449] bg-[#172033] p-5">
                <item.icon className="h-5 w-5 text-amber-400 mb-3" />
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="text-xs text-[#94A3B8] mt-1.5 leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Four-Stage Solution */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">Four-Stage Solution</span>
          <h2 className="text-2xl sm:text-3xl font-bold mt-2">Detect. Confirm. Relay. Route.</h2>
          <p className="text-sm text-[#94A3B8] mt-2">Offline-first lifecycle built for the critical first minutes after a crash.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { num: '01', stage: 'DETECT', icon: Cpu, desc: 'Smartphone motion sensors and on-device ML estimate impact, tilt, and post-impact stillness.', color: 'text-blue-400 border-blue-500/30 bg-blue-500/10' },
            { num: '02', stage: 'CONFIRM', icon: Timer, desc: '20-second emergency confirmation countdown. Auto-sends if the rider does not respond.', color: 'text-amber-400 border-amber-500/30 bg-amber-500/10' },
            { num: '03', stage: 'RELAY', icon: Radio, desc: 'Internet, simulated SMS fallback, and nearby phone-to-phone encrypted forwarding.', color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10' },
            { num: '04', stage: 'ROUTE', icon: Ambulance, desc: 'Ambulance dispatch coordination and capability-filtered trauma hospital selection.', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
          ].map((s) => (
            <div key={s.stage} className="rounded-2xl border border-[#273449] bg-[#172033] p-5 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div className={`h-10 w-10 rounded-xl border flex items-center justify-center ${s.color}`}>
                  <s.icon className="h-5 w-5" />
                </div>
                <span className="text-xs font-mono text-[#64748b]">{s.num}</span>
              </div>
              <h3 className="text-sm font-bold tracking-wide">{s.stage}</h3>
              <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5–8. Core Pillars Grid */}
      <section id="features" className="border-t border-[#273449] bg-[#111827]/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 grid md:grid-cols-2 gap-6">
          {[
            { icon: Smartphone, title: 'Intelligent Crash Detection', tag: 'Experimental ML', body: 'Extracts 14 IMU + GPS features (accel/gyro magnitude, tilt, deceleration, inactivity) and filters potholes, braking, and phone drops before classifying severity.' },
            { icon: WifiOff, title: 'Offline Emergency Relay', tag: 'Primary Innovation', body: 'Stores encrypted emergency alerts locally with HMAC signing, TTL, deduplication, and max hop limits — relaying via consent-based Nearby peers when signal drops.' },
            { icon: Hospital, title: 'Smart Hospital Recommendation', tag: 'Rule + Rank Engine', body: 'Filters hospitals by ED status, trauma level, ICU beds, and specialist availability first, then ranks eligible centres by ETA, capacity headroom, and report freshness.' },
            { icon: Activity, title: 'Real-Time Ambulance Coordination', tag: 'Live WebSockets', body: 'Matches the nearest available ALS/BLS ambulance, prevents concurrent double-booking, streams 8-stage status updates, and tracks ETA to the trauma centre.' },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-[#273449] bg-[#172033] p-6">
              <div className="flex items-center justify-between mb-3">
                <div className="h-9 w-9 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                  <f.icon className="h-4 w-4" />
                </div>
                <span className="rounded-full border border-[#273449] bg-[#111827] px-2.5 py-0.5 text-[10px] font-medium text-cyan-300">{f.tag}</span>
              </div>
              <h3 className="text-base font-bold">{f.title}</h3>
              <p className="text-xs text-[#94A3B8] mt-2 leading-relaxed">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 9. Interactive System Architecture */}
      <section id="architecture" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-[#273449] bg-[#172033] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">System Architecture</span>
              <h2 className="text-xl font-bold mt-1">Three-Tier Alert Delivery &amp; Trauma Coordination</h2>
            </div>
            <Link to="/app/relay" className="text-xs font-medium text-cyan-400 hover:underline inline-flex items-center gap-1">
              Open Interactive Relay Visualizer <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-center text-xs">
            {[
              { title: 'Rider Device', sub: 'Sensors + GPS + On-Device ML + 20s Confirm', icon: Smartphone, border: 'border-blue-500/40' },
              { title: '3-Level Transport', sub: 'L1 HTTPS/MQTT · L2 Mock SMS · L3 Nearby Relay', icon: Radio, border: 'border-cyan-500/40' },
              { title: 'Cloud Platform', sub: 'FastAPI + Dedup + HMAC Verify + WebSockets', icon: Zap, border: 'border-amber-500/40' },
              { title: 'Intelligence Layer', sub: 'PostGIS / SQLite + Hospital Ranker + Dispatch', icon: Lock, border: 'border-emerald-500/40' },
              { title: 'Care Outputs', sub: '112/108 Mock ERSS · Ambulance · Trauma Pre-Alert', icon: ShieldCheck, border: 'border-red-500/40' },
            ].map((node) => (
              <div key={node.title} className={`rounded-xl border ${node.border} bg-[#0B1220] p-4 flex flex-col items-center justify-center`}>
                <node.icon className="h-5 w-5 mb-2 text-slate-200" />
                <div className="font-semibold text-slate-100">{node.title}</div>
                <div className="text-[10px] text-[#94A3B8] mt-1 leading-relaxed">{node.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Expected Pilot Impact */}
      <section id="impact" className="border-y border-[#273449] bg-[#111827]/60 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Projected Impact &amp; Pilot Targets</span>
              <h2 className="text-2xl sm:text-3xl font-bold mt-1">Minutes become lives.</h2>
            </div>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[10px] font-semibold uppercase text-amber-300">
              Targets &amp; Estimates — Not Yet Measured in Field
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#273449] bg-[#172033] p-5">
              <div className="text-xs text-[#94A3B8]">Two-Wheeler Death Share (2024)</div>
              <div className="text-3xl font-bold text-red-400 mt-1 tabular-nums">46.2%</div>
              <div className="text-[10px] text-[#64748b] mt-2">Source: MoRTH 2024 (Pedestrians: 20.6%)</div>
            </div>
            <div className="rounded-xl border border-[#273449] bg-[#172033] p-5">
              <div className="text-xs text-[#94A3B8]">Pilot Target: Crash-to-Dispatch</div>
              <div className="text-3xl font-bold text-cyan-400 mt-1 tabular-nums">&le; 60s</div>
              <div className="text-[10px] text-[#64748b] mt-2">Planned 100 km corridor pilot target</div>
            </div>
            <div className="rounded-xl border border-[#273449] bg-[#172033] p-5">
              <div className="text-xs text-[#94A3B8]">Pilot Target: Golden-Hour Care</div>
              <div className="text-3xl font-bold text-emerald-400 mt-1 tabular-nums">50%+</div>
              <div className="text-[10px] text-[#64748b] mt-2">Baseline today in India: ~20%</div>
            </div>
            <div className="rounded-xl border border-[#273449] bg-[#172033] p-5">
              <div className="text-xs text-[#94A3B8]">Illustrative Potential Impact</div>
              <div className="text-3xl font-bold text-amber-400 mt-1 tabular-nums">~5,300</div>
              <div className="text-[10px] text-[#64748b] mt-2">Lives/yr at 10% cut (NITI Aayog–AIIMS, 2021)</div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. Technology Stack */}
      <section id="technology" className="mx-auto max-w-7xl px-4 sm:px-6 py-14">
        <h2 className="text-2xl font-bold mb-6">Open-Source Technology Stack</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {TECH_STACK.map((t) => (
            <div key={t.name} className="rounded-xl border border-[#273449] bg-[#172033] p-4">
              <div className="text-sm font-semibold text-slate-100">{t.name}</div>
              <div className="text-xs text-[#94A3B8] mt-1">{t.role}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 12. FAQ */}
      <section className="mx-auto max-w-4xl px-4 sm:px-6 py-12">
        <h2 className="text-2xl font-bold text-center mb-6">Frequently Asked Questions</h2>
        <div className="space-y-2.5">
          {FAQS.map((f, idx) => (
            <div key={f.q} className="rounded-xl border border-[#273449] bg-[#172033] overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-3 text-sm font-medium"
              >
                <span>{f.q}</span>
                <ChevronDown className={`h-4 w-4 text-[#94A3B8] transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === idx && (
                <div className="px-5 pb-4 text-xs text-[#94A3B8] leading-relaxed border-t border-[#273449]/60 pt-3">
                  {f.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 13. Team Nova Minds */}
      <section id="team" className="border-t border-[#273449] bg-[#111827]/60 py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">Team Nova Minds</span>
          <h2 className="text-2xl font-bold mt-2">Road Safety Hackathon 2027 · IIT Madras</h2>
          <p className="text-xs text-[#94A3B8] mt-1">Theme: Emergency Care that Saves Crash Victims</p>
          <div className="grid sm:grid-cols-2 gap-4 mt-8">
            <div className="rounded-2xl border border-[#273449] bg-[#172033] p-5">
              <div className="h-12 w-12 mx-auto rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center font-bold text-blue-300">JK</div>
              <div className="text-sm font-bold mt-3">Jeevan Kumar D</div>
              <div className="text-xs text-[#94A3B8] mt-0.5">Team Nova Minds</div>
            </div>
            <div className="rounded-2xl border border-[#273449] bg-[#172033] p-5">
              <div className="h-12 w-12 mx-auto rounded-full bg-cyan-600/20 border border-cyan-500/40 flex items-center justify-center font-bold text-cyan-300">NS</div>
              <div className="text-sm font-bold mt-3">Naveen SK</div>
              <div className="text-xs text-[#94A3B8] mt-0.5">Team Nova Minds</div>
            </div>
          </div>
        </div>
      </section>

      {/* 14. Footer */}
      <footer className="border-t border-[#273449] py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <ResQNovaLogo size={26} showWordmark subtitle="Research & Hackathon Prototype" />
          <div className="text-center sm:text-right text-[11px]">
            <div>Simulated demonstration prototype — never contacts real 112/108 services.</div>
            <div className="text-[#64748b] mt-0.5">&copy; 2027 Team Nova Minds · Road Safety Hackathon, IIT Madras</div>
          </div>
        </div>
      </footer>
    </div>
  );
};
