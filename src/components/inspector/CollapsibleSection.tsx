import { useState, type ReactNode } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { HelpButton } from '../help/InteractiveHelp';
import type { HelpTopicId } from '../help/helpCatalog';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

/** Modern animated accessible switch for toggling tools and effects on/off. */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  size = 'sm',
  disabled = false,
}: ToggleSwitchProps) {
  const trackCls = size === 'sm' ? 'w-8 h-[18px]' : 'w-10 h-[22px]';
  const thumbCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const shiftCls = size === 'sm' ? (checked ? 'translate-x-[14px]' : 'translate-x-0') : checked ? 'translate-x-[18px]' : 'translate-x-0';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={`relative inline-flex items-center shrink-0 rounded-full p-0.5 transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--bc-accent)] disabled:opacity-40 ${trackCls}`}
      style={{
        backgroundColor: checked ? 'var(--bc-accent)' : 'var(--bc-border-strong)',
      }}
    >
      <span
        className={`rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${thumbCls} ${shiftCls}`}
      />
    </button>
  );
}

interface ToolRowProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  statusText?: string;
  helpId?: HelpTopicId;
  checked?: boolean;
  onToggle?: (next: boolean) => void;
  rightSlot?: ReactNode;
}

/** Friendly tool header with icon, plain Spanish name, brief description, help button and toggle. */
export function ToolRow({
  icon,
  title,
  description,
  statusText,
  helpId,
  checked,
  onToggle,
  rightSlot,
}: ToolRowProps) {
  return (
    <div className="flex items-start justify-between gap-2 py-1">
      <div className="flex items-start gap-2 min-w-0">
        {icon && (
          <span
            className="mt-0.5 w-6 h-6 rounded-md flex items-center justify-center shrink-0 bg-[var(--bc-bg-elevated)] border border-[var(--bc-border)] text-[var(--bc-text-secondary)]"
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1 min-w-0">
            <span className="text-[12px] font-medium text-[var(--bc-text-primary)] truncate">{title}</span>
            {helpId && <HelpButton topicId={helpId} label={title} />}
          </div>
          {(description || statusText) && (
            <p className="text-[10.5px] text-[var(--bc-text-muted)] leading-snug mt-0.5">
              {description}
              {description && statusText ? ' · ' : ''}
              {statusText && (
                <span style={{ color: checked === false ? 'var(--bc-text-muted)' : 'var(--bc-accent)' }}>
                  {statusText}
                </span>
              )}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
        {rightSlot}
        {typeof checked === 'boolean' && onToggle && (
          <ToggleSwitch checked={checked} onChange={onToggle} label={title} />
        )}
      </div>
    </div>
  );
}

interface CollapsibleSectionProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  helpId?: HelpTopicId;
  defaultOpen?: boolean;
  modified?: boolean;
  animated?: boolean;
  statusLabel?: string;
  badge?: string;
  toggleChecked?: boolean;
  onToggleChange?: (next: boolean) => void;
  onReset?: () => void;
  children: ReactNode;
}

/**
 * Friendly animated collapsible Inspector category with icon, short explanation,
 * contextual help button, optional master switch, and per-category reset.
 */
export function CollapsibleSection({
  title,
  description,
  icon,
  helpId,
  defaultOpen = false,
  modified = false,
  animated = false,
  statusLabel,
  badge,
  toggleChecked,
  onToggleChange,
  onReset,
  children,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section
      className={`border-t border-[var(--bc-border)] first:border-t-0 transition-colors ${
        open ? 'bg-[var(--bc-bg-elevated)]/25' : ''
      }`}
    >
      <div className="flex items-center gap-1.5 py-2.5 px-3 select-none hover:bg-[var(--bc-bg-elevated)]/60 transition-colors">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex-1 min-w-0 flex items-center gap-2 text-left"
        >
          <ChevronRight
            className={`w-3.5 h-3.5 text-[var(--bc-text-muted)] shrink-0 transition-transform duration-200 ${
              open ? 'rotate-90 text-[var(--bc-text-primary)]' : ''
            }`}
          />
          {icon && (
            <span
              className="w-5 h-5 rounded flex items-center justify-center shrink-0 bg-[var(--bc-bg-elevated)] border border-[var(--bc-border-subtle)] text-[var(--bc-text-secondary)]"
              style={modified || animated ? { color: 'var(--bc-accent-text)', borderColor: 'var(--bc-accent-border)' } : undefined}
            >
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[12px] font-semibold text-[var(--bc-text-primary)] truncate">
                {title}
              </span>
              {animated && (
                <span
                  title="Contiene propiedades animadas con keyframes"
                  className="text-[10px] leading-none shrink-0"
                  style={{ color: 'var(--bc-accent-text)' }}
                >
                  ◆
                </span>
              )}
              {!animated && modified && (
                <span
                  title="Ajustado"
                  className="text-[10px] shrink-0 font-medium"
                  style={{ color: 'var(--bc-accent-text)' }}
                >
                  · Editado
                </span>
              )}
            </div>
            {description && (
              <p className="text-[10px] text-[var(--bc-text-muted)] truncate leading-tight mt-0.5">
                {description}
              </p>
            )}
          </div>
          {(statusLabel || badge) && (
            <span className="ml-1 text-[10px] font-mono-tabular tabular-nums text-[var(--bc-text-muted)] shrink-0">
              {statusLabel ?? badge}
            </span>
          )}
        </button>

        {helpId && <HelpButton topicId={helpId} label={title} />}

        {typeof toggleChecked === 'boolean' && onToggleChange && (
          <ToggleSwitch checked={toggleChecked} onChange={onToggleChange} label={`Activar ${title}`} />
        )}

        {onReset && modified && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReset();
            }}
            title={`Restablecer ${title}`}
            aria-label={`Restablecer ${title}`}
            className="h-5 w-5 flex items-center justify-center rounded text-[var(--bc-text-muted)] hover:text-[var(--bc-text-primary)] hover:bg-[var(--bc-bg-hover)] shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}
      </div>

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="px-3 pb-3 pt-1 space-y-2.5">{children}</div>
        </div>
      </div>
    </section>
  );
}

interface CompactSliderProps {
  label: string;
  description?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
  rightSlot?: ReactNode;
  modified?: boolean;
  disabled?: boolean;
}

export function CompactSlider({
  label,
  description,
  value,
  min,
  max,
  step = 0.01,
  unit = '',
  onChange,
  rightSlot,
  modified = false,
  disabled = false,
}: CompactSliderProps) {
  return (
    <div className={`space-y-1 ${disabled ? 'opacity-45 pointer-events-none' : ''}`}>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0">
          <span className={modified ? 'text-[var(--bc-text-primary)] font-medium truncate block' : 'text-[var(--bc-text-secondary)] truncate block'}>
            {label}
          </span>
          {description && (
            <span className="text-[9.5px] text-[var(--bc-text-muted)] block truncate">{description}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            value={Number.isFinite(value) ? Number(value.toFixed(step >= 1 ? 0 : 2)) : 0}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) onChange(v);
            }}
            className="w-14 h-5 px-1 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] text-right text-[10.5px] tabular-nums focus:border-[var(--bc-accent)] focus:outline-none"
          />
          {unit && <span className="text-[10px] text-[var(--bc-text-muted)] w-4">{unit}</span>}
          {rightSlot}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={Math.max(min, Math.min(max, Number.isFinite(value) ? value : min))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full bc-slider"
      />
    </div>
  );
}
