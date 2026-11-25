import React from 'react';

export interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  spotlightColor?: string;
  borderGlowColor?: string;
  enableTilt?: boolean;
  spotlightSize?: number;
  borderRadiusClassName?: string;
  children: React.ReactNode;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  spotlightColor: _spotlightColor,
  borderGlowColor: _borderGlowColor,
  enableTilt: _enableTilt,
  spotlightSize: _spotlightSize,
  borderRadiusClassName = 'rounded-lg',
  className = '',
  style,
  children,
  ...rest
}) => {
  return (
    <div
      style={style}
      className={`relative overflow-hidden ${borderRadiusClassName} bg-[var(--bg-surface)] border border-[var(--border-hairline)] transition-colors duration-150 ${className}`}
      {...rest}
    >
      <div className="relative z-10 h-full flex flex-col">{children}</div>
    </div>
  );
};
