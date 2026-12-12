import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Building2,
  Camera,
  ClipboardCheck,
  Home,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { APP_CONFIG } from '../data/appConfig';
import { NAVIGATION_ROUTES } from '../data/navigationRoutes';

const MOBILE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  '/': Home,
  '/emergency': ShieldAlert,
  '/hospitals': Building2,
  '/identify': Camera,
  '/staff': ClipboardCheck,
};

/**
 * Primary application shell with a clean 3-zone desktop header
 * and thumb-friendly mobile bottom tab bar.
 */
export const MainLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Sticky Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-navy-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 rounded-md"
          >
            <BrandMark className="w-7 h-7" />
            <span>VishPath</span>
          </Link>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAVIGATION_ROUTES.map((route) => (
              <NavLink
                key={route.path}
                to={route.path}
                end={route.path === '/'}
                className={({ isActive }) =>
                  `py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-navy-900 text-navy-900 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-navy-900 hover:border-slate-300'
                  }`
                }
              >
                {route.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: 1 primary emergency action */}
          <div className="flex items-center shrink-0">
            <a
              href={`tel:${APP_CONFIG.emergencyHelpline.ambulanceNumber}`}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg bg-red-600 text-white text-xs sm:text-sm font-semibold hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 transition-colors whitespace-nowrap shrink-0"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>Call 108</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 pb-20 md:pb-12">
        <Outlet />
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="hidden md:block border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
          <div>
            <p className="font-semibold text-navy-900">{APP_CONFIG.fullTitle}</p>
            <p className="mt-1">
              Real-data-only emergency routing architecture for India. Contains zero fictional hospitals; connect official health directories or hospital staff updates for live coverage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <Link to="/emergency" className="hover:text-navy-900 underline-offset-4 hover:underline">
              Emergency Help
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/hospitals" className="hover:text-navy-900 underline-offset-4 hover:underline">
              Hospitals
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/map" className="hover:text-navy-900 underline-offset-4 hover:underline">
              OSM Map
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/identify" className="hover:text-navy-900 underline-offset-4 hover:underline">
              Identify Snake
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/staff" className="hover:text-navy-900 underline-offset-4 hover:underline">
              Staff Portal
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Navigation Bar (56px height — stays well under 15% mobile sticky cap with 56px header) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-sm border-t border-slate-200"
      >
        <div className="grid grid-cols-5 h-14">
          {NAVIGATION_ROUTES.map((route) => {
            const Icon = MOBILE_ICONS[route.path] ?? ShieldAlert;
            return (
              <NavLink
                key={route.path}
                to={route.path}
                end={route.path === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    isActive ? 'text-navy-900 font-semibold' : 'text-slate-500 hover:text-navy-800'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-5 h-5 ${isActive ? 'text-navy-900' : 'text-slate-500'}`}
                    />
                    <span className="truncate max-w-full px-1">{route.shortLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
