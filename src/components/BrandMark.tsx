import React from 'react';

interface BrandMarkProps {
  className?: string;
}

/**
 * Clean geometric VishPath emblem combining a medical emergency cross and route vector.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-7 h-7' }) => {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#0B1E3B" />
      <path
        d="M16 7V25M7 16H25"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M21 11L25 7M25 7H21.5M25 7V10.5"
        stroke="#EF4444"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
