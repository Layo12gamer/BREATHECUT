interface AppLogoProps {
  size?: number;
  className?: string;
}

export function AppLogo({ size = 24, className = '' }: AppLogoProps) {
  return (
    <img
      src="/assets/aistudio/image_ea126b7d.png"
      alt="BreatheCut"
      width={size}
      height={size}
      draggable={false}
      style={{ width: size, height: size }}
      className={`block shrink-0 rounded-md object-cover bg-[#050608] ring-1 ring-white/10 ${className}`.trim()}
    />
  );
}
