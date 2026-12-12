import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { labAudio } from '../utils/audio';

export interface LabErrorBoundaryProps {
  children: ReactNode;
  scope?: 'app' | 'simulation';
  /** Resets error state whenever this key changes (e.g. active simulator ID) */
  resetKey?: string | number | null;
  /** Optional handler to return smoothly to the LabCraft dashboard */
  onBack?: () => void;
}

interface LabErrorBoundaryState {
  hasError: boolean;
}

function detectLanguage(): 'ar' | 'en' {
  if (typeof document !== 'undefined') {
    const lang = document.documentElement.lang?.toLowerCase();
    if (lang === 'en') return 'en';
    if (lang === 'ar') return 'ar';
  }
  return 'ar';
}

/**
 * Global and per-simulation React Error Boundary.
 * Works both inside and outside I18nProvider so even a root or WebGL crash
 * renders a clean bilingual recovery screen instead of a blank page.
 */
export class LabErrorBoundary extends Component<
  LabErrorBoundaryProps,
  LabErrorBoundaryState
> {
  public state: LabErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): LabErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Stop any continuous Web Audio loops so a crashed simulation never leaves stray sound
    labAudio.stopAllLoops();
  }

  public componentDidUpdate(prevProps: LabErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false });
    }
  }

  private handleRetry = (): void => {
    labAudio.stopAllLoops();
    if (this.props.scope === 'app') {
      if (typeof window !== 'undefined') {
        window.location.reload();
        return;
      }
    }
    this.setState({ hasError: false });
  };

  private handleBack = (): void => {
    labAudio.stopAllLoops();
    this.setState({ hasError: false });
    this.props.onBack?.();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = detectLanguage();
    const isRtl = lang === 'ar';
    const isSimulation = this.props.scope === 'simulation';
    const BackArrow = isRtl ? ArrowRight : ArrowLeft;

    const title = isSimulation
      ? isRtl
        ? 'حدث خطأ غير متوقع في المحاكاة'
        : 'Simulation Error'
      : isRtl
        ? 'حدث خطأ غير متوقع في المختبر'
        : 'Unexpected Lab Error';

    const subtitle = isSimulation
      ? isRtl
        ? 'توقفت هذه الجلسة بسبب خلل مؤقت في الرسوميات أو الذاكرة. يمكنك إعادة المحاولة أو العودة مباشرة إلى قائمة المختبر.'
        : 'This simulation paused due to a temporary rendering or memory issue. You can reload the lab or return directly to the dashboard.'
      : isRtl
        ? 'تعذر استكمال العرض مؤقتاً. أعد تحميل المختبر للمتابعة بسلاسة.'
        : 'The view was interrupted temporarily. Reload the lab to continue smoothly.';

    const retryLabel = isRtl ? 'إعادة المحاولة' : 'Reload Lab';
    const backLabel = isRtl ? 'العودة للمختبر' : 'Back to Lab';

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        role="alert"
        data-testid="lab-error-boundary-fallback"
        className="h-[100dvh] w-full overflow-hidden studio-backdrop flex items-center justify-center p-4 select-none"
      >
        <div className="tactile-card w-full max-w-md bg-[#FFFDF9] border-2 border-slate-200 border-b-4 rounded-2xl p-6 shadow-xl text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border-2 border-amber-200 text-amber-600 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
              {title}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="error-boundary-retry-btn"
              onClick={this.handleRetry}
              className="tactile-btn flex-1 py-2.5 px-4 rounded-xl bg-sky-600 border-sky-700 hover:bg-sky-700 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>{retryLabel}</span>
            </button>

            {this.props.onBack && (
              <button
                type="button"
                data-testid="error-boundary-back-btn"
                onClick={this.handleBack}
                className="tactile-btn flex-1 py-2.5 px-4 rounded-xl bg-white border-slate-300 hover:bg-slate-50 text-slate-800 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <BackArrow className="w-4 h-4" aria-hidden="true" />
                <span>{backLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
