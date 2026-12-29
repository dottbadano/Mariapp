import React from 'react';

export default function GmbLogoSvg({ width = 88, className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 260 180"
      width={width}
      height={Math.round((width * 180) / 260)}
      className={className}
      aria-label="Monogramma GMB"
      role="img"
    >
      <g
        fill="none"
        stroke="#000000"
        strokeWidth="12"
        strokeLinecap="square"
        strokeLinejoin="miter"
      >
        {/* Lettera G a sinistra */}
        <path d="M 74 68 A 34 34 0 1 0 74 114 L 74 92" />

        {/* Barra orizzontale centrale continua G -> B */}
        <line x1="52" y1="92" x2="188" y2="92" />

        {/* Elemento M/Sigma geometrico superiore */}
        <polyline points="104,92 132,64 104,36 160,36" />

        {/* Elemento curvo inferiore */}
        <path d="M 156 92 L 156 124 Q 156 150 128 150 L 104 150" />

        {/* Lettera B a destra */}
        <path d="M 188 60 L 188 124 L 220 124 A 16 16 0 0 0 220 92 L 188 92 L 216 92 A 16 16 0 0 0 216 60 Z" />
      </g>
    </svg>
  );
}
