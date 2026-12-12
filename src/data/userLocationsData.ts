import type { UserLocation } from '../types';

/**
 * Real Indian city-centre geographic reference presets for quick location selection
 * alongside the complete 28 States + 8 Union Territories selector and browser GPS.
 */
export const PRESET_USER_LOCATIONS: UserLocation[] = [
  {
    label: 'Kochi, Kerala',
    state: 'Kerala',
    district: 'Ernakulam',
    city: 'Kochi',
    coordinates: { lat: 9.9312, lng: 76.2673 },
    source: 'selector',
    isReliable: true,
  },
  {
    label: 'Bhubaneswar, Odisha',
    state: 'Odisha',
    district: 'Khordha',
    city: 'Bhubaneswar',
    coordinates: { lat: 20.2961, lng: 85.8245 },
    source: 'selector',
    isReliable: true,
  },
  {
    label: 'Chennai, Tamil Nadu',
    state: 'Tamil Nadu',
    district: 'Chennai',
    city: 'Chennai',
    coordinates: { lat: 13.0827, lng: 80.2707 },
    source: 'selector',
    isReliable: true,
  },
  {
    label: 'Bengaluru, Karnataka',
    state: 'Karnataka',
    district: 'Bengaluru Urban',
    city: 'Bengaluru',
    coordinates: { lat: 12.9716, lng: 77.5946 },
    source: 'selector',
    isReliable: true,
  },
  {
    label: 'Pune, Maharashtra',
    state: 'Maharashtra',
    district: 'Pune',
    city: 'Pune',
    coordinates: { lat: 18.5204, lng: 73.8567 },
    source: 'selector',
    isReliable: true,
  },
  {
    label: 'New Delhi, Delhi',
    state: 'Delhi',
    district: 'New Delhi',
    city: 'New Delhi',
    coordinates: { lat: 28.6139, lng: 77.209 },
    source: 'selector',
    isReliable: true,
  },
  {
    label: 'Kolkata, West Bengal',
    state: 'West Bengal',
    district: 'Kolkata',
    city: 'Kolkata',
    coordinates: { lat: 22.5726, lng: 88.3639 },
    source: 'selector',
    isReliable: true,
  },
];

export const UNSET_USER_LOCATION: UserLocation = {
  label: 'Location not set (All India)',
  state: '',
  district: '',
  city: '',
  coordinates: null,
  source: 'unset',
  isReliable: false,
};

/** Start unset so VishPath never assumes a location until the user selects or allows GPS */
export const DEFAULT_USER_LOCATION: UserLocation = UNSET_USER_LOCATION;
