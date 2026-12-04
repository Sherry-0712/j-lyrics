'use client';

import type { ReactNode, Ref } from 'react';

export interface Closer {
  onClose: () => void;
  ref: Ref<HTMLButtonElement>;
}

/** Sticky top row of the detail panel: level badge, kind, and a close button when the panel can close. */
export function PanelHeader({ children, closer }: { children: ReactNode; closer?: Closer }) {
  return (
    <div className="ph">
      {children}
      {closer && (
        <button ref={closer.ref} type="button" className="x" onClick={closer.onClose} aria-label="關閉解說">
          ✕
        </button>
      )}
    </div>
  );
}
