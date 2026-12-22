export function CasinoModeArt({ mode }: { mode: "ruleta" | "rifas" | "raspadito" | "racha" }) {
  if (mode === "ruleta") {
    return (
      <svg viewBox="0 0 120 90" className="pointer-events-none absolute right-2 top-2 h-20 w-24 opacity-95" aria-hidden="true">
        <defs>
          <radialGradient id="miniWheelGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FACC15" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="72" cy="45" r="38" fill="url(#miniWheelGlow)" />
        <circle cx="72" cy="45" r="28" fill="#141110" stroke="#FACC15" strokeWidth="3" />
        <path d="M72 45 L72 18 A27 27 0 0 1 95 31 Z" fill="#FF2A3C" />
        <path d="M72 45 L95 31 A27 27 0 0 1 95 59 Z" fill="#181414" />
        <path d="M72 45 L95 59 A27 27 0 0 1 72 72 Z" fill="#FACC15" />
        <path d="M72 45 L72 72 A27 27 0 0 1 49 59 Z" fill="#E11D48" />
        <path d="M72 45 L49 59 A27 27 0 0 1 49 31 Z" fill="#181414" />
        <path d="M72 45 L49 31 A27 27 0 0 1 72 18 Z" fill="#FBBF24" />
        <circle cx="72" cy="45" r="7" fill="#FACC15" stroke="#0B0908" strokeWidth="2" />
        {/* Dado blanco estilizado */}
        <rect x="26" y="48" width="22" height="22" rx="5" fill="#FAFAFA" stroke="#D97706" strokeWidth="1.5" transform="rotate(-12 37 59)" />
        <circle cx="33" cy="55" r="2" fill="#0B0908" />
        <circle cx="41" cy="63" r="2" fill="#0B0908" />
        <circle cx="37" cy="59" r="2" fill="#E11D48" />
      </svg>
    );
  }

  if (mode === "rifas") {
    return (
      <svg viewBox="0 0 120 90" className="pointer-events-none absolute right-2 top-2 h-20 w-24 opacity-95" aria-hidden="true">
        <defs>
          <linearGradient id="goldTicket" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        <g transform="rotate(-14 68 42)">
          <rect x="34" y="24" width="64" height="32" rx="6" fill="url(#goldTicket)" stroke="#FFF7CC" strokeWidth="1.5" />
          <line x1="50" y1="24" x2="50" y2="56" stroke="#78350F" strokeDasharray="3 3" strokeWidth="1.4" />
          <text x="72" y="44" textAnchor="middle" fill="#141110" fontSize="9.5" fontWeight="800" fontFamily="monospace">
            TICKET
          </text>
        </g>
        <g transform="rotate(8 74 52)">
          <rect x="44" y="34" width="62" height="30" rx="6" fill="url(#goldTicket)" stroke="#78350F" strokeWidth="1.2" opacity="0.92" />
          <text x="76" y="53" textAnchor="middle" fill="#141110" fontSize="9" fontWeight="800" fontFamily="monospace">
            RIFA
          </text>
        </g>
      </svg>
    );
  }

  if (mode === "raspadito") {
    return (
      <svg viewBox="0 0 120 90" className="pointer-events-none absolute right-2 top-2 h-20 w-24 opacity-95" aria-hidden="true">
        <rect x="46" y="16" width="54" height="36" rx="7" fill="#27272A" stroke="#FACC15" strokeWidth="1.5" transform="rotate(8 73 34)" />
        <text x="73" y="39" textAnchor="middle" fill="#FACC15" fontSize="14" transform="rotate(8 73 34)">
          ★ ★ ★
        </text>
        {/* Cofre dorado */}
        <rect x="58" y="48" width="44" height="28" rx="5" fill="#92400E" stroke="#FACC15" strokeWidth="2" />
        <line x1="58" y1="60" x2="102" y2="60" stroke="#FACC15" strokeWidth="2" />
        <rect x="76" y="55" width="8" height="10" rx="2" fill="#FACC15" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 90" className="pointer-events-none absolute right-2 top-2 h-20 w-24 opacity-95" aria-hidden="true">
      {/* Calendario + Llama */}
      <rect x="52" y="22" width="48" height="44" rx="8" fill="#FAFAFA" stroke="#E11D48" strokeWidth="2" transform="rotate(6 76 44)" />
      <rect x="52" y="22" width="48" height="12" rx="4" fill="#E11D48" transform="rotate(6 76 44)" />
      <text x="76" y="55" textAnchor="middle" fill="#0B0908" fontSize="16" fontWeight="800" fontFamily="monospace" transform="rotate(6 76 44)">
        7D
      </text>
      <circle cx="42" cy="48" r="15" fill="#FF2A3C" opacity="0.9" />
      <text x="42" y="52" textAnchor="middle" fill="#FACC15" fontSize="10" fontWeight="800" fontFamily="monospace">
        +SB
      </text>
    </svg>
  );
}
