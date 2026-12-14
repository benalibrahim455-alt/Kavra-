interface KavraLogoProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function KavraLogo({ inverted = false, size = 'md' }: KavraLogoProps) {
  const sizeClass =
    size === 'lg' ? 'text-2xl tracking-[0.14em]' : size === 'sm' ? 'text-base tracking-[0.12em]' : 'text-lg tracking-[0.14em]';

  return (
    <span className={`inline-flex items-center gap-2.5 font-semibold whitespace-nowrap shrink-0 select-none ${sizeClass}`}>
      <svg
        width={size === 'lg' ? 28 : 22}
        height={size === 'lg' ? 28 : 22}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="7"
          fill={inverted ? '#7138D8' : '#101014'}
        />
        <path
          d="M9 8V20M9 14L17.5 8M12.5 11.7L18.5 20"
          stroke={inverted ? '#FFFFFF' : '#B99AFF'}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={inverted ? 'text-white' : 'text-[#101014]'}>KAVRA</span>
    </span>
  );
}
