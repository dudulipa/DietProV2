interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** Checkbox nativo com papel de interruptor; a linha inteira é clicável. */
export const Switch = ({ label, description, checked, onChange }: SwitchProps) => (
  <label className="relative flex min-h-11 cursor-pointer items-center justify-between gap-4 select-none">
    <span>
      <span className="block font-medium">{label}</span>
      {description && <span className="mt-0.5 block text-sm text-pretty text-text-secondary">{description}</span>}
    </span>
    <input
      type="checkbox"
      role="switch"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="peer absolute inset-0 cursor-pointer opacity-0"
    />
    <span
      aria-hidden
      className="relative h-7 w-12 shrink-0 rounded-full bg-border-strong transition-colors duration-150 peer-checked:bg-accent-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-primary after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-text-primary after:transition-transform after:duration-150 peer-checked:after:translate-x-5 peer-checked:after:bg-bg-base"
    />
  </label>
);
