import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

test('src/index.css avoids size-containment collapse and enforces non-zero Petri dish fallbacks', () => {
  const css = readProjectFile('src/index.css').replace(/\/\*[\s\S]*?\*\//g, '');

  // container-type: size collapses auto-height flex parents to 0px x 0px in production
  assert.doesNotMatch(
    css,
    /container-type\s*:\s*size/i,
    'src/index.css must not use container-type: size on Petri dish containers'
  );

  // .studio-square-fit-inner must guarantee explicit minimum dimensions and visible backfaces
  const innerMatch = css.match(/\.studio-square-fit-inner\s*\{[\s\S]*?\}/);
  assert.ok(innerMatch, '.studio-square-fit-inner rule must exist');
  const innerRule = innerMatch[0];
  assert.match(innerRule, /min-width:\s*260px/);
  assert.match(innerRule, /min-height:\s*260px/);
  assert.match(innerRule, /flex-shrink:\s*0/);
  assert.match(innerRule, /backface-visibility:\s*visible/);
});

test('PetriDishCanvas uses unified Pointer Events, explicit block sizing, and crosshair cursor', () => {
  const src = readProjectFile('src/components/PetriDishCanvas.tsx');

  // Unified Pointer Events with pointer capture and no legacy touch-only handlers
  assert.match(src, /onPointerDown=\{handlePointerDown\}/);
  assert.match(src, /onPointerMove=\{handlePointerMove\}/);
  assert.match(src, /onPointerUp=\{finishStroke\}/);
  assert.match(src, /onPointerCancel=\{finishStroke\}/);
  assert.match(src, /setPointerCapture/);
  assert.doesNotMatch(src, /onTouchStart|onTouchMove|onTouchEnd/);

  // Explicit inline dimensions and display: block so canvas never collapses
  assert.match(src, /width:\s*'100%'/);
  assert.match(src, /height:\s*'100%'/);
  assert.match(src, /display:\s*'block'/);
  assert.match(src, /touchAction:\s*'none'/);
  assert.match(src, /backfaceVisibility:\s*'visible'/);
  assert.match(src, /cursor-crosshair/);
  assert.match(src, /rect\.width <= 0 \|\| rect\.height <= 0/);
});

test('FreeformWorkbench enforces non-collapsing Petri dish stage, safe flip, and mouse/touch plate drag', () => {
  const src = readProjectFile('src/components/FreeformWorkbench.tsx');

  // Explicit pixel fallbacks on the Petri dish stage
  assert.match(src, /data-testid="petri-dish-stage"/);
  assert.match(src, /minWidth:\s*'260px'/);
  assert.match(src, /minHeight:\s*'260px'/);
  assert.match(src, /shrink-0 aspect-square/);

  // Separate flip frame with visible backface so flip never hides the dish
  assert.match(src, /data-testid="petri-flip-frame"/);
  assert.match(src, /plateInverted \? 'rotate\(180deg\)' : 'rotate\(0deg\)'/);
  assert.match(src, /backfaceVisibility:\s*'visible'/);

  // Unified pointer dragging on both drag handle and closed lid overlay
  assert.match(src, /data-testid="drag-active-plate"/);
  assert.match(src, /data-testid="target-lid-overlay"/);
  assert.match(src, /cursor-grab active:cursor-grabbing/);
  const activePlateStarts = src.match(/startDrag\(\{\s*kind:\s*'active-plate'\s*\},\s*e\)/g) ?? [];
  assert.ok(
    activePlateStarts.length >= 2,
    'Both the drag handle and closed dish lid must allow dragging the plate to the incubator'
  );
  assert.doesNotMatch(src, /onTouchStart|onTouchMove|onTouchEnd/);
});

test('useTactileBenchGesture does not bind conflicting drag listeners when drag spring is disabled', () => {
  const src = readProjectFile('src/hooks/useTactileBenchGesture.ts');
  assert.match(src, /if \(enableDragSpring\)/);
});

test('vercel.json retains all security headers and PWA cache-busting headers', () => {
  const vercelRaw = readProjectFile('vercel.json');
  const config = JSON.parse(vercelRaw) as {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };

  const globalRule = config.headers.find((h) => h.source === '/(.*)');
  assert.ok(globalRule, 'Global /(.*) security header rule must remain intact');

  const headerKeys = new Set(globalRule.headers.map((h) => h.key));
  for (const requiredKey of [
    'Content-Security-Policy',
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
  ]) {
    assert.ok(
      headerKeys.has(requiredKey),
      `Security header ${requiredKey} must remain in vercel.json`
    );
  }

  const swRule = config.headers.find((h) => h.source === '/sw.js');
  assert.ok(swRule, '/sw.js no-cache rule must remain intact');
});
