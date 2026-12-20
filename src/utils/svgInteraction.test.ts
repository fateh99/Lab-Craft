import test from 'node:test';
import assert from 'node:assert/strict';
import { getSvgPoint, SvgCoordinateTarget } from './svgInteraction';

interface Matrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

function makeInvertibleMatrix(m: Matrix2D) {
  return {
    ...m,
    inverse(): Matrix2D {
      const det = m.a * m.d - m.b * m.c;
      if (Math.abs(det) < 1e-12) {
        throw new Error('Matrix is not invertible');
      }
      return {
        a: m.d / det,
        b: -m.b / det,
        c: -m.c / det,
        d: m.a / det,
        e: (m.c * m.f - m.d * m.e) / det,
        f: (m.b * m.e - m.a * m.f) / det,
      };
    },
  };
}

function approxEqual(actual: number, expected: number, eps = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `Expected ${actual} to be within ${eps} of ${expected}`
  );
}

test('getSvgPoint maps identity screen CTM accurately', () => {
  const svg: SvgCoordinateTarget = {
    getScreenCTM: () => makeInvertibleMatrix({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 500 }),
  };

  const pt = getSvgPoint(svg, 320, 180);
  approxEqual(pt.x, 320);
  approxEqual(pt.y, 180);
});

test('getSvgPoint maps scaled and translated screen CTM (including 390x844 mobile viewport)', () => {
  // SVG scaled by 0.5 and translated by (20, 120) inside a 390x844 mobile screen
  const svg: SvgCoordinateTarget = {
    getScreenCTM: () => makeInvertibleMatrix({ a: 0.5, b: 0, c: 0, d: 0.5, e: 20, f: 120 }),
    getBoundingClientRect: () => ({ left: 20, top: 120, width: 350, height: 250 }),
  };

  const pt = getSvgPoint(svg, 195, 245);
  approxEqual(pt.x, 350); // (195 - 20) / 0.5
  approxEqual(pt.y, 250); // (245 - 120) / 0.5

  // With -24px touch lift offset
  const touchPt = getSvgPoint(svg, 195, 245, { offsetY: -24 });
  approxEqual(touchPt.x, 350);
  approxEqual(touchPt.y, 202); // (221 - 120) / 0.5
});

test('getSvgPoint handles 90-degree rotated viewport CTM where a=0 and d=0', () => {
  // 90° clockwise rotation: (x', y') = (-y + 400, x + 50)
  const svg: SvgCoordinateTarget = {
    getScreenCTM: () => makeInvertibleMatrix({ a: 0, b: 1, c: -1, d: 0, e: 400, f: 50 }),
    createSVGPoint: () => {
      const p = {
        x: 0,
        y: 0,
        matrixTransform(inv?: Matrix2D) {
          const m = inv ?? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
          return {
            x: p.x * m.a + p.y * m.c + m.e,
            y: p.x * m.b + p.y * m.d + m.f,
          };
        },
      };
      return p;
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
  };

  // User coordinate (100, 150) transforms to screen (250, 150)
  const pt = getSvgPoint(svg, 250, 150);
  approxEqual(pt.x, 100);
  approxEqual(pt.y, 150);
});

test('getSvgPoint falls back cleanly to bounding box when getScreenCTM returns null', () => {
  // 390px wide container displaying 960x500 viewBox with xMidYMid meet letterboxing
  // scale = min(390/960, 400/500) = 0.40625, renderedW = 390, renderedH = 203.125
  // offsetX = 10, offsetY = 50 + (400 - 203.125)/2 = 148.4375
  const svg: SvgCoordinateTarget = {
    getScreenCTM: () => null,
    getBoundingClientRect: () => ({ left: 10, top: 50, width: 390, height: 400 }),
    viewBox: { baseVal: { x: 0, y: 0, width: 960, height: 500 } },
    getAttribute: (name) => (name === 'preserveAspectRatio' ? 'xMidYMid meet' : null),
  };

  // Center of container must map to exact center of viewBox (480, 250)
  const center = getSvgPoint(svg, 205, 250);
  approxEqual(center.x, 480);
  approxEqual(center.y, 250);
});

test('getSvgPoint falls back cleanly when CTM is non-invertible or throws', () => {
  const singularSvg: SvgCoordinateTarget = {
    getScreenCTM: () => ({
      a: 0,
      b: 0,
      c: 0,
      d: 0,
      e: 0,
      f: 0,
      inverse: () => {
        throw new Error('DOMException: Matrix not invertible');
      },
    }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 220, height: 220 }),
    getAttribute: (name) => (name === 'viewBox' ? '-110 -110 220 220' : null),
  };

  const center = getSvgPoint(singularSvg, 110, 110);
  approxEqual(center.x, 0);
  approxEqual(center.y, 0);

  const corner = getSvgPoint(singularSvg, 0, 220);
  approxEqual(corner.x, -110);
  approxEqual(corner.y, 110);

  const throwingSvg: SvgCoordinateTarget = {
    getScreenCTM: () => {
      throw new Error('CTM unavailable');
    },
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 400, height: 200 }),
  };

  const fallback = getSvgPoint(throwingSvg, 210, 120, {
    viewBox: { x: 0, y: 0, width: 800, height: 400 },
  });
  approxEqual(fallback.x, 400);
  approxEqual(fallback.y, 200);
});

test('getSvgPoint handles null svg element and zero-sized bounding rect safely', () => {
  const nullPt = getSvgPoint(null, 100, 100, {
    viewBox: { x: 0, y: 0, width: 420, height: 560 },
  });
  assert.deepEqual(nullPt, { x: 210, y: 280 });

  const collapsedSvg: SvgCoordinateTarget = {
    getScreenCTM: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    viewBox: { baseVal: { x: -50, y: -50, width: 100, height: 100 } },
  };
  assert.deepEqual(getSvgPoint(collapsedSvg, 12, 34), { x: 0, y: 0 });
});

test('getSvgPoint supports preserveAspectRatio="none" in fallback mode', () => {
  const svg: SvgCoordinateTarget = {
    getScreenCTM: () => null,
    getBoundingClientRect: () => ({ left: 20, top: 40, width: 200, height: 100 }),
    getAttribute: (name) => {
      if (name === 'viewBox') return '0 0 400 400';
      if (name === 'preserveAspectRatio') return 'none';
      return null;
    },
  };

  const pt = getSvgPoint(svg, 120, 90);
  approxEqual(pt.x, 200);
  approxEqual(pt.y, 200);
});
