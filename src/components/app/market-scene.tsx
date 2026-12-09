/**
 * "Your market, online": a hand-built SVG illustration of an Oja market stall
 * and the phone storefront it becomes. Pure SVG + CSS animation (no requests),
 * motion is gentle and disabled for users who prefer reduced motion.
 * Decorative: hidden from assistive tech.
 */
export function MarketScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 560 460" className={className} aria-hidden role="presentation">
      <defs>
        <linearGradient id="ms-teal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#00a37e" />
        </linearGradient>
        <linearGradient id="ms-deep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b5c4b" />
          <stop offset="1" stopColor="#063a30" />
        </linearGradient>
        <linearGradient id="ms-coin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fcd34d" />
          <stop offset="1" stopColor="#f97316" />
        </linearGradient>
        <linearGradient id="ms-screen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0fdfa" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
        <filter id="ms-shadow" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#06221c" floodOpacity="0.22" />
        </filter>
        <clipPath id="ms-phone-clip">
          <rect x="378" y="118" width="150" height="286" rx="22" />
        </clipPath>
      </defs>

      {/* ground glow */}
      <ellipse cx="270" cy="420" rx="230" ry="22" fill="#0a8f74" opacity="0.12" />
      <circle cx="250" cy="210" r="190" fill="#2dd4bf" opacity="0.10" />

      {/* ── Stall ── */}
      <g filter="url(#ms-shadow)">
        {/* posts */}
        <rect x="58" y="120" width="12" height="290" rx="6" fill="#0b5c4b" />
        <rect x="370" y="120" width="12" height="290" rx="6" fill="#0b5c4b" />

        {/* goods on the shelf */}
        <g className="oja-pop" style={{ animationDelay: "0.2s" }}>
          {/* basket of oranges */}
          <path d="M92 300h96l-10 44H102z" fill="#c2803d" />
          <path d="M92 300h96" stroke="#9a5f25" strokeWidth="6" strokeLinecap="round" />
          <circle cx="112" cy="292" r="15" fill="url(#ms-coin)" />
          <circle cx="140" cy="286" r="16" fill="#fb923c" />
          <circle cx="168" cy="292" r="15" fill="url(#ms-coin)" />
          <circle cx="126" cy="274" r="13" fill="#fdba74" />
          <circle cx="155" cy="272" r="13" fill="#f59e0b" />
        </g>
        <g className="oja-pop" style={{ animationDelay: "0.35s" }}>
          {/* Oja shopping bag */}
          <path d="M222 236v-12a18 18 0 0 1 36 0v12" fill="none" stroke="#0b5c4b" strokeWidth="6" strokeLinecap="round" />
          <path d="M206 236h68a5 5 0 0 1 5 5l-4 96a10 10 0 0 1-10 9h-50a10 10 0 0 1-10-9l-4-96a5 5 0 0 1 5-5z" fill="url(#ms-teal)" />
          <circle cx="240" cy="290" r="15" fill="none" stroke="#fff" strokeWidth="8" />
        </g>
        <g className="oja-pop" style={{ animationDelay: "0.5s" }}>
          {/* boxes / parcels */}
          <rect x="296" y="276" width="58" height="68" rx="8" fill="#fde7c7" />
          <rect x="296" y="276" width="58" height="16" rx="6" fill="#f6cf98" />
          <rect x="320" y="276" width="10" height="68" fill="#f97316" opacity="0.8" />
          <rect x="306" y="236" width="40" height="42" rx="7" fill="#99f6e4" />
          <rect x="321" y="236" width="10" height="42" fill="#0a8f74" opacity="0.7" />
        </g>

        {/* counter */}
        <rect x="44" y="342" width="352" height="78" rx="14" fill="url(#ms-deep)" />
        <rect x="44" y="342" width="352" height="12" rx="6" fill="#0a8f74" />
        {/* "oja" lettering on the counter (matches the wordmark) */}
        <g transform="translate(172 364) scale(0.95)" fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round">
          <circle cx="18" cy="30.5" r="13" />
          <path d="M44 20v25.5a10.5 10.5 0 0 1-10.5 10.5" />
          <circle cx="70.5" cy="30.5" r="13" />
          <path d="M84 18.5v26" />
        </g>
        <circle cx="213.8" cy="372" r="5.6" fill="url(#ms-coin)" />

        {/* awning (sways gently) */}
        <g className="oja-sway" style={{ transformOrigin: "220px 110px" }}>
          <path d="M34 92h372l-12-46H46z" fill="#063a30" />
          {Array.from({ length: 8 }).map((_, i) => {
            const x = 34 + i * 46.5;
            return (
              <g key={i}>
                <rect x={x} y="92" width="46.5" height="34" fill={i % 2 ? "#fff7ed" : "#0a8f74"} />
                <path d={`M${x} 126a23.25 16 0 0 0 46.5 0z`} fill={i % 2 ? "#fff7ed" : "#0a8f74"} />
              </g>
            );
          })}
          <rect x="34" y="88" width="372" height="8" rx="4" fill="#0b5c4b" />
        </g>
      </g>

      {/* ── Phone storefront: the stall, online ── */}
      <g className="oja-float-slow" filter="url(#ms-shadow)">
        <rect x="370" y="110" width="166" height="302" rx="30" fill="#0e1512" />
        <g clipPath="url(#ms-phone-clip)">
          <rect x="378" y="118" width="150" height="286" fill="url(#ms-screen)" />
          {/* store header */}
          <rect x="378" y="118" width="150" height="44" fill="#0a8f74" />
          <rect x="392" y="134" width="56" height="10" rx="5" fill="#fff" opacity="0.95" />
          <circle cx="510" cy="139" r="8" fill="#fff" opacity="0.9" />
          {/* hero tile */}
          <rect x="390" y="172" width="126" height="54" rx="10" fill="#ccfbf1" />
          <rect x="400" y="184" width="62" height="8" rx="4" fill="#0b5c4b" />
          <rect x="400" y="198" width="40" height="12" rx="6" fill="#f97316" />
          <circle cx="492" cy="199" r="16" fill="url(#ms-coin)" opacity="0.85" />
          {/* product grid */}
          {[0, 1, 2, 3].map((i) => {
            const x = 390 + (i % 2) * 66;
            const y = 236 + Math.floor(i / 2) * 76;
            const fills = ["#fdba74", "#99f6e4", "#fde68a", "#a7f3d0"];
            return (
              <g key={i}>
                <rect x={x} y={y} width="60" height="68" rx="9" fill="#fff" stroke="#e3e7e5" />
                <rect x={x + 6} y={y + 6} width="48" height="34" rx="6" fill={fills[i]} />
                <rect x={x + 6} y={y + 46} width="30" height="6" rx="3" fill="#3a4541" opacity="0.6" />
                <rect x={x + 6} y={y + 56} width="20" height="6" rx="3" fill="#0a8f74" />
                <circle cx={x + 49} cy={y + 57} r="6" fill="#0a8f74" />
              </g>
            );
          })}
          {/* checkout bar */}
          <rect x="390" y="388" width="126" height="10" rx="5" fill="#0a8f74" opacity="0.2" />
        </g>
        <rect x="430" y="120" width="46" height="8" rx="4" fill="#0e1512" />
      </g>

      {/* ── Notification: order paid ── */}
      <g className="oja-float" style={{ animationDelay: "0.8s" }} filter="url(#ms-shadow)">
        <rect x="300" y="38" width="196" height="54" rx="16" fill="#ffffff" />
        <rect x="312" y="50" width="30" height="30" rx="10" fill="#dcfce7" />
        <path d="M320 65l5 5 9-10" fill="none" stroke="#15803d" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="352" y="53" width="92" height="9" rx="4.5" fill="#0e1512" />
        <rect x="352" y="68" width="124" height="7" rx="3.5" fill="#9aa39f" />
      </g>

      {/* ── Coins rising from the stall ── */}
      <g>
        <circle className="oja-coin" cx="300" cy="200" r="11" fill="url(#ms-coin)" style={{ animationDelay: "0s" }} />
        <circle className="oja-coin" cx="330" cy="220" r="8" fill="url(#ms-coin)" style={{ animationDelay: "1.4s" }} />
        <circle className="oja-coin" cx="280" cy="230" r="7" fill="url(#ms-coin)" style={{ animationDelay: "2.6s" }} />
      </g>
    </svg>
  );
}
