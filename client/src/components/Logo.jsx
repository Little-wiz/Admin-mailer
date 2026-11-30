// Admin Mailer brand mark: a rounded gradient tile with a white paper-plane
// "send" glyph. The gradient reads clearly on both the navy topbar and the
// white auth card, so one mark works everywhere.

export default function Logo({ size = 28, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Admin Mailer logo"
    >
      <defs>
        <linearGradient id="am-logo-grad" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4c8dff" />
          <stop offset="1" stopColor="#1d3f82" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="40" height="40" rx="11" fill="url(#am-logo-grad)" />
      {/* paper plane */}
      <path d="M30 10 L23 30 L19 21 L10 17 Z" fill="#ffffff" />
      <path d="M30 10 L23 30 L19 21 Z" fill="#bcd3ff" />
    </svg>
  );
}
