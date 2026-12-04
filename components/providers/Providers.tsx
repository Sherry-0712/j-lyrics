'use client';

import type { ReactNode } from 'react';
import { DetailPanel } from '../panel/DetailPanel';
import { AppStateProvider } from './AppStateProvider';
import { ContentProvider } from './ContentProvider';
import { PanelProvider } from './PanelProvider';

/** Client-side state for the whole app, plus the overlay detail panel used on every page. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <AppStateProvider>
      <ContentProvider>
        <PanelProvider>
          {children}
          <DetailPanel />
        </PanelProvider>
      </ContentProvider>
    </AppStateProvider>
  );
}
