import type { ReactNode } from 'react';

/** Optional title row for a view: large title, one-line description, actions on the right. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-bold tracking-[-.02em]">{title}</h1>
        {description ? <p className="text-[13px] text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
