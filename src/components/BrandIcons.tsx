import React from 'react';

/** Crisp traditional terracotta Gullak pot vector icon for nav & brand marks */
export function GullakIcon({
  className = 'w-6 h-6',
  variant = 'outline',
}: {
  className?: string;
  variant?: 'outline' | 'filled' | 'cream';
}) {
  if (variant === 'cream') {
    return (
      <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        {/* Subtle floating gold coin */}
        <circle cx="16" cy="5.5" r="2.8" fill="#F2CA74" stroke="#F2F5FF" strokeWidth="1" />
        {/* Gullak pot rim & lid */}
        <path
          d="M11 11.2C11 9.8 13.2 9 16 9C18.8 9 21 9.8 21 11.2"
          stroke="#F2F5FF"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <rect x="10" y="10.8" width="12" height="2.6" rx="1.3" fill="#F2F5FF" />
        {/* Coin slot */}
        <rect x="13.2" y="11.6" width="5.6" height="1" rx="0.5" fill="#1E3FB8" />
        {/* Terracotta pot body in cream silhouette */}
        <path
          d="M11.2 13.4C7.8 15 6 18.2 6.5 21.8C7 25.3 9.7 27.6 13.4 28H18.6C22.3 27.6 25 25.3 25.5 21.8C26 18.2 24.2 15 20.8 13.4H11.2Z"
          fill="#F2F5FF"
        />
        {/* Traditional folk band accent */}
        <path
          d="M7.7 19.6L10.3 21.6L13 19.6L16 21.6L19 19.6L21.7 21.6L24.3 19.6"
          stroke="#2F5BEA"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="10.3" cy="18.2" r="0.8" fill="#D8A64E" />
        <circle cx="16" cy="18.2" r="0.8" fill="#D8A64E" />
        <circle cx="21.7" cy="18.2" r="0.8" fill="#D8A64E" />
      </svg>
    );
  }

  if (variant === 'filled') {
    return (
      <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        <circle cx="16" cy="5.5" r="2.8" fill="#D8A64E" />
        <rect x="10" y="10.6" width="12" height="2.6" rx="1.3" fill="#1E3FB8" />
        <path
          d="M11.2 13.4C7.8 15 6 18.2 6.5 21.8C7 25.3 9.7 27.6 13.4 28H18.6C22.3 27.6 25 25.3 25.5 21.8C26 18.2 24.2 15 20.8 13.4H11.2Z"
          fill="#2F5BEA"
        />
        <path
          d="M8.1 19.5L10.8 21.4L13.4 19.5L16 21.4L18.6 19.5L21.2 21.4L23.9 19.5"
          stroke="#F2F5FF"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="13.2" y="11.4" width="5.6" height="1" rx="0.5" fill="#F2F5FF" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="4.2" r="1.8" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8.5 8.5H15.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path
        d="M8.6 9.8C6.1 11 4.8 13.5 5.2 16.2C5.6 18.8 7.5 20.5 10.2 20.8H13.8C16.5 20.5 18.4 18.8 18.8 16.2C19.2 13.5 17.9 11 15.4 9.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.6 15.2L9.3 16.7L12 15.2L14.7 16.7L17.4 15.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** App mark: a white gullak (clay savings pot) with a gold coin, on cobalt blue. */
export function SpendShieldLogo({ size = 34 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28) }}
      className="relative flex items-center justify-center bg-[#2F5BEA] shrink-0"
      aria-hidden="true"
    >
      <svg viewBox="9 6 102 102" className="w-[86%] h-[86%]" fill="none">
        <circle cx="60" cy="62" r="50" fill="#4673EE" />
        <path d="M46 48H74C90 55 96 69 93 83C90 97 78 104 66 105H54C42 104 30 97 27 83C24 69 30 55 46 48Z" fill="#FFFFFF" />
        <path d="M46 48H55C42 57 36 70 38 85C39.5 94 44 100 51 104C39 102 29 95 27 83C24 69 30 55 46 48Z" fill="#E6ECFE" />
        <path d="M30 75C44 82 76 82 90 75" stroke="#B7C7F8" strokeWidth="3" strokeLinecap="round" />
        <path d="M32 88C46 94 74 94 88 88" stroke="#CCD8FA" strokeWidth="2" strokeLinecap="round" />
        <path d="M44 36C44 31 50 28 60 28C70 28 76 31 76 36V42H44V36Z" fill="#142B85" />
        <rect x="40" y="39" width="40" height="9" rx="4.5" fill="#0F2272" />
        <rect x="52" y="42" width="16" height="3" rx="1.5" fill="#050E36" />
        <circle cx="60" cy="18" r="9" fill="#F5A524" stroke="#C98100" strokeWidth="1.6" />
        <circle cx="60" cy="18" r="5.4" stroke="#FFD580" strokeWidth="1.3" />
      </svg>
    </div>
  );
}

/** Flat illustration of a gullak (clay savings pot). */
export function GullakArt({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <circle cx="60" cy="62" r="50" fill="#E4EAFE" />
      <path d="M44 36C44 31 50 28 60 28C70 28 76 31 76 36V42H44V36Z" fill="#1E3FB8" />
      <rect x="40" y="39" width="40" height="9" rx="4.5" fill="#142B85" />
      <path d="M46 48H74C90 55 96 69 93 83C90 97 78 104 66 105H54C42 104 30 97 27 83C24 69 30 55 46 48Z" fill="#2F5BEA" />
      <path d="M46 48H55C42 57 36 70 38 85C39.5 94 44 100 51 104C39 102 29 95 27 83C24 69 30 55 46 48Z" fill="#4A72F0" opacity="0.75" />
      <path d="M30 75C44 82 76 82 90 75" stroke="#F2F5FF" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 88C46 94 74 94 88 88" stroke="#F2F5FF" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <rect x="52" y="42" width="16" height="3" rx="1.5" fill="#0B1B5C" />
    </svg>
  );
}

/** Subtle terracotta coin SVG used for the Gullak deposit animation */
export function GoldCoinIcon({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <circle cx="18" cy="18" r="16" fill="url(#coinGrad)" stroke="#A77A28" strokeWidth="1.5" />
      <circle cx="18" cy="18" r="12" stroke="#FFF4D2" strokeWidth="1" strokeDasharray="2 2" />
      <text
        x="18"
        y="23"
        textAnchor="middle"
        fill="#6B4B12"
        fontSize="15"
        fontWeight="700"
        fontFamily="Inter, sans-serif"
      >
        ₹
      </text>
      <defs>
        <linearGradient id="coinGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F5D582" />
          <stop offset="0.55" stopColor="#D8A64E" />
          <stop offset="1" stopColor="#B8842E" />
        </linearGradient>
      </defs>
    </svg>
  );
}
