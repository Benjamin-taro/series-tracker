import type { ReactNode } from 'react';

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded border border-control px-1.5 text-xs leading-5 text-muted">
      {children}
    </span>
  );
}
