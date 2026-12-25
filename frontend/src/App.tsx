import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CommandLayout } from '@/layouts/CommandLayout';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { DashboardOverview } from '@/pages/DashboardOverview';
import { LiveMapPage } from '@/pages/LiveMapPage';
import { IncidentsPage } from '@/pages/IncidentsPage';
import { AmbulancesPage } from '@/pages/AmbulancesPage';
import { HospitalsPage } from '@/pages/HospitalsPage';
import { RelayVisualizerPage } from '@/pages/RelayVisualizerPage';
import { RiderSimulatorPage } from '@/pages/RiderSimulatorPage';
import { AccidentSimulatorPage } from '@/pages/AccidentSimulatorPage';
import { CrashDetectionMLPage } from '@/pages/CrashDetectionMLPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { AlertHistoryPage, AuditLogsPage, SettingsPage, UsersPage } from '@/pages/SystemPages';
import { getWsUrl } from '@/services/api';
import { useAppStore } from '@/store/useAppStore';

export const App: React.FC = () => {
  const { restoreSession, setWsConnected, fetchNotifications, addToast } = useAppStore();

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  // Global resilient WebSocket connection for real-time updates
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closedByUs = false;

    const connect = () => {
      try {
        ws = new WebSocket(getWsUrl());
        ws.onopen = () => setWsConnected(true);
        ws.onclose = () => {
          setWsConnected(false);
          if (!closedByUs) reconnectTimer = setTimeout(connect, 5000);
        };
        ws.onerror = () => setWsConnected(false);
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.type === 'notification') {
              fetchNotifications();
              addToast(msg.payload?.title || 'Notification', msg.payload?.message || '', msg.payload?.priority === 'critical' ? 'error' : 'info');
            }
          } catch {
            // ignore non-json
          }
        };
      } catch {
        setWsConnected(false);
      }
    };
    connect();
    return () => {
      closedByUs = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [setWsConnected, fetchNotifications, addToast]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route path="/app" element={<CommandLayout />}>
          <Route index element={<DashboardOverview />} />
          <Route path="map" element={<LiveMapPage />} />
          <Route path="incidents" element={<IncidentsPage />} />
          <Route path="ambulances" element={<AmbulancesPage />} />
          <Route path="hospitals" element={<HospitalsPage />} />
          <Route path="relay" element={<RelayVisualizerPage />} />
          <Route path="rider" element={<RiderSimulatorPage />} />
          <Route path="crash-detection" element={<CrashDetectionMLPage />} />
          <Route path="simulator" element={<AccidentSimulatorPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="alerts" element={<AlertHistoryPage />} />
          <Route path="audit-logs" element={<AuditLogsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
