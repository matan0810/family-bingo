/** The stamp in the hand: wood with a brass ring, and the ink of its game underneath. */
export function WoodenStamp({ color }: { color: string }) {
  return (
    <svg className="wooden" viewBox="0 0 200 232" aria-hidden="true">
      <linearGradient id="wood" x2="1">
        <stop stopColor="#7a3f1c" />
        <stop offset=".3" stopColor="#e09a58" />
        <stop offset=".55" stopColor="#b56a32" />
        <stop offset="1" stopColor="#5f2d12" />
      </linearGradient>
      <linearGradient id="brass" x2="1">
        <stop stopColor="#8a6420" />
        <stop offset=".35" stopColor="#ffe9a6" />
        <stop offset="1" stopColor="#8a6420" />
      </linearGradient>
      <path
        d="M100 4C140 4 152 34 146 60C141 84 122 92 120 118C118 146 132 156 150 166H50C68 156 82 146 80 118C78 92 59 84 54 60C48 34 60 4 100 4Z"
        fill="url(#wood)"
      />
      <ellipse
        cx="82"
        cy="34"
        rx="13"
        ry="20"
        fill="#fff"
        opacity=".28"
        transform="rotate(18 82 34)"
      />
      <rect x="42" y="162" width="116" height="13" rx="4" fill="url(#brass)" />
      <rect x="20" y="174" width="160" height="40" rx="9" fill="url(#wood)" />
      <rect x="24" y="213" width="152" height="13" rx="3" fill="#2b2430" />
      <rect x="26" y="224" width="148" height="6" rx="2" fill={color} />
    </svg>
  );
}
