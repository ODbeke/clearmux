export function ClearMuxLogo({ size = 24 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="14" fill="#0d1117" />
      <path
        d="M12 32 H26"
        stroke="#ffffff"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M26 32 C32 32 33 21 40 21 H51"
        stroke="#ffffff"
        strokeWidth="5.5"
        strokeLinecap="round"
        fill="none"
      />
      <polygon points="48,15.5 55.5,21 48,26.5" fill="#ffffff" />
      <path
        d="M26 32 C32 32 33 43 40 43 H51"
        stroke="#3b82f6"
        strokeWidth="4.5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="51" cy="43" r="3.8" fill="#3b82f6" />
      <circle cx="26" cy="32" r="4" fill="#ffffff" />
    </svg>
  );
}
