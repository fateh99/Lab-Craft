import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Atom } from 'lucide-react';
import { parseSdfStructure } from '../../data/scienceTheoryData';
import {
  safeReleasePointerCapture,
  safeSetPointerCapture,
} from '../../utils/svgInteraction';

export interface MoleculeViewerProps {
  /** V2000 SDF structure string */
  sdf?: string;
  /** Optional PDB structure string */
  pdb?: string;
  /** Optional PubChem CID (only fetched if no inline sdf/pdb provided) */
  cid?: string;
  title?: string;
  formula?: string;
  height?: number;
  styleMode?: 'stick' | 'sphere';
}

const ELEMENT_COLORS: Record<string, string> = {
  C: '#334155', // Slate ink carbon
  O: '#F43F5E', // Coral oxygen
  N: '#0EA5E9', // Electric sky nitrogen
  H: '#CBD5E1', // Soft silver hydrogen
  S: '#F59E0B', // Amber sulfur
  P: '#8B5CF6', // Violet phosphorus
};

function canCreateWebGLContext(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Native 3D-projected interactive Canvas ball-and-stick fallback.
 * Automatically activates when WebGL or 3Dmol is unavailable so the viewer
 * never crashes and always remains interactive (drag to rotate).
 */
function CanvasMoleculeFallback({
  sdf,
  height,
}: {
  sdf: string;
  height: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotRef = useRef({ rx: 0.35, ry: 0.45 });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });

  const parsed = useMemo(() => parseSdfStructure(sdf), [sdf]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || parsed.atoms.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Center atoms around origin
    const cx =
      parsed.atoms.reduce((acc, a) => acc + a.x, 0) / parsed.atoms.length;
    const cy =
      parsed.atoms.reduce((acc, a) => acc + a.y, 0) / parsed.atoms.length;
    const cz =
      parsed.atoms.reduce((acc, a) => acc + a.z, 0) / parsed.atoms.length;

    const centered = parsed.atoms.map((a) => ({
      x: a.x - cx,
      y: a.y - cy,
      z: a.z - cz,
      element: a.element,
    }));
    const maxR = Math.max(
      1.2,
      ...centered.map((a) => Math.hypot(a.x, a.y, a.z))
    );

    let rafId = 0;
    const prefersReduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 280;
      const h = canvas.clientHeight || height;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      if (!dragRef.current.active && !prefersReduced) {
        rotRef.current.ry += 0.008;
      }

      const { rx, ry } = rotRef.current;
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);

      const scale = (Math.min(w, h) * 0.36) / maxR;

      const projected = centered.map((a, idx) => {
        const x1 = a.x * cosY - a.z * sinY;
        const z1 = a.x * sinY + a.z * cosY;
        const y2 = a.y * cosX - z1 * sinX;
        const z2 = a.y * sinX + z1 * cosX;
        const perspective = 1 + z2 * 0.06;
        return {
          idx,
          sx: w / 2 + x1 * scale * perspective,
          sy: h / 2 - y2 * scale * perspective,
          z: z2,
          element: a.element,
          radius: (a.element === 'O' ? 7.5 : 8.5) * perspective,
        };
      });

      // Draw bonds first
      ctx.lineCap = 'round';
      parsed.bonds.forEach((b) => {
        const p1 = projected[b.from];
        const p2 = projected[b.to];
        if (!p1 || !p2) return;
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = b.order > 1 ? 3.5 : 2.4;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
      });

      // Painter's algorithm: draw farthest atoms first
      const sorted = [...projected].sort((a, b) => a.z - b.z);
      sorted.forEach((p) => {
        const baseColor = ELEMENT_COLORS[p.element] ?? '#0EA5E9';
        const grad = ctx.createRadialGradient(
          p.sx - p.radius * 0.3,
          p.sy - p.radius * 0.3,
          1,
          p.sx,
          p.sy,
          p.radius
        );
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.35, baseColor);
        grad.addColorStop(1, '#0F172A');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(3, p.radius), 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [height, parsed]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="molecule-canvas-fallback"
      onPointerDown={(e) => {
        dragRef.current = { active: true, x: e.clientX, y: e.clientY };
        safeSetPointerCapture(e.currentTarget, e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.x;
        const dy = e.clientY - dragRef.current.y;
        rotRef.current.ry += dx * 0.012;
        rotRef.current.rx += dy * 0.012;
        dragRef.current.x = e.clientX;
        dragRef.current.y = e.clientY;
      }}
      onPointerUp={(e) => {
        safeReleasePointerCapture(e.currentTarget, e.pointerId);
        dragRef.current.active = false;
      }}
      onPointerCancel={(e) => {
        safeReleasePointerCapture(e.currentTarget, e.pointerId);
        dragRef.current.active = false;
      }}
      onLostPointerCapture={() => {
        dragRef.current.active = false;
      }}
      style={{ height: `${height}px` }}
      className="w-full touch-none cursor-grab active:cursor-grabbing block"
    />
  );
}

/**
 * Reusable interactive 3D Molecule Viewer powered by 3Dmol.js (lazy-imported)
 * with an automatic zero-crash interactive 3D Canvas fallback.
 */
export default function MoleculeViewer({
  sdf = '',
  pdb,
  cid,
  title,
  formula,
  height = 148,
  styleMode = 'stick',
}: MoleculeViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<{
    zoomTo: () => void;
    render: () => void;
    clear: () => void;
    spin?: (axis: string | boolean, speed?: number) => void;
  } | null>(null);

  const [useFallback, setUseFallback] = useState<boolean>(
    () => !canCreateWebGLContext()
  );
  const [engineLabel, setEngineLabel] = useState<'3Dmol' | '3D'>('3Dmol');

  useEffect(() => {
    if (useFallback || !containerRef.current) return;

    let cancelled = false;
    const host = containerRef.current;

    import('3dmol')
      .then((mod) => {
        if (cancelled || !host) return;
        const $3Dmol = (mod.default ?? mod) as {
          createViewer?: (
            el: HTMLElement,
            config?: Record<string, unknown>
          ) => {
            addModel: (data: string, format: string) => void;
            setStyle: (
              sel: Record<string, unknown>,
              style: Record<string, unknown>
            ) => void;
            setBackgroundColor: (color: string, alpha?: number) => void;
            zoomTo: () => void;
            render: () => void;
            clear: () => void;
            spin?: (axis: string | boolean, speed?: number) => void;
          };
          download?: (
            query: string,
            viewer: unknown,
            opts: Record<string, unknown>,
            cb: () => void
          ) => void;
        };

        if (typeof $3Dmol?.createViewer !== 'function') {
          setUseFallback(true);
          setEngineLabel('3D');
          return;
        }

        host.replaceChildren();
        const viewer = $3Dmol.createViewer(host, {
          backgroundColor: '#FFFDF9',
          antialias: true,
        });

        const styleSpec =
          styleMode === 'sphere'
            ? { sphere: { scale: 0.48, colorscheme: 'Jmol' } }
            : {
                stick: { radius: 0.16, colorscheme: 'Jmol' },
                sphere: { scale: 0.28, colorscheme: 'Jmol' },
              };

        const finishRender = () => {
          viewer.setStyle({}, styleSpec);
          viewer.setBackgroundColor('#FFFDF9', 1);
          viewer.zoomTo();
          viewer.render();
          const prefersReduced = window.matchMedia?.(
            '(prefers-reduced-motion: reduce)'
          ).matches;
          if (!prefersReduced && typeof viewer.spin === 'function') {
            viewer.spin('y', 0.45);
          }
          viewerRef.current = viewer;
          setEngineLabel('3Dmol');
        };

        if (pdb) {
          viewer.addModel(pdb, 'pdb');
          finishRender();
        } else if (sdf) {
          viewer.addModel(sdf, 'sdf');
          finishRender();
        } else {
          // Offline-first & strict CSP: never issue remote PubChem requests
          setUseFallback(true);
          setEngineLabel('3D');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUseFallback(true);
          setEngineLabel('3D');
        }
      });

    return () => {
      cancelled = true;
      try {
        viewerRef.current?.spin?.(false);
        viewerRef.current?.clear();
        const canvas = host.querySelector('canvas');
        const gl =
          canvas?.getContext('webgl2') || canvas?.getContext('webgl');
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Ignore WebGL cleanup noise
      }
      host.replaceChildren();
      viewerRef.current = null;
    };
  }, [cid, pdb, sdf, styleMode, useFallback]);

  const handleReset = () => {
    try {
      viewerRef.current?.zoomTo();
      viewerRef.current?.render();
    } catch {
      // Ignore if fallback active
    }
  };

  return (
    <div
      data-testid="molecule-viewer"
      className="rounded-xl border border-slate-200 bg-[#FFFDF9] overflow-hidden"
    >
      {(title || formula) && (
        <div className="px-2.5 py-1.5 border-b border-slate-200/80 bg-slate-50/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Atom
              className="w-3.5 h-3.5 text-sky-600 shrink-0"
              aria-hidden="true"
            />
            {title && (
              <span className="text-[11px] font-extrabold text-slate-800 truncate">
                {title}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {formula && (
              <span
                dir="ltr"
                className="font-lab-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800"
              >
                {formula}
              </span>
            )}
            <span
              dir="ltr"
              className="font-lab-mono text-[9px] font-bold text-slate-400"
            >
              {engineLabel}
            </span>
            {!useFallback && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset 3D view"
                className="p-0.5 rounded text-slate-400 hover:text-slate-700"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        dir="ltr"
        className="relative w-full overflow-hidden"
        style={{ height: `${height}px` }}
      >
        {useFallback ? (
          <CanvasMoleculeFallback sdf={sdf} height={height} />
        ) : (
          <div
            ref={containerRef}
            data-testid="molecule-3dmol-stage"
            className="w-full h-full touch-none"
          />
        )}
      </div>
    </div>
  );
}
