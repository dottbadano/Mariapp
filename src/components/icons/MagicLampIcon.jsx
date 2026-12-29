import React from 'react';

export default function MagicLampIcon({ size = 18, active = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`magic-lamp-svg ${active ? 'is-active' : ''}`}
      aria-hidden="true"
    >
      {/* Genio + scia di fumo che escono dal beccuccio quando attiva */}
      <g className="lamp-genie">
        {/* Scia di fumo dal beccuccio */}
        <path
          d="M22.5 16.5 C24 14.5, 20.5 13, 21.5 10.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Busto / spalle del genio */}
        <path
          d="M17.8 10.5 C17.8 8.6, 23.2 8.6, 23.2 10.5 C22.3 11.4, 18.7 11.4, 17.8 10.5 Z"
          fill="currentColor"
        />
        {/* Testa del genio */}
        <circle cx="20.5" cy="6.6" r="1.9" fill="currentColor" />
        {/* Turbante / piuma */}
        <path
          d="M18.6 5.6 C19.5 4.2, 21.5 4.2, 22.4 5.6"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <circle cx="20.5" cy="3.6" r="0.7" fill="currentColor" />
      </g>

      {/* Corpo della lampada */}
      <path
        d="M8.5 18.5 C8.5 15.8, 11.5 14.8, 15 15.2 L23 15.8 C23.6 15.8, 23.8 16.5, 23.3 16.9 L19.2 19.6 C17.5 20.7, 15.5 21.2, 13.2 21.2 C10.4 21.2, 8.5 20.1, 8.5 18.5 Z"
        fill="currentColor"
      />
      {/* Coperchio superiore */}
      <path
        d="M11.6 15.1 C12.4 13.7, 14.8 13.7, 15.6 15.1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="13.6" cy="13.1" r="0.9" fill="currentColor" />
      {/* Manico sinistro */}
      <path
        d="M9.2 16.8 C6.3 16.3, 5.2 18.2, 6.2 19.6 C7 20.6, 8.4 20.2, 9.4 19.7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Piedistallo */}
      <path
        d="M11.2 21.2 L10.2 23.2 H16.8 L15.8 21.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
