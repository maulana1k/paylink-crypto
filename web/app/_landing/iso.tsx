// Simple hand-built isometric line-art, NexYield-style: black stroke, light
// fills, occasional yellow accent. Decorative only (aria-hidden).

const STROKE = "#111111";
const YELLOW = "#f7e92b";
const PAPER = "#ffffff";

type Props = { className?: string };

function coin(cx: number, cy: number, rx = 46, ry = 22, depth = 14, fill = YELLOW) {
  return (
    <g>
      <path
        d={`M${cx - rx} ${cy} v${depth} a${rx} ${ry} 0 0 0 ${rx * 2} 0 v-${depth}`}
        fill="#e9d400"
        stroke={STROKE}
        strokeWidth={3}
      />
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} stroke={STROKE} strokeWidth={3} />
      <text
        x={cx}
        y={cy + 6}
        textAnchor="middle"
        fontFamily="var(--font-display)"
        fontWeight={700}
        fontSize={22}
        fill={STROKE}
      >
        $
      </text>
    </g>
  );
}

export function IsoCoins({ className }: Props) {
  return (
    <svg viewBox="0 0 200 180" className={className} aria-hidden fill="none">
      {coin(100, 120)}
      {coin(100, 96)}
      {coin(100, 72)}
      {/* floating bits */}
      <rect x={24} y={120} width={16} height={16} fill={PAPER} stroke={STROKE} strokeWidth={3} transform="rotate(20 32 128)" />
      <circle cx={168} cy={60} r={6} fill="none" stroke={STROKE} strokeWidth={3} />
    </svg>
  );
}

export function IsoVault({ className }: Props) {
  return (
    <svg viewBox="0 0 200 180" className={className} aria-hidden fill="none">
      {/* isometric box */}
      <path d="M40 70 L100 40 L160 70 L100 100 Z" fill={PAPER} stroke={STROKE} strokeWidth={3} />
      <path d="M40 70 L40 130 L100 160 L100 100 Z" fill="#efeee9" stroke={STROKE} strokeWidth={3} />
      <path d="M160 70 L160 130 L100 160 L100 100 Z" fill="#e4e3dd" stroke={STROKE} strokeWidth={3} />
      {/* dial */}
      <ellipse cx={130} cy={112} rx={16} ry={18} fill={YELLOW} stroke={STROKE} strokeWidth={3} />
      <line x1={130} y1={112} x2={130} y2={98} stroke={STROKE} strokeWidth={3} />
    </svg>
  );
}

export function IsoCard({ className }: Props) {
  return (
    <svg viewBox="0 0 200 180" className={className} aria-hidden fill="none">
      {/* isometric card */}
      <path d="M30 96 L120 48 L188 84 L98 132 Z" fill={PAPER} stroke={STROKE} strokeWidth={3} />
      <path d="M30 96 L30 112 L98 148 L98 132 Z" fill="#efeee9" stroke={STROKE} strokeWidth={3} />
      <path d="M98 132 L98 148 L188 100 L188 84 Z" fill="#e4e3dd" stroke={STROKE} strokeWidth={3} />
      {/* chip */}
      <rect x={70} y={86} width={22} height={16} rx={3} fill={YELLOW} stroke={STROKE} strokeWidth={3} transform="skewX(-28)" />
      {coin(150, 120, 26, 13, 9)}
    </svg>
  );
}
