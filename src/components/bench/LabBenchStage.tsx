import React from 'react';
import {
  BenchItemPlacement,
  LabBenchItemId,
  getBenchPresetForTest,
} from '../../engine/labBenchConfig';
import { LabStationId } from '../../engine/lab3dEngine';

interface LabBenchStageProps {
  testId: string;
  /** Current 3D station camera view */
  activeStation?: LabStationId;
  /** Optional explicit override of required items; defaults to preset for testId */
  requiredItems?: LabBenchItemId[];
  /** Optional Three.js 3D laboratory background canvas */
  sceneSlot?: React.ReactNode;
  /** Render function invoked ONLY for items present in activeItems (or stationItems) */
  renderItem?: (
    itemId: LabBenchItemId,
    placement: BenchItemPlacement
  ) => React.ReactNode;
  /** Optional custom station-focused direct manipulation rig layered over the 3D view */
  interactiveLayer?: React.ReactNode;
  /** Optional stage-wide particle / liquid overlay rendered in tabletop coordinate space */
  effectsLayer?: React.ReactNode;
  /** Compact camera back button / station badge in top corner */
  topStartHud?: React.ReactNode;
  /** Mini LabBot assistant avatar + 1-sentence reactive speech bubble */
  topEndHud?: React.ReactNode;
  /** Unified sleek bottom dock (3-station quick camera jump, no viewport occlusion) */
  bottomDock?: React.ReactNode;
  /** Bottom-corner signature LabPad virtual tablet trigger */
  labPadTrigger?: React.ReactNode;
  stageRef?: React.RefObject<HTMLDivElement | null>;
}

/**
 * Reusable Labster-Inspired 3D First-Person Virtual Lab Stage (`100dvh`, zero scroll).
 * Supports both live Three.js 3D cleanroom environments with GSAP station camera zoom
 * and dynamically spawned per-test equipment layers with zero floating walls of text.
 */
export function LabBenchStage({
  testId,
  activeStation = 'overview',
  requiredItems,
  sceneSlot,
  renderItem,
  interactiveLayer,
  effectsLayer,
  topStartHud,
  topEndHud,
  bottomDock,
  labPadTrigger,
  stageRef,
}: LabBenchStageProps) {
  const preset = getBenchPresetForTest(testId);
  const activeItems = requiredItems ?? preset.requiredItems;

  return (
    <div
      ref={stageRef}
      data-testid="lab-bench-stage"
      data-test-id={testId}
      data-station={activeStation}
      data-item-count={activeItems.length}
      dir="ltr"
      className="relative flex-1 min-h-0 w-full overflow-hidden select-none touch-none bg-[#EAF3FA]"
    >
      {/* 1. Live 3D Cleanroom Laboratory Canvas (or fallback bright backdrop) */}
      {sceneSlot ? (
        sceneSlot
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#F4F9FD] via-[#FFFDF9] to-[#EBF2F7]"
        />
      )}

      {/* 2. Station-Focused Hands-On Manipulation Layer */}
      {interactiveLayer ? (
        <div className="relative z-10 w-full h-full pointer-events-none">
          {interactiveLayer}
        </div>
      ) : (
        renderItem && (
          <div className="relative z-10 w-full h-full">
            {activeItems.map((itemId) => {
              const placement = preset.placements[itemId];
              if (!placement) return null;
              return (
                <React.Fragment key={itemId}>
                  {renderItem(itemId, placement)}
                </React.Fragment>
              );
            })}
          </div>
        )
      )}

      {/* 3. Real-Time Physical Particles & Pouring Streams Layer */}
      {effectsLayer && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {effectsLayer}
        </div>
      )}

      {/* 4. Top-Corner Minimal Spatial HUD (Back to Bench + Mini LabBot Assistant) */}
      {(topStartHud || topEndHud) && (
        <div className="pointer-events-none absolute inset-x-3 sm:inset-x-4 top-3 z-30 flex items-start justify-between gap-2">
          <div className="pointer-events-auto">{topStartHud}</div>
          <div className="pointer-events-auto">{topEndHud}</div>
        </div>
      )}

      {/* 5 & 6. Unified Non-Overlapping Bottom Station Camera Dock + LabPad Trigger */}
      {(bottomDock || labPadTrigger) && (
        <div className="pointer-events-none absolute inset-x-2 sm:inset-x-5 bottom-2.5 sm:bottom-3 z-30 flex items-center justify-between sm:justify-center gap-1.5">
          {bottomDock && (
            <div className="pointer-events-auto min-w-0 flex-1 sm:flex-initial flex justify-center">
              {bottomDock}
            </div>
          )}
          {labPadTrigger && (
            <div className="pointer-events-auto shrink-0 sm:absolute sm:right-0 sm:bottom-0">
              {labPadTrigger}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
