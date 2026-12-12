import type { NavigationRouteItem } from '../types';

/**
 * Primary 5-item navigation routes for VishPath header and mobile bottom navigation.
 */
export const NAVIGATION_ROUTES: NavigationRouteItem[] = [
  {
    path: '/',
    label: 'Home',
    shortLabel: 'Home',
    description: 'Primary emergency actions and quick navigation',
  },
  {
    path: '/emergency',
    label: 'Emergency Help',
    shortLabel: 'Emergency',
    description: 'Immediate snakebite first-aid guidance and 108/112 helplines',
  },
  {
    path: '/hospitals',
    label: 'Hospitals',
    shortLabel: 'Hospitals',
    description: 'Verified healthcare directory across Indian states and UTs',
  },
  {
    path: '/identify',
    label: 'Identify Snake',
    shortLabel: 'Identify',
    description: 'AI-assisted visual awareness from safe snake photographs',
  },
  {
    path: '/staff',
    label: 'Staff Portal',
    shortLabel: 'Staff',
    description: 'Hospital staff stock verification and official directory importer',
  },
];
