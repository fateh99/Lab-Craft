import React from 'react';
import { useViewportLayout } from '../../hooks/useViewportLayout';

export interface ResponsiveLabShellProps {
  dir: 'rtl' | 'ltr';
  /** Header bar spanning full width (in phone-landscape, omit sceneTabs and pass mergedHeader if provided) */
  header: React.ReactNode;
  /** Optional single ultra-slim merged header+sceneTabs bar used ONLY in phone-landscape (h-11) */
  landscapeHeader?: React.ReactNode;
  /** Optional scene tabs strip (shown in portrait and tablet-landscape; merged away in phone-landscape when landscapeHeader is provided) */
  sceneTabs?: React.ReactNode;
  /** Instruction banner + live coach / inspector rail content */
  sideRail: React.ReactNode;
  /** Primary SVG bench / workspace area */
  bench: React.ReactNode;
  /** Optional bottom strip (truth table / status bar) shown beneath the bench or at bottom of rail */
  bottomStrip?: React.ReactNode;
  /** Set true for scrollable report scenes (e.g. Scene 4) */
  scrollable?: boolean;
  /** Optional data-testid */
  testId?: string;
}

/**
 * Shared 4-mode responsive lab shell supporting:
 * - phone-portrait (390×844): crisp zero-scroll vertical stack
 * - phone-landscape (844×390, height <= 560px): STRICT 100dvh lock, single ultra-slim top bar,
 *   2-pane horizontal split (30–34% scrollable rail with shrink-0 items / full-height centered SVG bench)
 * - tablet-portrait (768×1024): centered spacious max-w-3xl stack
 * - tablet-landscape (1024×768+): true 2-column horizontal workspace (RTL-aware!)
 */
export const ResponsiveLabShell: React.FC<ResponsiveLabShellProps> = ({
  dir,
  header,
  landscapeHeader,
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
        className="min-h-[100dvh] w-full flex flex-col bg-slate-100 text-slate-900 select-none safe-area-lab"
      >
        {vp.isShortLandscape && landscapeHeader ? (
          <div className="shrink-0">{landscapeHeader}</div>
        ) : (
          <>
            <div className="shrink-0">{header}</div>
            {sceneTabs && <div className="shrink-0">{sceneTabs}</div>}
          </>
        )}
        <div className="shrink-0">{sideRail}</div>
        <div className="flex-1 w-full">{bench}</div>
      </div>
    );
  }

  // STRICT single-screen 2-pane horizontal workspace for phone-landscape & tablet-landscape
  if (vp.isLandscape) {
    return (
      <div
        dir={dir}
        data-testid={testId}
        data-layout-mode={vp.layoutMode}
        className={`h-[100dvh] max-h-[100dvh] w-full flex flex-col overflow-hidden bg-slate-100 text-slate-900 select-none pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] ${
          vp.isShortLandscape ? 'lab-shell-landscape-locked' : ''
        }`}
      >
        {vp.isShortLandscape && landscapeHeader ? (
          <div className="shrink-0">{landscapeHeader}</div>
        ) : (
          <>
            <div className="shrink-0">{header}</div>
            {sceneTabs && <div className="shrink-0">{sceneTabs}</div>}
          </>
        )}

        <div className="flex-1 min-h-0 min-w-0 flex flex-row overflow-hidden">
          <aside
            data-testid={testId ? `${testId}-side-rail` : 'lab-side-rail'}
            className={`h-full min-h-0 shrink-0 overflow-y-auto overflow-x-hidden border-e border-slate-200 bg-white flex flex-col items-stretch justify-start gap-2 pb-2 ${
              vp.isShortLandscape
                ? 'w-[32%] min-w-[232px] max-w-[292px]'
                : 'w-[30%] min-w-[270px] max-w-[360px]'
            }`}
          >
            {sideRail}
            {bottomStrip && <div className="shrink-0 flex-none mt-auto w-full">{bottomStrip}</div>}
          </aside>

          <main
            data-testid={testId ? `${testId}-bench-pane` : 'lab-bench-pane'}
            className="flex-1 min-w-0 min-h-0 h-full overflow-hidden flex items-center justify-center p-1 bg-slate-100"
          >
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
      className="h-[100dvh] max-h-[100dvh] w-full flex flex-col overflow-hidden bg-slate-100 text-slate-900 select-none safe-area-lab"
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
