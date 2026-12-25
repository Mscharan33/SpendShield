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
        <circle cx="16" cy="5.5" r="2.8" fill="#F2CA74" stroke="#FFF7ED" strokeWidth="1" />
        {/* Gullak pot rim & lid */}
        <path
          d="M11 11.2C11 9.8 13.2 9 16 9C18.8 9 21 9.8 21 11.2"
          stroke="#FFF7ED"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <rect x="10" y="10.8" width="12" height="2.6" rx="1.3" fill="#FFF7ED" />
        {/* Coin slot */}
        <rect x="13.2" y="11.6" width="5.6" height="1" rx="0.5" fill="#9E4529" />
        {/* Terracotta pot body in cream silhouette */}
        <path
          d="M11.2 13.4C7.8 15 6 18.2 6.5 21.8C7 25.3 9.7 27.6 13.4 28H18.6C22.3 27.6 25 25.3 25.5 21.8C26 18.2 24.2 15 20.8 13.4H11.2Z"
          fill="#FFF7ED"
        />
        {/* Traditional folk band accent */}
        <path
          d="M7.7 19.6L10.3 21.6L13 19.6L16 21.6L19 19.6L21.7 21.6L24.3 19.6"
          stroke="#C65D35"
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
        <rect x="10" y="10.6" width="12" height="2.6" rx="1.3" fill="#9E4529" />
        <path
          d="M11.2 13.4C7.8 15 6 18.2 6.5 21.8C7 25.3 9.7 27.6 13.4 28H18.6C22.3 27.6 25 25.3 25.5 21.8C26 18.2 24.2 15 20.8 13.4H11.2Z"
          fill="#C65D35"
        />
        <path
          d="M8.1 19.5L10.8 21.4L13.4 19.5L16 21.4L18.6 19.5L21.2 21.4L23.9 19.5"
          stroke="#FFF7ED"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="13.2" y="11.4" width="5.6" height="1" rx="0.5" fill="#FFF7ED" />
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

/** SpendShield brand mark combining a protective shield with the Gullak silhouette */
export function SpendShieldLogo({ size = 34 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center rounded-xl bg-gradient-to-br from-[#C65D35] to-[#9E4529] shadow-[0_6px_14px_-4px_rgba(158,69,41,0.45)] shrink-0"
      aria-hidden="true"
    >
      <svg viewBox="0 0 28 28" className="w-[72%] h-[72%]" fill="none">
        <path
          d="M14 2.5L23 6.2V13.2C23 18.8 19.2 23.6 14 25.5C8.8 23.6 5 18.8 5 13.2V6.2L14 2.5Z"
          stroke="#FFF7ED"
          strokeWidth="1.6"
          strokeOpacity="0.9"
        />
        {/* Gullak pot nested inside shield */}
        <circle cx="14" cy="9.2" r="1.4" fill="#F2CA74" />
        <rect x="10.8" y="11.4" width="6.4" height="1.5" rx="0.75" fill="#FFF7ED" />
        <path
          d="M11.2 13C9.2 14 8.5 16 8.8 17.8C9.1 19.4 10.6 20.6 12.6 20.8H15.4C17.4 20.6 18.9 19.4 19.2 17.8C19.5 16 18.8 14 16.8 13H11.2Z"
          fill="#FFF7ED"
        />
        <path
          d="M9.6 16.6L11.8 17.8L14 16.6L16.2 17.8L18.4 16.6"
          stroke="#C65D35"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>
    </div>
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
