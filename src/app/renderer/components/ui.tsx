// Componentes básicos de Arctic Glass (DESIGN_SYSTEM §5): panel, pastilla, estado vacío y cabecera de vista.
import type { ReactNode } from 'react';
import { t } from '../i18n/es';
import { Icon, type IconName } from './Icon';

export function Panel({
  title,
  actions,
  children,
  className = '',
}: {
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-panel border border-line bg-panel p-5 shadow-[var(--shadow-panel)] ${className}`}
      aria-label={title}
    >
      {title ? (
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-md font-[650] text-ink">{title}</h2>
          {actions}
        </header>
      ) : null}
      {children}
    </section>
  );
}

type PillVariant = 'good' | 'accent' | 'waiting' | 'error' | 'neutral';
const PILL: Record<PillVariant, string> = {
  good: 'bg-success-soft text-success',
  accent: 'bg-accent-soft text-accent-ink',
  waiting: 'bg-warning-soft text-warning',
  error: 'bg-danger-soft text-danger',
  neutral: 'bg-sub text-muted',
};

export function Pill({
  variant = 'neutral',
  icon,
  children,
}: {
  variant?: PillVariant;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-[7px] py-1 text-xs font-semibold ${PILL[variant]}`}
    >
      {icon ? (
        <Icon name={icon} size={12} />
      ) : (
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      )}
      {children}
    </span>
  );
}

/** Marca de función no disponible en esta entrega (RN-021). */
export function Unavailable({ delivery }: { delivery: string }) {
  return (
    <Pill variant="neutral" icon="lock">
      {t('estado.disponibleEn', { entrega: delivery })}
    </Pill>
  );
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-5 py-[38px] text-center">
      <Icon name={icon} size={34} className="text-faint" />
      <h3 className="mt-3 text-base font-[650] text-ink">{title}</h3>
      <div className="mt-1.5 max-w-md text-md text-muted">{children}</div>
    </div>
  );
}

export function ViewHeader({
  icon,
  eyebrow,
  title,
  children,
}: {
  icon: IconName;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <header className="mb-6">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.45px] text-muted">
        <Icon name={icon} size={15} />
        {eyebrow}
      </p>
      <h1
        tabIndex={-1}
        data-view-title
        className="mt-2 text-h1 font-[650] leading-[1.12] tracking-[-1.5px] outline-none"
      >
        {title}
      </h1>
      <p className="mt-2 max-w-2xl text-base text-muted">{children}</p>
    </header>
  );
}
