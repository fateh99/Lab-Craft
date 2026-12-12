import { MissionDefinition } from '../types/lab';

export interface ResolvedMissionAccess {
  /** True when the user can launch the mission directly onto the interactive bench */
  canLaunch: boolean;
  /** True when the mission is shown as PRO locked */
  isLockedPro: boolean;
  /** True when shown as a free coming-soon instrument preview (for normal users) */
  isComingSoonPreview: boolean;
  /** True when unlocked specifically via active Admin View */
  unlockedByAdmin: boolean;
}

/**
 * Resolves effective mission lock/unlock status for a card or modal.
 * When Admin Mode is active (and not simulating a normal user), all PRO and
 * coming-soon missions unlock freely across both Lab Tests and Instruments.
 */
export function resolveMissionAccess(
  mission: MissionDefinition,
  adminUnlockedView: boolean
): ResolvedMissionAccess {
  if (adminUnlockedView) {
    return {
      canLaunch: true,
      isLockedPro: false,
      isComingSoonPreview: false,
      unlockedByAdmin: !mission.isFree || Boolean(mission.comingSoonPreview),
    };
  }

  const isLockedPro = !mission.isFree;
  const isComingSoonPreview = Boolean(mission.isFree && mission.comingSoonPreview);

  return {
    canLaunch: mission.isFree && !isComingSoonPreview,
    isLockedPro,
    isComingSoonPreview,
    unlockedByAdmin: false,
  };
}
