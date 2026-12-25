import type { MacroTargets } from '@/types/domain';
import { cx } from '@/utils/cx';
import { formatNumber } from '@/utils/units';

const PARTS = [
  { key: 'proteinGrams', label: 'Proteína', kcal: 4, color: 'bg-macro-protein' },
  { key: 'carbsGrams', label: 'Carboidrato', kcal: 4, color: 'bg-macro-carbs' },
  { key: 'fatGrams', label: 'Gordura', kcal: 9, color: 'bg-macro-fat' },
] as const;

/** Como as calorias se dividem entre os macros, com os gramas de cada um. */
export function MacroSplit({ targets, className }: { targets: MacroTargets; className?: string }) {
  return (
    <span className={cx('block', className)}>
      <span aria-hidden className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        {PARTS.map(({ key, kcal, color }) => (
          <span key={key} className={cx('transition-all duration-300 ease-out', color)} style={{ flexGrow: targets[key] * kcal }} />
        ))}
      </span>
      <span className="mt-2.5 grid grid-cols-3 gap-2 text-xs text-text-secondary">
        {PARTS.map(({ key, label, color }) => (
          <span key={key} className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className={cx('size-1.5 shrink-0 rounded-full', color)} />
              {label}
            </span>
            <span className="mt-0.5 block text-sm font-semibold text-text-primary">{formatNumber(targets[key])} g</span>
          </span>
        ))}
      </span>
    </span>
  );
}
