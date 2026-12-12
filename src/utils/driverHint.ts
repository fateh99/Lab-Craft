import { driver, Driver } from 'driver.js';

let activeDriver: Driver | null = null;

export interface SpotlightHintOptions {
  selector: string;
  title: string;
  description: string;
  doneLabel: string;
  isRtl?: boolean;
}

/**
 * Triggers a single-step visual spotlight using driver.js on the exact next
 * required lab tool on the bench instead of long text walls.
 */
export function showBenchSpotlightHint(options: SpotlightHintOptions): boolean {
  destroyBenchSpotlight();

  const targetEl = document.querySelector(options.selector);
  if (!targetEl) return false;

  activeDriver = driver({
    animate: true,
    allowClose: true,
    overlayOpacity: 0.42,
    stagePadding: 6,
    stageRadius: 14,
    popoverClass: `labcraft-driver-popover ${options.isRtl ? 'rtl' : 'ltr'}`,
    showButtons: ['close'],
    doneBtnText: options.doneLabel,
    onDestroyed: () => {
      activeDriver = null;
    },
  });

  activeDriver.highlight({
    element: targetEl,
    popover: {
      title: options.title,
      description: options.description,
      side: 'bottom',
      align: 'center',
      showButtons: ['close'],
    },
  });

  return true;
}

export function destroyBenchSpotlight(): void {
  if (activeDriver) {
    try {
      activeDriver.destroy();
    } catch {
      // Ignore cleanup if DOM already unmounted
    }
    activeDriver = null;
  }
}
