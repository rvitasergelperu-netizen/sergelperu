import { useEffect, useId, useState } from 'react';
import type { CategoriaBomba, MarcaBomba } from '../types/erp.ts';

interface PumpIllustrationProps {
  categoria: CategoriaBomba;
  marca: MarcaBomba;
  esKit?: boolean;
  imagenUrl?: string;
  alt?: string;
  className?: string;
}

const BRAND_ACCENT: Record<MarcaBomba, string> = {
  Pedrollo: '#0369A1',
  Hidrostal: '#1D4ED8',
  Pentax: '#0F766E',
  Leo: '#B45309',
  Grundfos: '#1E293B',
};

export function PumpIllustration({
  categoria,
  marca,
  esKit = false,
  imagenUrl,
  alt,
  className = '',
}: PumpIllustrationProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const patternId = useId();
  const accent = BRAND_ACCENT[marca] ?? '#0369A1';
  const safeImageUrl = (() => {
    const raw = String(imagenUrl ?? '').trim();
    if (!raw) return '';
    if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
    } catch {
      return '';
    }
  })();

  useEffect(() => {
    setImgFailed(false);
  }, [safeImageUrl]);

  if (safeImageUrl && !imgFailed) {
    return (
      <div
        className={`relative flex items-center justify-center bg-slate-100 overflow-hidden select-none ${className}`}
      >
        <img
          src={safeImageUrl}
          alt={alt || `${marca} ${categoria}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center bg-slate-100/90 overflow-hidden select-none ${className}`}
    >
      {/* Subtle engineering blueprint grid */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full opacity-35"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id={patternId} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#CBD5E1" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {esKit || categoria === 'Presión Constante' ? (
        <svg viewBox="0 0 220 140" className="relative z-10 w-4/5 h-4/5 max-w-[176px] max-h-[112px]" fill="none">
          {/* Pressure Tank */}
          <rect x="42" y="26" width="58" height="82" rx="22" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M42 52 H100" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="3 3" />
          <path d="M54 108 L48 122 M88 108 L94 122" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          {/* Gauge */}
          <circle cx="114" cy="40" r="10" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <path d="M114 40 L119 35" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <path d="M100 58 H120" stroke="#0F172A" strokeWidth="2.5" />
          {/* Pump Body */}
          <rect x="120" y="64" width="60" height="36" rx="5" fill={accent} stroke="#0F172A" strokeWidth="2.5" />
          <path d="M132 72 H168 M132 82 H168 M132 92 H168" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
          <circle cx="116" cy="82" r="16" fill="#334155" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="116" cy="82" r="5" fill="#E2E8F0" />
          <rect x="112" y="54" width="8" height="14" fill="#475569" stroke="#0F172A" strokeWidth="2" />
          <rect x="36" y="122" width="148" height="6" rx="2" fill="#334155" />
        </svg>
      ) : categoria === 'Sumergibles' ? (
        <svg viewBox="0 0 220 140" className="relative z-10 w-4/5 h-4/5 max-w-[176px] max-h-[112px]" fill="none">
          {/* Vertical Submersible Cylinder */}
          <rect x="92" y="18" width="36" height="102" rx="4" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="92" y="26" width="36" height="22" fill={accent} stroke="#0F172A" strokeWidth="2" />
          {/* Intake strainer */}
          <rect x="92" y="72" width="36" height="16" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          <path d="M98 72 V88 M104 72 V88 M110 72 V88 M116 72 V88 M122 72 V88" stroke="#E2E8F0" strokeWidth="1.5" />
          {/* Discharge */}
          <rect x="103" y="8" width="14" height="12" fill="#64748B" stroke="#0F172A" strokeWidth="2" />
          {/* Cable */}
          <path d="M128 36 C152 36, 152 70, 146 112" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
          {/* Water depth lines */}
          <path d="M52 108 H82 M138 108 H168" stroke="#0284C7" strokeWidth="2" strokeDasharray="4 4" strokeLinecap="round" />
        </svg>
      ) : categoria === 'Motobombas' ? (
        <svg viewBox="0 0 220 140" className="relative z-10 w-4/5 h-4/5 max-w-[176px] max-h-[112px]" fill="none">
          {/* Tubular frame */}
          <rect x="34" y="28" width="152" height="88" rx="8" stroke="#0F172A" strokeWidth="3.5" />
          {/* Fuel tank */}
          <rect x="96" y="34" width="64" height="22" rx="4" fill={accent} stroke="#0F172A" strokeWidth="2" />
          {/* Engine block */}
          <rect x="100" y="60" width="58" height="44" rx="4" fill="#475569" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="129" cy="82" r="13" fill="#CBD5E1" stroke="#0F172A" strokeWidth="2" />
          {/* Volute */}
          <circle cx="72" cy="80" r="24" fill="#94A3B8" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="72" cy="80" r="9" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2" />
          <rect x="65" y="42" width="14" height="16" fill="#64748B" stroke="#0F172A" strokeWidth="2" />
        </svg>
      ) : categoria === 'Accesorios' ? (
        <svg viewBox="0 0 220 140" className="relative z-10 w-4/5 h-4/5 max-w-[176px] max-h-[112px]" fill="none">
          <rect x="78" y="32" width="64" height="76" rx="8" fill={accent} stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="110" cy="64" r="18" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <path d="M110 64 L120 54" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="60" y="62" width="18" height="16" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <rect x="142" y="62" width="18" height="16" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <circle cx="96" cy="94" r="4" fill="#22C55E" />
          <circle cx="110" cy="94" r="4" fill="#F59E0B" />
          <circle cx="124" cy="94" r="4" fill="#E2E8F0" />
        </svg>
      ) : (
        /* Periféricas & Centrífugas */
        <svg viewBox="0 0 220 140" className="relative z-10 w-4/5 h-4/5 max-w-[176px] max-h-[112px]" fill="none">
          {/* Motor casing with cooling fins */}
          <rect x="86" y="44" width="84" height="54" rx="6" fill={accent} stroke="#0F172A" strokeWidth="2.5" />
          <path d="M100 54 H158 M100 64 H158 M100 74 H158 M100 84 H158" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
          {/* Terminal box */}
          <rect x="112" y="30" width="32" height="14" rx="2" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
          {/* Volute / Impeller Housing */}
          <circle cx="68" cy="71" r="27" fill="#475569" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="68" cy="71" r="10" fill="#CBD5E1" stroke="#0F172A" strokeWidth="2" />
          {/* Suction & Discharge ports */}
          <rect x="32" y="63" width="12" height="16" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          <rect x="60" y="28" width="16" height="16" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
          {/* Mounting base */}
          <path d="M62 98 V112 M156 98 V112 M52 112 H168" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

interface HydraulicCurveProps {
  caudalMax: number | null;
  alturaMax: number | null;
  marca: MarcaBomba;
}

export function HydraulicCurveChart({ caudalMax, alturaMax, marca }: HydraulicCurveProps) {
  if (!caudalMax || !alturaMax) return null;
  const accent = BRAND_ACCENT[marca] ?? '#0284C7';
  const points = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => {
    const q = Math.round(caudalMax * t);
    const h = +(alturaMax * (1 - 0.72 * t * t)).toFixed(1);
    const x = 36 + t * 230;
    const y = 130 - (h / alturaMax) * 102;
    return { q, h, x, y };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-slate-700">
          Curva de Rendimiento Hidráulico (H vs Q)
        </span>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          Máx: {alturaMax} m · {caudalMax} L/min
        </span>
      </div>
      <svg viewBox="0 0 290 155" className="w-full h-36">
        {/* Axes */}
        <line x1="36" y1="20" x2="36" y2="130" stroke="#94A3B8" strokeWidth="1.2" />
        <line x1="36" y1="130" x2="274" y2="130" stroke="#94A3B8" strokeWidth="1.2" />
        {/* Horizontal grid */}
        {[0.25, 0.5, 0.75, 1].map((g) => {
          const gy = 130 - g * 102;
          return (
            <g key={g}>
              <line x1="36" y1={gy} x2="274" y2={gy} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x="30" y={gy + 3} textAnchor="end" fontSize="9" fill="#64748B" className="font-mono">
                {Math.round(alturaMax * g)}m
              </text>
            </g>
          );
        })}
        {/* Curve */}
        <path d={pathD} fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
        {points.map((p) => (
          <g key={p.q}>
            <circle cx={p.x} cy={p.y} r="3" fill="#FFFFFF" stroke={accent} strokeWidth="2" />
            <text x={p.x} y="144" textAnchor="middle" fontSize="9" fill="#64748B" className="font-mono">
              {p.q}
            </text>
          </g>
        ))}
        <text x="274" y="153" textAnchor="end" fontSize="9" fill="#475569">
          Caudal (L/min)
        </text>
      </svg>
    </div>
  );
}
