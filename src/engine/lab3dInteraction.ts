import { LabStationId } from './lab3dEngine';

export type Draggable3DToolId =
  | 'raw_cap'
  | 'spatula'
  | 'prep_foil'
  | 'solvent_bottle'
  | 'volumetric_flask'
  | 'folded_cone'
  | 'syringe_tool'
  | 'hplc_ready_vial';

export type DropTarget3DId =
  | 'raw_bottle'
  | 'balance_foil'
  | 'volumetric_flask'
  | 'ultrasonic_bath'
  | 'funnel_beaker'
  | 'prep_vial'
  | 'hplc_autosampler';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface TargetZone3D {
  id: DropTarget3DId;
  pos: Vec3Tuple;
  radius: number;
}

/**
 * Valid 3D drop/interaction targets for each directly draggable 3D lab tool.
 */
export function getValid3DTargetsForTool(
  tool: Draggable3DToolId
): DropTarget3DId[] {
  switch (tool) {
    case 'spatula':
      return ['raw_bottle', 'balance_foil'];
    case 'prep_foil':
      return ['volumetric_flask'];
    case 'solvent_bottle':
      return ['volumetric_flask'];
    case 'volumetric_flask':
      return ['ultrasonic_bath', 'funnel_beaker'];
    case 'folded_cone':
      return ['funnel_beaker'];
    case 'syringe_tool':
      return ['funnel_beaker', 'prep_vial'];
    case 'hplc_ready_vial':
      return ['hplc_autosampler'];
    case 'raw_cap':
    default:
      return [];
  }
}

/**
 * Finds the nearest valid 3D target within horizontal XZ proximity (with gentle Y allowance)
 * so touch dragging 3D objects over bottles, balance pans, flasks, or autosampler slots feels effortless.
 */
export function findNearest3DTarget(
  tool: Draggable3DToolId,
  worldPos: Vec3Tuple,
  zones: TargetZone3D[]
): DropTarget3DId | null {
  const allowed = new Set(getValid3DTargetsForTool(tool));
  let bestId: DropTarget3DId | null = null;
  let bestDist = Infinity;

  for (const zone of zones) {
    if (!allowed.has(zone.id)) continue;
    const dx = worldPos.x - zone.pos.x;
    const dz = worldPos.z - zone.pos.z;
    const horizDist = Math.hypot(dx, dz);
    if (horizDist <= zone.radius && horizDist < bestDist) {
      bestDist = horizDist;
      bestId = zone.id;
    }
  }
  return bestId;
}

/**
 * Clamps a dragged 3D tool position to the active workstation's bench bounds
 * so a dragged 3D object never flies off-screen or clips through the cleanroom wall.
 */
export function clamp3DDragPosition(
  station: Exclude<LabStationId, 'overview'>,
  pos: Vec3Tuple
): Vec3Tuple {
  const bounds: Record<
    Exclude<LabStationId, 'overview'>,
    { minX: number; maxX: number; minZ: number; maxZ: number }
  > = {
    weighing: { minX: -3.45, maxX: -1.45, minZ: -0.65, maxZ: 0.92 },
    prep: { minX: -1.35, maxX: 1.35, minZ: -0.68, maxZ: 0.92 },
    hplc: { minX: 1.45, maxX: 3.35, minZ: -0.55, maxZ: 0.85 },
  };
  const b = bounds[station];
  return {
    x: Math.max(b.minX, Math.min(b.maxX, pos.x)),
    y: pos.y,
    z: Math.max(b.minZ, Math.min(b.maxZ, pos.z)),
  };
}
