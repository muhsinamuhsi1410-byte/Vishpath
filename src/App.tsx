import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { EmergencyHelpPage } from './pages/EmergencyHelpPage';
import { HomePage } from './pages/HomePage';
import { HospitalDetailPage } from './pages/HospitalDetailPage';
import { HospitalFinderPage } from './pages/HospitalFinderPage';
import { MapRoutingPage } from './pages/MapRoutingPage';
import { SnakeIdentificationPage } from './pages/SnakeIdentificationPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/emergency" element={<EmergencyHelpPage />} />
          <Route path="/hospitals" element={<HospitalFinderPage />} />
          <Route path="/hospitals/:hospitalId" element={<HospitalDetailPage />} />
          <Route path="/map" element={<MapRoutingPage />} />
          <Route path="/identify" element={<SnakeIdentificationPage />} />
          <Route path="/photo-guide" element={<Navigate to="/identify" replace />} />
          <Route path="/staff" element={<StaffDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
