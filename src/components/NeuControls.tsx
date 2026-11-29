import React from 'react';

interface NeuProgressRingProps {
  percent: number;
  size?: number;
  label?: string;
  sublabel?: string;
}

export const NeuProgressRing: React.FC<NeuProgressRingProps> = ({
  percent,
  size = 116,
  label,
  sublabel,
}) => {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const stroke = 13;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: '#EBEEF2',
        boxShadow:
          '7px 7px 15px rgba(163, 177, 198, 0.52), -7px -7px 15px rgba(255, 255, 255, 0.92)',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="neu-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--cbt-primary)" />
            <stop offset="100%" stopColor="var(--cbt-primary-end)" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(218, 224, 232, 0.9)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#neu-ring-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 280ms ease' }}
        />
      </svg>

      {/* Raised inner circular disc */}
      <div
        className="absolute rounded-full flex flex-col items-center justify-center text-center"
        style={{
          width: size - stroke * 2.15,
          height: size - stroke * 2.15,
          background: 'linear-gradient(145deg, #F4F6F9, #E4E8EE)',
          boxShadow:
            '4px 4px 10px rgba(163, 177, 198, 0.45), -4px -4px 10px rgba(255, 255, 255, 0.94)',
        }}
      >
        <span className="text-base font-bold font-mono tabular-nums text-slate-700 leading-none">
          {label ?? `${clamped}%`}
        </span>
        {sublabel && (
          <span className="text-[10px] font-medium text-slate-500 mt-1 leading-none">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};

interface NeuToggleProps {
  checked: boolean;
  onChange: () => void;
  onLabel?: string;
  offLabel?: string;
  ariaLabel?: string;
}

export const NeuToggle: React.FC<NeuToggleProps> = ({
  checked,
  onChange,
  onLabel = 'ON',
  offLabel = 'OFF',
  ariaLabel,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className="relative inline-flex items-center h-8 w-20 rounded-full p-1 transition-all cursor-pointer select-none shrink-0"
      style={
        checked
          ? {
              background: 'linear-gradient(135deg, var(--cbt-primary), var(--cbt-primary-end))',
              boxShadow:
                'inset 2px 2px 5px rgba(146, 64, 14, 0.25), 3px 3px 8px rgba(163, 177, 198, 0.48), -3px -3px 8px rgba(255, 255, 255, 0.9)',
            }
          : {
              background: '#DEE3EA',
              boxShadow:
                'inset 3px 3px 6px rgba(163, 177, 198, 0.62), inset -3px -3px 6px rgba(255, 255, 255, 0.9)',
            }
      }
    >
      <span
        className={`w-8 text-[10px] font-bold tracking-wide text-center transition-opacity ${
          checked ? 'text-white opacity-100' : 'opacity-0'
        }`}
      >
        {onLabel}
      </span>
      <span
        className={`w-8 text-[10px] font-bold tracking-wide text-center transition-opacity ${
          checked ? 'opacity-0' : 'text-slate-500 opacity-100'
        }`}
      >
        {offLabel}
      </span>
      <span
        className="absolute top-1 left-1 w-9 h-6 rounded-full transition-transform duration-200"
        style={{
          transform: checked ? 'translateX(36px)' : 'translateX(0px)',
          background: 'linear-gradient(145deg, #F5F7FA, #E3E7ED)',
          border: '1px solid rgba(255, 255, 255, 0.85)',
          boxShadow:
            '2px 2px 5px rgba(148, 163, 184, 0.55), -2px -2px 5px rgba(255, 255, 255, 0.9)',
        }}
      />
    </button>
  );
};
