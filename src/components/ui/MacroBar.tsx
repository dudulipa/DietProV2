import { formatNumber } from '@/utils/units';
import { ProgressBar } from './ProgressBar';

interface MacroBarProps {
  label: string;
  value: number;
  target: number;
  color: string;
}

export const MacroBar = ({ label, value, target, color }: MacroBarProps) => (
  <div>
    <p className="mb-1.5 flex items-baseline justify-between gap-3 text-sm text-text-secondary">
      {label}
      <span className="whitespace-nowrap">
        <span className="font-semibold text-text-primary">{formatNumber(value)}</span> / {formatNumber(target)} g
      </span>
    </p>
    <ProgressBar label={label} value={value} max={target} color={color} />
  </div>
);
