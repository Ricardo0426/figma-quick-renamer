import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const projectDir = path.resolve(import.meta.dirname, '..');
const {
  DEFAULT_CONFIG,
  sanitizeConfig,
  formatName,
  isComponentLike,
  sortNodes,
  computeClickRenameTargets
} = require(path.join(projectDir, 'code.js'));

test('formatName handles sequential numbers, padding, prefix/suffix, and negatives', () => {
  assert.equal(formatName(1, DEFAULT_CONFIG), '1');
  assert.equal(formatName(2, DEFAULT_CONFIG), '2');
  assert.equal(formatName(3, DEFAULT_CONFIG), '3');

  assert.equal(formatName(1, { padLength: 2 }), '01');
  assert.equal(formatName(5, { padLength: 3 }), '005');
  assert.equal(
    formatName(7, { prefix: 'Card_', suffix: '_v2', padLength: 2 }),
    'Card_07_v2'
  );
  assert.equal(formatName(-1, { padLength: 2 }), '-01');
  assert.equal(formatName(-12, { prefix: 'Item-', padLength: 3 }), 'Item--012');
});

test('sanitizeConfig falls back cleanly on invalid values and zero step', () => {
  const cfg = sanitizeConfig({
    prefix: 123,
    suffix: null,
    start: 'not-a-number',
    step: 0,
    padLength: 99,
    skipRenamed: 'yes',
    onlyComponents: 'no',
    sortMode: 'unknown'
  });

  assert.deepEqual(cfg, {
    prefix: '',
    suffix: '',
    start: 1,
    step: 1,
    padLength: 8,
    skipRenamed: true,
    onlyComponents: false,
    sortMode: 'visual-row'
  });
});

test('isComponentLike identifies COMPONENT, COMPONENT_SET, and INSTANCE', () => {
  assert.equal(isComponentLike({ type: 'COMPONENT' }), true);
  assert.equal(isComponentLike({ type: 'COMPONENT_SET' }), true);
  assert.equal(isComponentLike({ type: 'INSTANCE' }), true);
  assert.equal(isComponentLike({ type: 'FRAME' }), false);
  assert.equal(isComponentLike({ type: 'RECTANGLE' }), false);
  assert.equal(isComponentLike({ type: 'TEXT' }), false);
  assert.equal(isComponentLike(null), false);
});

test('computeClickRenameTargets handles click-to-rename state transitions', () => {
  const compA = { id: 'a', name: 'Comp A', type: 'COMPONENT' };
  const compB = { id: 'b', name: 'Comp B', type: 'INSTANCE' };
  const frameC = { id: 'c', name: 'Frame C', type: 'FRAME' };

  // 1. Single newly selected node -> rename
  assert.deepEqual(
    computeClickRenameTargets([compA], new Set(), new Map(), {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'rename', target: compA }
  );

  // 2. Empty selection or no new selection -> none
  assert.deepEqual(
    computeClickRenameTargets([], new Set(['a']), new Map(), {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'none' }
  );
  assert.deepEqual(
    computeClickRenameTargets([compA], new Set(['a']), new Map(), {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'none' }
  );

  // 3. Re-clicking already renamed node with skipRenamed: true vs false
  const renamedMap = new Map([['a', '1']]);
  assert.deepEqual(
    computeClickRenameTargets([compA], new Set(), renamedMap, {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'skip-already-renamed', node: compA, existingName: '1' }
  );
  assert.deepEqual(
    computeClickRenameTargets([compA], new Set(), renamedMap, {
      skipRenamed: false,
      onlyComponents: false
    }),
    { action: 'rename', target: compA }
  );

  // 4. Shift-clicking a 2nd node while 1st stays selected -> rename only the newly added node
  assert.deepEqual(
    computeClickRenameTargets([compA, compB], new Set(['a']), renamedMap, {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'rename', target: compB }
  );

  // 5. Marquee selecting multiple new nodes at once -> multi-select guard
  assert.deepEqual(
    computeClickRenameTargets([compA, compB, frameC], new Set(), new Map(), {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'multi-select', count: 3 }
  );

  // 6. onlyComponents filter
  assert.deepEqual(
    computeClickRenameTargets([frameC], new Set(), new Map(), {
      skipRenamed: true,
      onlyComponents: true
    }),
    { action: 'skip-filtered', node: frameC }
  );
  assert.deepEqual(
    computeClickRenameTargets([compB], new Set(), new Map(), {
      skipRenamed: true,
      onlyComponents: true
    }),
    { action: 'rename', target: compB }
  );
});

test('sortNodes sorts visual-row, visual-col, selection, and layer orders deterministically', () => {
  // Staggered row 1 (y: 10, 18, 22 -> within 12px anchor tolerance of y=10)
  // Row 2 (y: 100, 105)
  const n1 = { id: 'n1', absoluteBoundingBox: { x: 200, y: 10 } };
  const n2 = { id: 'n2', absoluteBoundingBox: { x: 20, y: 22 } };
  const n3 = { id: 'n3', absoluteBoundingBox: { x: 110, y: 18 } };
  const n4 = { id: 'n4', absoluteBoundingBox: { x: 50, y: 105 } };
  const n5 = { id: 'n5', absoluteBoundingBox: { x: 150, y: 100 } };

  const rowSorted = sortNodes([n1, n2, n3, n4, n5], 'visual-row');
  assert.deepEqual(
    rowSorted.map((n) => n.id),
    ['n2', 'n3', 'n1', 'n4', 'n5']
  );

  // visual-col: col 1 (x=20, tolerance 12 -> x=20), col 2 (x=50), col 3 (x=110), col 4 (x=150), col 5 (x=200)
  const c1 = { id: 'c1', absoluteBoundingBox: { x: 10, y: 200 } };
  const c2 = { id: 'c2', absoluteBoundingBox: { x: 18, y: 20 } };
  const c3 = { id: 'c3', absoluteBoundingBox: { x: 120, y: 50 } };
  const colSorted = sortNodes([c1, c2, c3], 'visual-col');
  assert.deepEqual(
    colSorted.map((n) => n.id),
    ['c2', 'c1', 'c3']
  );

  // selection order
  const selSorted = sortNodes([n1, n2, n3], 'selection', ['n3', 'n1', 'n2']);
  assert.deepEqual(
    selSorted.map((n) => n.id),
    ['n3', 'n1', 'n2']
  );

  // layer-asc (top-to-bottom in Figma panel) vs layer-desc
  const root = { children: [] };
  const la = { id: 'la', parent: root };
  const lb = { id: 'lb', parent: root };
  const lc = { id: 'lc', parent: root };
  root.children = [la, lb, lc]; // lc is top of Figma Layers panel

  assert.deepEqual(
    sortNodes([la, lb, lc], 'layer-asc').map((n) => n.id),
    ['lc', 'lb', 'la']
  );
  assert.deepEqual(
    sortNodes([la, lb, lc], 'layer-desc').map((n) => n.id),
    ['la', 'lb', 'lc']
  );
});

test('manifest.json is valid and has required Figma plugin fields', () => {
  const manifestPath = path.join(projectDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(typeof manifest.name, 'string');
  assert.equal(typeof manifest.id, 'string');
  assert.equal(manifest.api, '1.0.0');
  assert.equal(manifest.main, 'code.js');
  assert.equal(manifest.ui, 'ui.html');
  assert.ok(Array.isArray(manifest.editorType) && manifest.editorType.includes('figma'));
  assert.equal(manifest.documentAccess, 'dynamic-page');
});

test('ui.html script block compiles without syntax errors', () => {
  const uiPath = path.join(projectDir, 'ui.html');
  const html = fs.readFileSync(uiPath, 'utf8');
  const match = html.match(/<script>([\s\S]*?)<\/script>/i);
  assert.ok(match, 'ui.html must contain a <script> block');
  assert.doesNotThrow(() => {
    new vm.Script(match[1], { filename: 'ui.html' });
  });
});
