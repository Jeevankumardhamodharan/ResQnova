import { create } from 'zustand';
import { api } from '@/services/api';
import type { User, NotificationItem } from '@/types';

interface ToastItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

interface AppState {
  user: User | null;
  token: string | null;
  theme: 'dark' | 'light';
  sidebarCollapsed: boolean;
  wsConnected: boolean;
  internetSimulated: boolean;
  smsSimulated: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastItem[];
  globalSearch: string;

  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  setWsConnected: (connected: boolean) => void;
  setNetworkSim: (internet: boolean, sms: boolean) => void;
  setGlobalSearch: (q: string) => void;

  setAuth: (token: string, user: User) => void;
  logout: () => void;
  restoreSession: () => Promise<void>;
  demoLogin: (role: string) => Promise<User>;

  fetchNotifications: () => Promise<void>;
  markAllRead: () => Promise<void>;
  addToast: (title: string, message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
}

const storedTheme = (localStorage.getItem('rn_theme') as 'dark' | 'light') || 'dark';
if (storedTheme === 'dark') {
  document.documentElement.classList.add('dark');
} else {
  document.documentElement.classList.remove('dark');
}

export const useAppStore = create<AppState>((set, get) => ({
  user: (() => {
    try {
      const raw = localStorage.getItem('rn_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })(),
  token: localStorage.getItem('rn_access_token'),
  theme: storedTheme,
  sidebarCollapsed: false,
  wsConnected: false,
  internetSimulated: true,
  smsSimulated: true,
  notifications: [],
  unreadCount: 0,
  toasts: [],
  globalSearch: '',

  setTheme: (theme) => {
    localStorage.setItem('rn_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    set({ theme });
  },
  toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setWsConnected: (wsConnected) => set({ wsConnected }),
  setNetworkSim: (internetSimulated, smsSimulated) => set({ internetSimulated, smsSimulated }),
  setGlobalSearch: (globalSearch) => set({ globalSearch }),

  setAuth: (token, user) => {
    localStorage.setItem('rn_access_token', token);
    localStorage.setItem('rn_user', JSON.stringify(user));
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem('rn_access_token');
    localStorage.removeItem('rn_user');
    set({ token: null, user: null });
  },
  restoreSession: async () => {
    const token = localStorage.getItem('rn_access_token');
    if (!token) return;
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data.user, token });
      localStorage.setItem('rn_user', JSON.stringify(data.user));
    } catch {
      get().logout();
    }
  },
  demoLogin: async (role) => {
    const { data } = await api.post('/auth/demo-login', { role });
    get().setAuth(data.access_token, data.user);
    get().addToast('Signed in (Demo Mode)', `Active role: ${data.user.role_display}`, 'success');
    return data.user;
  },

  fetchNotifications: async () => {
    try {
      const { data } = await api.get('/system/notifications');
      set({ notifications: data.items || [], unreadCount: data.unread_count || 0 });
    } catch {
      // silent fallback
    }
  },
  markAllRead: async () => {
    try {
      await api.post('/system/notifications/read', { mark_all: true });
      set((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, is_read: true })),
        unreadCount: 0,
      }));
    } catch {
      // ignore
    }
  },
  addToast: (title, message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, title, message, type }] }));
    setTimeout(() => get().dismissToast(id), 4500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
