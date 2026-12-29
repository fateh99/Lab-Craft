import React from 'react';
import { useViewportLayout } from '../../hooks/useViewportLayout';

export interface ResponsiveLabShellProps {
  dir: 'rtl' | 'ltr';
  /** Header bar spanning full width (compact single-row in short landscape) */
  header: React.ReactNode;
  /** Optional scene tabs strip (hidden/merged into header if omitted) */
  sceneTabs?: React.ReactNode;
  /** Instruction banner + live coach / inspector rail content */
  sideRail: React.ReactNode;
  /** Primary SVG bench / workspace area */
  bench: React.ReactNode;
  /** Optional bottom strip (truth table / status bar) shown beneath the bench */
  bottomStrip?: React.ReactNode;
  /** Set true for scrollable report scenes (e.g. Scene 4) */
  scrollable?: boolean;
  /** Optional data-testid */
  testId?: string;
}

/**
 * Shared 4-mode responsive lab shell supporting:
 * - phone-portrait (390×844): crisp zero-scroll vertical stack
 * - phone-landscape (844×390, height <= 560px): slim header + 2-pane horizontal split (32% rail / 68% full-height bench)
 * - tablet-portrait (768×1024): centered spacious max-w-3xl stack
 * - tablet-landscape (1024×768+): true 2-column horizontal workspace (RTL-aware!)
 */
export const ResponsiveLabShell: React.FC<ResponsiveLabShellProps> = ({
  dir,
  header,
  sceneTabs,
  sideRail,
  bench,
  bottomStrip,
  scrollable = false,
  testId,
}) => {
  const vp = useViewportLayout();

  if (scrollable) {
    return (
      <div
        dir={dir}
        data-testid={testId}
        data-layout-mode={vp.layoutMode}
        className="min-h-[100dvh] flex flex-col bg-slate-100 text-slate-900 select-none safe-area-lab"
      >
        {header}
        {sceneTabs}
        {sideRail}
        <div className="flex-1 w-full">{bench}</div>
      </div>
    );
  }

  // 2-pane horizontal workspace for phone-landscape (844×390) and tablet-landscape (1024×768+)
  if (vp.isLandscape) {
    return (
      <div
        dir={dir}
        data-testid={testId}
        data-layout-mode={vp.layoutMode}
        className={`h-[100dvh] flex flex-col bg-slate-100 text-slate-900 select-none safe-area-lab ${
          vp.isShortLandscape ? 'overflow-y-auto lab-safe-scroll-landscape' : 'overflow-hidden'
        }`}
      >
        <div className="shrink-0">{header}</div>
        {sceneTabs && <div className="shrink-0">{sceneTabs}</div>}
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
          <aside
            className={`shrink-0 overflow-y-auto border-e border-slate-200 bg-white/95 flex flex-col ${
              vp.isShortLandscape
                ? 'w-[33%] min-w-[230px] max-w-[300px]'
                : 'w-[30%] min-w-[270px] max-w-[360px]'
            }`}
          >
            {sideRail}
            {bottomStrip && <div className="mt-auto">{bottomStrip}</div>}
          </aside>
          <main className="flex-1 min-w-0 min-h-0 flex flex-col items-center justify-center p-1 sm:p-2 overflow-hidden bg-slate-100">
            {bench}
          </main>
        </div>
      </div>
    );
  }

  // Portrait stack (phone-portrait 390×844 & centered tablet-portrait 768×1024)
  return (
    <div
      dir={dir}
      data-testid={testId}
      data-layout-mode={vp.layoutMode}
      className="h-[100dvh] flex flex-col overflow-hidden bg-slate-100 text-slate-900 select-none safe-area-lab"
    >
      <div className="shrink-0">{header}</div>
      {sceneTabs && <div className="shrink-0">{sceneTabs}</div>}
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden w-full ${
          vp.isTabletPortrait ? 'max-w-3xl mx-auto' : ''
        }`}
      >
        <div className="shrink-0">{sideRail}</div>
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-100">
          {bench}
        </main>
        {bottomStrip && <div className="shrink-0">{bottomStrip}</div>}
      </div>
    </div>
  );
};
