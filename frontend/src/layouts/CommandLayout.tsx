import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Map as MapIcon,
  AlertTriangle,
  Ambulance,
  Hospital,
  Radio,
  Cpu,
  FlaskConical,
  BarChart3,
  History,
  ScrollText,
  Users,
  Settings,
  Smartphone,
  Search,
  Bell,
  Sun,
  Moon,
  Menu,
  LogOut,
  Wifi,
  WifiOff,
  ChevronLeft,
  ChevronRight,
  CheckCheck,
} from 'lucide-react';
import { ResQNovaLogo } from '@/components/ResQNovaLogo';
import { ToastContainer } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import { formatRelativeTime } from '@/services/api';

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/map', label: 'Live Emergency Map', icon: MapIcon },
  { to: '/app/incidents', label: 'Active Incidents', icon: AlertTriangle },
  { to: '/app/ambulances', label: 'Ambulances', icon: Ambulance },
  { to: '/app/hospitals', label: 'Hospitals', icon: Hospital },
  { to: '/app/relay', label: 'Emergency Relay', icon: Radio },
  { to: '/app/rider', label: 'Rider Mobile Sim', icon: Smartphone },
  { to: '/app/crash-detection', label: 'Crash Detection ML', icon: Cpu },
  { to: '/app/simulator', label: 'Accident Simulator', icon: FlaskConical },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/app/alerts', label: 'Alert History', icon: History },
  { to: '/app/audit-logs', label: 'Audit Logs', icon: ScrollText },
  { to: '/app/users', label: 'User Management', icon: Users },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export const CommandLayout: React.FC = () => {
  const {
    user,
    theme,
    toggleTheme,
    sidebarCollapsed,
    toggleSidebar,
    wsConnected,
    internetSimulated,
    notifications,
    unreadCount,
    fetchNotifications,
    markAllRead,
    globalSearch,
    setGlobalSearch,
    logout,
  } = useAppStore();

  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [istClock, setIstClock] = useState('');

  useEffect(() => {
    fetchNotifications();
    const tick = () => {
      setIstClock(
        new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date()) + ' IST'
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [fetchNotifications]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[var(--rn-bg)] text-[var(--rn-text)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r bg-[var(--rn-surface)] transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b">
          <NavLink to="/" className="overflow-hidden">
            <ResQNovaLogo
              size={32}
              showWordmark={!sidebarCollapsed}
              subtitle="Command Centre"
            />
          </NavLink>
          <button
            onClick={toggleSidebar}
            className="rounded-lg p-1 text-[var(--rn-muted)] hover:bg-slate-700/30 hover:text-[var(--rn-text)]"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={sidebarCollapsed ? label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30'
                    : 'text-[var(--rn-muted)] hover:bg-slate-700/25 hover:text-[var(--rn-text)] border border-transparent'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        {!sidebarCollapsed && (
          <div className="p-3 m-2.5 rounded-xl border border-amber-500/25 bg-amber-500/5 text-[10px] text-amber-300 leading-relaxed">
            <span className="font-semibold">DEMO PROTOTYPE:</span> Synthetic Chennai data & mock SMS/112 adapters active.
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-[var(--rn-surface)] border-r flex flex-col">
            <div className="h-16 flex items-center justify-between px-4 border-b">
              <ResQNovaLogo size={30} showWordmark subtitle="Command Centre" />
              <button onClick={() => setMobileMenuOpen(false)} className="text-[var(--rn-muted)] text-xs">Close</button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium ${
                      isActive
                        ? 'bg-blue-600/15 text-blue-400'
                        : 'text-[var(--rn-muted)] hover:bg-slate-700/25 hover:text-[var(--rn-text)]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 shrink-0 border-b bg-[var(--rn-surface)] px-4 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg border p-2 text-[var(--rn-muted)]"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="relative hidden sm:block w-56 xl:w-72">
              <Search className="h-3.5 w-3.5 text-[var(--rn-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) navigate('/app/incidents');
                }}
                placeholder="Search incidents, corridors..."
                className="w-full rounded-xl border bg-[var(--rn-bg)] pl-8 pr-3 py-1.5 text-xs text-[var(--rn-text)] placeholder:text-[var(--rn-muted)] focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Live System Pill */}
            <div className="hidden xl:flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-400">
              <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              {wsConnected ? 'Live Stream' : 'API Connected'}
            </div>

            {/* Network status */}
            <div
              className={`hidden md:flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium ${
                internetSimulated
                  ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
              }`}
            >
              {internetSimulated ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {internetSimulated ? 'Net Online' : 'Offline Sim'}
            </div>

            {/* IST Clock */}
            <div className="hidden lg:block text-[11px] font-mono tabular-nums text-[var(--rn-muted)] border rounded-lg px-2 py-1 bg-[var(--rn-bg)]">
              {istClock}
            </div>

            {/* Demo Badge */}
            <span className="hidden sm:inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-400">
              Demo Mode
            </span>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border bg-[var(--rn-card)] p-2 text-[var(--rn-muted)] hover:text-[var(--rn-text)]"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rn-card shadow-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between border-b px-3 py-2.5">
                    <span className="text-xs font-semibold">Notifications</span>
                    <button
                      onClick={() => markAllRead()}
                      className="inline-flex items-center gap-1 text-[10px] text-cyan-400 hover:underline"
                    >
                      <CheckCheck className="h-3 w-3" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y">
                    {notifications.slice(0, 10).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          setNotifOpen(false);
                          if (n.incident_id) navigate(`/app/incidents?id=${n.incident_id}`);
                        }}
                        className={`w-full text-left px-3 py-2.5 hover:bg-slate-700/20 ${!n.is_read ? 'bg-blue-500/5' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold truncate">{n.title}</span>
                          <span className="text-[9px] text-[var(--rn-muted)] shrink-0">{formatRelativeTime(n.created_at)}</span>
                        </div>
                        <p className="text-[10px] text-[var(--rn-muted)] mt-0.5 line-clamp-2">{n.message}</p>
                      </button>
                    ))}
                    {notifications.length === 0 && (
                      <div className="p-4 text-center text-xs text-[var(--rn-muted)]">No notifications yet.</div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="rounded-xl border bg-[var(--rn-card)] p-2 text-[var(--rn-muted)] hover:text-[var(--rn-text)]"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* User Profile + Logout */}
            <div className="hidden md:flex items-center gap-2 pl-2 border-l">
              <div className="text-right leading-tight">
                <div className="text-[11px] font-semibold truncate max-w-[130px]">{user?.full_name || 'Guest Operator'}</div>
                <div className="text-[9px] text-[var(--rn-muted)] uppercase">{user?.role_display || 'Demo Mode'}</div>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg border p-1.5 text-[var(--rn-muted)] hover:text-red-400 hover:border-red-500/40"
                title={user ? 'Sign out' : 'Sign in'}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Outlet */}
        <main className="flex-1 p-4 lg:p-5 overflow-x-hidden">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
};
