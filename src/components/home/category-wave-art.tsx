import { Cpu, Gamepad2, Layers, MonitorPlay } from "lucide-react";

function detectTheme(name: string, index: number): "gaming" | "streaming" | "ai" {
  const lower = name.toLowerCase();
  if (lower.includes("gam") || lower.includes("jueg") || lower.includes("free")) return "gaming";
  if (lower.includes("stream") || lower.includes("net") || lower.includes("video")) return "streaming";
  if (lower.includes("ia") || lower.includes("ai") || lower.includes("prog") || lower.includes("soft")) return "ai";
  return (["gaming", "streaming", "ai"] as const)[index % 3];
}

export function CategoryIcon({ name, index }: { name: string; index: number }) {
  const theme = detectTheme(name, index);
  const Icon =
    theme === "gaming"
      ? Gamepad2
      : theme === "streaming"
        ? MonitorPlay
        : theme === "ai"
          ? Cpu
          : Layers;

  return (
    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FFB72B]/35 bg-[rgba(255,45,85,0.12)] shadow-[0_0_20px_rgba(255,45,85,0.22)]">
      <Icon className="h-6 w-6 text-[#FFD24D] drop-shadow-[0_0_8px_rgba(255,183,43,0.7)]" />
    </span>
  );
}

export function CategoryWaveArt({ name, index }: { name: string; index: number }) {
  const theme = detectTheme(name, index);

  if (theme === "gaming") {
    return (
      <svg
        viewBox="0 0 260 150"
        className="pointer-events-none absolute right-0 top-0 h-full w-3/4 opacity-80"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`gamWave-${index}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FF2D55" stopOpacity="0" />
            <stop offset="45%" stopColor="#FF2D55" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FFB72B" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <path
          d="M15 135 C75 110, 95 140, 155 75 C195 30, 225 45, 265 18"
          fill="none"
          stroke={`url(#gamWave-${index})`}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M35 142 C95 120, 118 128, 172 82 C208 52, 234 62, 265 36"
          fill="none"
          stroke="#FF5E7E"
          strokeOpacity="0.55"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="176" cy="58" r="2.2" fill="#FFD24D" opacity="0.9" />
        <circle cx="212" cy="36" r="1.8" fill="#FF5E7E" opacity="0.85" />
        <circle cx="132" cy="108" r="1.6" fill="#FFB72B" opacity="0.8" />
      </svg>
    );
  }

  if (theme === "streaming") {
    return (
      <svg
        viewBox="0 0 260 150"
        className="pointer-events-none absolute right-0 top-0 h-full w-3/4 opacity-85"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`strWave-${index}`} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#FF2D55" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#FF5E7E" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FFD24D" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        {[0, 6, 12, 18].map((offset) => (
          <path
            key={offset}
            d={`M10 ${86 + offset * 0.6} C55 ${40 + offset}, 95 ${128 - offset * 0.4}, 140 ${72 + offset * 0.5} C185 ${20 + offset}, 220 ${124 - offset * 0.4}, 265 ${68 + offset * 0.3}`}
            fill="none"
            stroke={`url(#strWave-${index})`}
            strokeWidth={offset === 0 ? "2.4" : "1.2"}
            opacity={offset === 0 ? 0.9 : 0.45}
          />
        ))}
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 260 150"
      className="pointer-events-none absolute right-0 top-0 h-full w-3/4 opacity-85"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`aiWave-${index}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFB72B" stopOpacity="0" />
          <stop offset="60%" stopColor="#FFD24D" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFF6E5" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <path
        d="M20 135 Q120 120 175 74 T262 32"
        fill="none"
        stroke={`url(#aiWave-${index})`}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {[
        [152, 84, 2.8],
        [176, 68, 3.4],
        [204, 58, 2.2],
        [228, 44, 3.0],
        [136, 98, 1.8],
        [192, 92, 1.6],
        [218, 72, 2.0],
        [244, 62, 1.8],
        [168, 46, 1.5],
      ].map(([cx, cy, r], i) => (
        <circle key={i} cx={cx} cy={cy} r={r} fill="#FFD24D" opacity={0.45 + (i % 4) * 0.14} />
      ))}
    </svg>
  );
}
