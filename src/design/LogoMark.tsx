// Marca de Bitácora: una «b» redondeada sobre un cuadro con esquinas suaves y un punto cálido
// (el sol de la mañana / la primera mordida). Usa los tokens del tema, así que cambia con claro y oscuro.
// El mismo dibujo genera los íconos de la PWA (scripts/brand/icons.py).
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="Bitácora">
      <rect width="64" height="64" rx="18" fill="rgb(var(--primary))" />
      <rect x="15" y="11" width="11" height="42" rx="5.5" fill="rgb(var(--on-primary))" />
      <path d="M34 24 a14 14 0 1 1 0 28 a14 14 0 1 1 0 -28 Z M34 31.5 a6.5 6.5 0 1 0 0 13 a6.5 6.5 0 1 0 0 -13 Z" fill="rgb(var(--on-primary))" fillRule="evenodd" />
      <circle cx="48" cy="16" r="6" fill="rgb(var(--warm))" />
    </svg>
  );
}
