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
  formatNotice,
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

test('sanitizeConfig falls back cleanly on invalid values, zero step, and lang', () => {
  const cfg = sanitizeConfig({
    prefix: 123,
    suffix: null,
    start: 'not-a-number',
    step: 0,
    padLength: 99,
    skipRenamed: 'yes',
    onlyComponents: 'no',
    sortMode: 'unknown',
    lang: 'fr'
  });

  assert.deepEqual(cfg, {
    prefix: '',
    suffix: '',
    start: 1,
    step: 1,
    padLength: 8,
    skipRenamed: true,
    onlyComponents: false,
    sortMode: 'visual-row',
    lang: 'zh'
  });

  assert.equal(sanitizeConfig({ lang: 'en' }).lang, 'en');
  assert.equal(sanitizeConfig({}).lang, 'zh');
});

test('formatNotice renders Chinese and English messages cleanly', () => {
  assert.equal(
    formatNotice('zh', { key: 'ready', params: { name: '1' } }),
    '就绪：点击第 1 个组件将命名为 1'
  );
  assert.equal(
    formatNotice('en', { key: 'ready', params: { name: '1' } }),
    'Ready: click your 1st layer to rename it to 1'
  );
  assert.equal(
    formatNotice('zh', { key: 'renamed', params: { oldName: 'Card', newName: '2' } }),
    '已改名：「Card」→「2」'
  );
  assert.equal(
    formatNotice('en', { key: 'renamed', params: { oldName: 'Card', newName: '2' } }),
    'Renamed: "Card" → "2"'
  );
  assert.equal(
    formatNotice('zh', {
      key: 'skip-already-renamed',
      params: { name: '2', existingName: '2' }
    }),
    '已跳过「2」：本轮已改名为 2'
  );
  assert.equal(
    formatNotice('en', {
      key: 'skip-already-renamed',
      params: { name: '2', existingName: '2' }
    }),
    'Skipped "2": already renamed to 2'
  );
  assert.equal(
    formatNotice('en', { key: 'batch-done', params: { count: 1 } }),
    'Batch renamed 1 layer'
  );
  assert.equal(
    formatNotice('en', { key: 'batch-done', params: { count: 4 } }),
    'Batch renamed 4 layers'
  );
  assert.equal(
    formatNotice('zh', { key: 'undo-done', params: { count: 2, nextName: '01' } }),
    '已撤回上一步（恢复 2 个图层，下一个序号为 01）'
  );
  assert.equal(
    formatNotice('en', { key: 'undo-done', params: { count: 2, nextName: '01' } }),
    'Undid last rename (restored 2, next: 01)'
  );
  assert.equal(
    formatNotice('zh', { key: 'reset-done', params: { nextName: '1' } }),
    '已重置计数为 1'
  );
  assert.equal(
    formatNotice('en', { key: 'reset-done', params: { nextName: '1' } }),
    'Counter reset to 1'
  );
  assert.equal(formatNotice('zh', { key: 'lang-changed' }), '已切换界面语言为简体中文');
  assert.equal(
    formatNotice('en', { key: 'lang-changed' }),
    'Switched interface language to English'
  );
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

  assert.deepEqual(
    computeClickRenameTargets([compA], new Set(), new Map(), {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'rename', target: compA }
  );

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

  assert.deepEqual(
    computeClickRenameTargets([compA, compB], new Set(['a']), renamedMap, {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'rename', target: compB }
  );

  assert.deepEqual(
    computeClickRenameTargets([compA, compB, frameC], new Set(), new Map(), {
      skipRenamed: true,
      onlyComponents: false
    }),
    { action: 'multi-select', count: 3 }
  );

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

  const c1 = { id: 'c1', absoluteBoundingBox: { x: 10, y: 200 } };
  const c2 = { id: 'c2', absoluteBoundingBox: { x: 18, y: 20 } };
  const c3 = { id: 'c3', absoluteBoundingBox: { x: 120, y: 50 } };
  const colSorted = sortNodes([c1, c2, c3], 'visual-col');
  assert.deepEqual(
    colSorted.map((n) => n.id),
    ['c2', 'c1', 'c3']
  );

  const selSorted = sortNodes([n1, n2, n3], 'selection', ['n3', 'n1', 'n2']);
  assert.deepEqual(
    selSorted.map((n) => n.id),
    ['n3', 'n1', 'n2']
  );

  const root = { children: [] };
  const la = { id: 'la', parent: root };
  const lb = { id: 'lb', parent: root };
  const lc = { id: 'lc', parent: root };
  root.children = [la, lb, lc];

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

test('ui.html script block compiles and includes zh/en i18n with language toggle', () => {
  const uiPath = path.join(projectDir, 'ui.html');
  const html = fs.readFileSync(uiPath, 'utf8');
  const match = html.match(/<script>([\s\S]*?)<\/script>/i);
  assert.ok(match, 'ui.html must contain a <script> block');
  assert.doesNotThrow(() => {
    new vm.Script(match[1], { filename: 'ui.html' });
  });
  assert.ok(html.includes('toggle-lang'));
  assert.ok(html.includes('zh: {'));
  assert.ok(html.includes('en: {'));
  assert.ok(fs.existsSync(path.join(projectDir, 'README.en.md')));
});
