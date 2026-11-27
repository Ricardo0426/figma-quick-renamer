'use strict';

// ============================================================================
// Section A: Pure Helper Functions (QuickJS-safe & unit-tested)
// ============================================================================

var DEFAULT_CONFIG = {
  prefix: '',
  suffix: '',
  start: 1,
  step: 1,
  padLength: 0,
  skipRenamed: true,
  onlyComponents: false,
  sortMode: 'visual-row',
  lang: 'zh'
};

var VALID_SORT_MODES = [
  'visual-row',
  'visual-col',
  'selection',
  'layer-asc',
  'layer-desc'
];

function toFiniteInt(value, fallback) {
  if (typeof value === 'string' && value.trim() === '') {
    return fallback;
  }
  var num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.trunc(num);
}

function sanitizeConfig(raw) {
  var src = raw && typeof raw === 'object' ? raw : {};
  var start = toFiniteInt(src.start, DEFAULT_CONFIG.start);
  var step = toFiniteInt(src.step, DEFAULT_CONFIG.step);
  if (step === 0) {
    step = DEFAULT_CONFIG.step;
  }

  var padLength = toFiniteInt(src.padLength, DEFAULT_CONFIG.padLength);
  if (padLength < 0) {
    padLength = 0;
  } else if (padLength > 8) {
    padLength = 8;
  }

  var sortMode =
    typeof src.sortMode === 'string' && VALID_SORT_MODES.indexOf(src.sortMode) !== -1
      ? src.sortMode
      : DEFAULT_CONFIG.sortMode;

  return {
    prefix: typeof src.prefix === 'string' ? src.prefix : DEFAULT_CONFIG.prefix,
    suffix: typeof src.suffix === 'string' ? src.suffix : DEFAULT_CONFIG.suffix,
    start: start,
    step: step,
    padLength: padLength,
    skipRenamed:
      typeof src.skipRenamed === 'boolean'
        ? src.skipRenamed
        : DEFAULT_CONFIG.skipRenamed,
    onlyComponents:
      typeof src.onlyComponents === 'boolean'
        ? src.onlyComponents
        : DEFAULT_CONFIG.onlyComponents,
    sortMode: sortMode,
    lang: src.lang === 'en' ? 'en' : 'zh'
  };
}

function formatName(index, config) {
  var cfg = sanitizeConfig(config);
  var n = toFiniteInt(index, cfg.start);
  var isNeg = n < 0;
  var absStr = String(Math.abs(n));
  var padded = cfg.padLength > 0 ? absStr.padStart(cfg.padLength, '0') : absStr;
  return cfg.prefix + (isNeg ? '-' + padded : padded) + cfg.suffix;
}

function formatNotice(lang, notice) {
  if (!notice || typeof notice !== 'object' || !notice.key) {
    return '';
  }
  var isEn = lang === 'en';
  var p = notice.params && typeof notice.params === 'object' ? notice.params : {};

  switch (notice.key) {
    case 'ready':
      return isEn
        ? 'Ready: click your 1st layer to rename it to ' + p.name
        : '就绪：点击第 1 个组件将命名为 ' + p.name;
    case 'renamed':
      return isEn
        ? 'Renamed: "' + p.oldName + '" → "' + p.newName + '"'
        : '已改名：「' + p.oldName + '」→「' + p.newName + '」';
    case 'rename-error':
      return isEn
        ? 'Could not rename "' + p.oldName + '": ' + p.reason
        : '无法修改「' + p.oldName + '」的名称：' + p.reason;
    case 'skip-already-renamed':
      return isEn
        ? 'Skipped "' + p.name + '": already renamed to ' + p.existingName
        : '已跳过「' + p.name + '」：本轮已改名为 ' + p.existingName;
    case 'skip-filtered':
      return isEn
        ? 'Ignored non-component layer "' + p.name + '"'
        : '已忽略非组件图层「' + p.name + '」';
    case 'multi-select':
      return isEn
        ? 'Selected ' + p.count + ' layers — switch to Batch to rename all'
        : '一次选中了 ' + p.count + ' 个图层，如需批量改名请切换到「批量改名」';
    case 'mode-click':
      return isEn ? 'Switched to Click-to-Rename mode' : '已切换到点选改名模式';
    case 'mode-batch':
      return isEn
        ? 'Batch mode: select layers and click Rename'
        : '已切换到批量改名模式，框选多个图层后点击执行';
    case 'listen-on':
      return isEn
        ? 'Listening resumed: click any layer to rename'
        : '已开启点选监听：点击组件即可自动改名';
    case 'listen-off':
      return isEn
        ? 'Listening paused: clicking layers will not rename'
        : '已暂停点选监听：现在点击图层不会改名';
    case 'single-need-one':
      return isEn ? 'Select exactly 1 layer to rename' : '请先只选中 1 个图层再执行单项改名';
    case 'single-filtered':
      return isEn
        ? 'Blocked by "Components & instances only" filter'
        : '当前开启了“仅改名组件 / 实例”，无法改名该图层';
    case 'batch-empty':
      return isEn ? 'No eligible layers selected' : '没有可改名的选中图层';
    case 'batch-done':
      return isEn
        ? 'Batch renamed ' + p.count + (p.count === 1 ? ' layer' : ' layers')
        : '已批量改名 ' + p.count + ' 个图层';
    case 'batch-failed':
      return isEn ? 'Failed to rename selected layers' : '未能修改选中图层的名称';
    case 'undo-empty':
      return isEn ? 'Nothing to undo' : '没有可撤回的操作';
    case 'undo-done':
      return isEn
        ? 'Undid last rename (restored ' + p.count + ', next: ' + p.nextName + ')'
        : '已撤回上一步（恢复 ' + p.count + ' 个图层，下一个序号为 ' + p.nextName + '）';
    case 'undo-deleted':
      return isEn
        ? 'Counter reverted (original layer may have been deleted)'
        : '已撤回序号计数（原图层可能已被删除）';
    case 'reset-done':
      return isEn ? 'Counter reset to ' + p.nextName : '已重置计数为 ' + p.nextName;
    case 'lang-changed':
      return isEn ? 'Switched interface language to English' : '已切换界面语言为简体中文';
    default:
      return '';
  }
}

function isComponentLike(node) {
  return Boolean(
    node &&
      (node.type === 'COMPONENT' ||
        node.type === 'COMPONENT_SET' ||
        node.type === 'INSTANCE')
  );
}

function getNodeCoords(node) {
  if (node && node.absoluteBoundingBox && typeof node.absoluteBoundingBox === 'object') {
    var box = node.absoluteBoundingBox;
    return {
      x: typeof box.x === 'number' && Number.isFinite(box.x) ? box.x : 0,
      y: typeof box.y === 'number' && Number.isFinite(box.y) ? box.y : 0
    };
  }
  return {
    x: node && typeof node.x === 'number' && Number.isFinite(node.x) ? node.x : 0,
    y: node && typeof node.y === 'number' && Number.isFinite(node.y) ? node.y : 0
  };
}

function getLayerIndexPath(node) {
  var path = [];
  var current = node;
  var guard = 0;

  while (current && current.parent && guard < 128) {
    guard += 1;
    var parent = current.parent;
    if (!parent.children || typeof parent.children.indexOf !== 'function') {
      break;
    }
    var idx = parent.children.indexOf(current);
    if (idx === -1) {
      break;
    }
    path.push(idx);
    current = parent;
  }

  path.reverse();
  return path;
}

function compareLayerPaths(aPath, bPath) {
  var len = Math.min(aPath.length, bPath.length);
  for (var i = 0; i < len; i += 1) {
    if (aPath[i] !== bPath[i]) {
      return aPath[i] - bPath[i];
    }
  }
  return aPath.length - bPath.length;
}

function compareFigmaPanelOrder(aPath, bPath) {
  // In Figma, parent.children is stored bottom-to-top in z-order.
  // Top-to-bottom in the Layers panel corresponds to higher child indices first.
  var len = Math.min(aPath.length, bPath.length);
  for (var i = 0; i < len; i += 1) {
    if (aPath[i] !== bPath[i]) {
      return bPath[i] - aPath[i];
    }
  }
  return aPath.length - bPath.length;
}

function bucketSort2D(entries, primaryKey, secondaryKey, tolerance) {
  var sortedByPrimary = entries.slice().sort(function (a, b) {
    if (a[primaryKey] !== b[primaryKey]) {
      return a[primaryKey] - b[primaryKey];
    }
    if (a[secondaryKey] !== b[secondaryKey]) {
      return a[secondaryKey] - b[secondaryKey];
    }
    return a.origIndex - b.origIndex;
  });

  var buckets = [];
  for (var i = 0; i < sortedByPrimary.length; i += 1) {
    var item = sortedByPrimary[i];
    if (
      buckets.length === 0 ||
      item[primaryKey] - buckets[buckets.length - 1].anchor > tolerance
    ) {
      buckets.push({
        anchor: item[primaryKey],
        items: [item]
      });
    } else {
      buckets[buckets.length - 1].items.push(item);
    }
  }

  var result = [];
  for (var bIdx = 0; bIdx < buckets.length; bIdx += 1) {
    var group = buckets[bIdx].items;
    group.sort(function (a, b) {
      if (a[secondaryKey] !== b[secondaryKey]) {
        return a[secondaryKey] - b[secondaryKey];
      }
      if (a[primaryKey] !== b[primaryKey]) {
        return a[primaryKey] - b[primaryKey];
      }
      var idA = String(a.node && a.node.id ? a.node.id : '');
      var idB = String(b.node && b.node.id ? b.node.id : '');
      if (idA !== idB) {
        return idA < idB ? -1 : 1;
      }
      return a.origIndex - b.origIndex;
    });
    for (var gIdx = 0; gIdx < group.length; gIdx += 1) {
      result.push(group[gIdx].node);
    }
  }

  return result;
}

function sortNodes(nodes, sortMode, selectionOrderIds) {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return [];
  }

  var mode = VALID_SORT_MODES.indexOf(sortMode) !== -1 ? sortMode : 'visual-row';
  var entries = nodes.map(function (node, idx) {
    var coords = getNodeCoords(node);
    return {
      node: node,
      x: coords.x,
      y: coords.y,
      origIndex: idx
    };
  });

  if (mode === 'visual-row') {
    return bucketSort2D(entries, 'y', 'x', 12);
  }

  if (mode === 'visual-col') {
    return bucketSort2D(entries, 'x', 'y', 12);
  }

  if (mode === 'selection') {
    var orderMap = new Map();
    if (Array.isArray(selectionOrderIds)) {
      for (var i = 0; i < selectionOrderIds.length; i += 1) {
        if (!orderMap.has(selectionOrderIds[i])) {
          orderMap.set(selectionOrderIds[i], i);
        }
      }
    }
    return entries
      .slice()
      .sort(function (a, b) {
        var posA =
          a.node && orderMap.has(a.node.id)
            ? orderMap.get(a.node.id)
            : Number.MAX_SAFE_INTEGER;
        var posB =
          b.node && orderMap.has(b.node.id)
            ? orderMap.get(b.node.id)
            : Number.MAX_SAFE_INTEGER;
        if (posA !== posB) {
          return posA - posB;
        }
        return a.origIndex - b.origIndex;
      })
      .map(function (entry) {
        return entry.node;
      });
  }

  // 'layer-asc' (top-to-bottom in Figma Layers panel) or 'layer-desc' (reverse)
  var withPaths = entries.map(function (entry) {
    return {
      node: entry.node,
      path: getLayerIndexPath(entry.node),
      origIndex: entry.origIndex
    };
  });

  withPaths.sort(function (a, b) {
    var cmp = compareFigmaPanelOrder(a.path, b.path);
    if (cmp !== 0) {
      return mode === 'layer-desc' ? -cmp : cmp;
    }
    return mode === 'layer-desc'
      ? b.origIndex - a.origIndex
      : a.origIndex - b.origIndex;
  });

  return withPaths.map(function (entry) {
    return entry.node;
  });
}

function computeClickRenameTargets(currentSelection, prevSelectionIds, renamedIds, options) {
  var selection = Array.isArray(currentSelection) ? currentSelection : [];
  var prevSet = prevSelectionIds instanceof Set ? prevSelectionIds : new Set();
  var renamedMap = renamedIds instanceof Map ? renamedIds : new Map();
  var opts = options && typeof options === 'object' ? options : {};

  var newlySelected = selection.filter(function (node) {
    return node && !prevSet.has(node.id);
  });

  if (newlySelected.length === 0) {
    return { action: 'none' };
  }

  if (newlySelected.length > 1) {
    return { action: 'multi-select', count: newlySelected.length };
  }

  var target = newlySelected[0];

  if (opts.onlyComponents && !isComponentLike(target)) {
    return { action: 'skip-filtered', node: target };
  }

  if (opts.skipRenamed && renamedMap.has(target.id)) {
    return {
      action: 'skip-already-renamed',
      node: target,
      existingName: renamedMap.get(target.id)
    };
  }

  return { action: 'rename', target: target };
}

// ============================================================================
// Section B: Figma Plugin Runtime
// ============================================================================

if (typeof figma !== 'undefined') {
  var STORAGE_KEY = 'quick-renamer-settings-v1';

  var state = {
    config: sanitizeConfig(DEFAULT_CONFIG),
    settingsLoaded: false,
    mode: 'click',
    listening: true,
    currentIndex: DEFAULT_CONFIG.start,
    renamedIds: new Map(),
    history: [],
    recentLog: [],
    prevSelectionIds: new Set(
      figma.currentPage.selection.map(function (node) {
        return node.id;
      })
    ),
    selectionOrderIds: figma.currentPage.selection.map(function (node) {
      return node.id;
    }),
    lastNotice: {
      type: 'info',
      key: 'ready',
      params: { name: formatName(DEFAULT_CONFIG.start, DEFAULT_CONFIG) }
    }
  };

  figma.showUI(__html__, {
    width: 320,
    height: 540,
    themeColors: true
  });

  function getEligibleSelection(selection) {
    if (!state.config.onlyComponents) {
      return selection.slice();
    }
    return selection.filter(function (node) {
      return isComponentLike(node);
    });
  }

  function updateSelectionOrder(selection) {
    var currentIds = new Set(
      selection.map(function (node) {
        return node.id;
      })
    );
    var nextOrder = state.selectionOrderIds.filter(function (id) {
      return currentIds.has(id);
    });
    var existingSet = new Set(nextOrder);
    for (var i = 0; i < selection.length; i += 1) {
      var id = selection[i].id;
      if (!existingSet.has(id)) {
        nextOrder.push(id);
        existingSet.add(id);
      }
    }
    state.selectionOrderIds = nextOrder;
  }

  function buildBatchPreview(eligible) {
    if (eligible.length === 0) {
      return [];
    }
    var sorted = sortNodes(eligible, state.config.sortMode, state.selectionOrderIds);
    var maxItems = Math.min(sorted.length, 8);
    var preview = [];
    var idx = state.currentIndex;
    for (var i = 0; i < maxItems; i += 1) {
      preview.push({
        oldName: sorted[i].name,
        newName: formatName(idx, state.config)
      });
      idx += state.config.step;
    }
    return preview;
  }

  function sendState() {
    var selection = figma.currentPage.selection;
    var eligible = getEligibleSelection(selection);
    var singleNode = selection.length === 1 ? selection[0] : null;
    var singleSelectedNode = singleNode
      ? {
          id: singleNode.id,
          name: singleNode.name,
          type: singleNode.type,
          isEligible: !state.config.onlyComponents || isComponentLike(singleNode)
        }
      : null;

    var singleAlreadyRenamed =
      singleNode && state.renamedIds.has(singleNode.id)
        ? state.renamedIds.get(singleNode.id)
        : null;

    figma.ui.postMessage({
      type: 'state-update',
      payload: {
        config: state.config,
        mode: state.mode,
        listening: state.listening,
        currentIndex: state.currentIndex,
        nextPreview: formatName(state.currentIndex, state.config),
        selectedCount: selection.length,
        eligibleCount: eligible.length,
        singleSelectedNode: singleSelectedNode,
        singleAlreadyRenamed: singleAlreadyRenamed,
        batchPreview: buildBatchPreview(eligible),
        historyCount: state.history.length,
        recentLog: state.recentLog.slice(0, 30),
        lastNotice: {
          type: state.lastNotice.type,
          text: formatNotice(state.config.lang, state.lastNotice)
        }
      }
    });
  }

  function pushRecentLog(entry) {
    state.recentLog.unshift({
      id: entry.id,
      oldName: entry.oldName,
      newName: entry.newName,
      timestamp: Date.now()
    });
    if (state.recentLog.length > 30) {
      state.recentLog.length = 30;
    }
  }

  function pushHistoryRecord(record) {
    state.history.push(record);
    if (state.history.length > 100) {
      state.history.shift();
    }
  }

  function rebuildRenamedMapFromHistory() {
    var rebuilt = new Map();
    for (var i = 0; i < state.history.length; i += 1) {
      var entries = state.history[i].entries;
      for (var j = 0; j < entries.length; j += 1) {
        rebuilt.set(entries[j].id, entries[j].newName);
      }
    }
    state.renamedIds = rebuilt;
  }

  function renameSingleNode(target, kindLabel) {
    var prevIndex = state.currentIndex;
    var newName = formatName(prevIndex, state.config);
    var oldName = target.name;

    try {
      target.name = newName;
    } catch (err) {
      state.lastNotice = {
        type: 'warn',
        key: 'rename-error',
        params: {
          oldName: oldName,
          reason:
            err && err.message
              ? err.message
              : state.config.lang === 'en'
              ? 'Node is locked'
              : '节点不可写'
        }
      };
      return false;
    }

    var entry = { id: target.id, oldName: oldName, newName: newName };
    state.renamedIds.set(target.id, newName);
    pushHistoryRecord({
      kind: kindLabel,
      prevIndex: prevIndex,
      entries: [entry]
    });
    pushRecentLog(entry);
    state.currentIndex = prevIndex + state.config.step;
    state.lastNotice = {
      type: 'success',
      key: 'renamed',
      params: { oldName: oldName, newName: newName }
    };
    return true;
  }

  async function ensureSettingsLoaded() {
    if (state.settingsLoaded) {
      return;
    }
    state.settingsLoaded = true;
    try {
      var saved = await figma.clientStorage.getAsync(STORAGE_KEY);
      if (saved && typeof saved === 'object') {
        state.config = sanitizeConfig(Object.assign({}, DEFAULT_CONFIG, saved));
        if (state.history.length === 0) {
          state.currentIndex = state.config.start;
          state.lastNotice = {
            type: 'info',
            key: 'ready',
            params: { name: formatName(state.currentIndex, state.config) }
          };
        }
      }
    } catch (err) {
      // Ignore storage read errors and keep defaults
    }
  }

  async function saveSettings() {
    try {
      await figma.clientStorage.setAsync(STORAGE_KEY, state.config);
    } catch (err) {
      // Ignore storage write errors
    }
  }

  figma.on('selectionchange', function () {
    var selection = figma.currentPage.selection;
    updateSelectionOrder(selection);

    if (state.mode === 'click' && state.listening) {
      var decision = computeClickRenameTargets(
        selection,
        state.prevSelectionIds,
        state.renamedIds,
        state.config
      );

      if (decision.action === 'rename') {
        renameSingleNode(decision.target, 'click');
      } else if (decision.action === 'skip-already-renamed') {
        state.lastNotice = {
          type: 'warn',
          key: 'skip-already-renamed',
          params: { name: decision.node.name, existingName: decision.existingName }
        };
      } else if (decision.action === 'skip-filtered') {
        state.lastNotice = {
          type: 'info',
          key: 'skip-filtered',
          params: { name: decision.node.name }
        };
      } else if (decision.action === 'multi-select') {
        state.lastNotice = {
          type: 'info',
          key: 'multi-select',
          params: { count: decision.count }
        };
      }
    }

    state.prevSelectionIds = new Set(
      selection.map(function (node) {
        return node.id;
      })
    );
    sendState();
  });

  figma.ui.onmessage = async function (msg) {
    if (!msg || typeof msg !== 'object') {
      return;
    }

    if (msg.type === 'ui-ready') {
      await ensureSettingsLoaded();
      sendState();
      return;
    }

    if (msg.type === 'toggle-lang') {
      state.config = sanitizeConfig(
        Object.assign({}, state.config, {
          lang: state.config.lang === 'en' ? 'zh' : 'en'
        })
      );
      state.lastNotice = {
        type: 'info',
        key: 'lang-changed',
        params: {}
      };
      await saveSettings();
      sendState();
      return;
    }

    if (msg.type === 'update-config') {
      var prevStart = state.config.start;
      state.config = sanitizeConfig(Object.assign({}, state.config, msg.config || {}));
      if (state.history.length === 0 && state.config.start !== prevStart) {
        state.currentIndex = state.config.start;
      }
      await saveSettings();
      sendState();
      return;
    }

    if (msg.type === 'set-mode') {
      state.mode = msg.mode === 'batch' ? 'batch' : 'click';
      state.prevSelectionIds = new Set(
        figma.currentPage.selection.map(function (node) {
          return node.id;
        })
      );
      state.lastNotice = {
        type: 'info',
        key: state.mode === 'click' ? 'mode-click' : 'mode-batch',
        params: {}
      };
      sendState();
      return;
    }

    if (msg.type === 'toggle-listening') {
      state.listening = !state.listening;
      state.prevSelectionIds = new Set(
        figma.currentPage.selection.map(function (node) {
          return node.id;
        })
      );
      state.lastNotice = {
        type: 'info',
        key: state.listening ? 'listen-on' : 'listen-off',
        params: {}
      };
      sendState();
      return;
    }

    if (msg.type === 'set-current-index') {
      state.currentIndex = toFiniteInt(msg.value, state.currentIndex);
      sendState();
      return;
    }

    if (msg.type === 'step-current-index') {
      var delta = toFiniteInt(msg.delta, 0);
      state.currentIndex = state.currentIndex + delta;
      sendState();
      return;
    }

    if (msg.type === 'rename-current-single') {
      var selection = figma.currentPage.selection;
      if (selection.length !== 1) {
        state.lastNotice = {
          type: 'warn',
          key: 'single-need-one',
          params: {}
        };
        sendState();
        return;
      }
      var node = selection[0];
      if (state.config.onlyComponents && !isComponentLike(node)) {
        state.lastNotice = {
          type: 'warn',
          key: 'single-filtered',
          params: {}
        };
        sendState();
        return;
      }
      renameSingleNode(node, 'click');
      state.prevSelectionIds = new Set([node.id]);
      sendState();
      return;
    }

    if (msg.type === 'batch-rename') {
      var batchSelection = getEligibleSelection(figma.currentPage.selection);
      if (batchSelection.length === 0) {
        state.lastNotice = {
          type: 'warn',
          key: 'batch-empty',
          params: {}
        };
        sendState();
        return;
      }

      var sorted = sortNodes(
        batchSelection,
        state.config.sortMode,
        state.selectionOrderIds
      );
      var startIdx = state.currentIndex;
      var nextIdx = startIdx;
      var entries = [];

      for (var i = 0; i < sorted.length; i += 1) {
        var target = sorted[i];
        var oldName = target.name;
        var newName = formatName(nextIdx, state.config);
        try {
          target.name = newName;
          entries.push({ id: target.id, oldName: oldName, newName: newName });
          state.renamedIds.set(target.id, newName);
          pushRecentLog({ id: target.id, oldName: oldName, newName: newName });
          nextIdx += state.config.step;
        } catch (err) {
          // Skip locked/unwritable node and keep going
        }
      }

      if (entries.length > 0) {
        pushHistoryRecord({
          kind: 'batch',
          prevIndex: startIdx,
          entries: entries
        });
        state.currentIndex = nextIdx;
        state.lastNotice = {
          type: 'success',
          key: 'batch-done',
          params: { count: entries.length }
        };
        figma.notify(formatNotice(state.config.lang, state.lastNotice));
      } else {
        state.lastNotice = {
          type: 'warn',
          key: 'batch-failed',
          params: {}
        };
      }
      sendState();
      return;
    }

    if (msg.type === 'undo-last') {
      if (state.history.length === 0) {
        state.lastNotice = {
          type: 'info',
          key: 'undo-empty',
          params: {}
        };
        sendState();
        return;
      }

      var record = state.history.pop();
      var restoredCount = 0;
      for (var r = 0; r < record.entries.length; r += 1) {
        var entry = record.entries[r];
        try {
          var foundNode = await figma.getNodeByIdAsync(entry.id);
          if (foundNode) {
            foundNode.name = entry.oldName;
            restoredCount += 1;
          }
        } catch (err) {
          // Node may have been deleted
        }
      }

      rebuildRenamedMapFromHistory();
      state.currentIndex = record.prevIndex;

      if (state.recentLog.length >= record.entries.length) {
        state.recentLog.splice(0, record.entries.length);
      } else {
        state.recentLog = [];
      }

      state.lastNotice =
        restoredCount > 0
          ? {
              type: 'info',
              key: 'undo-done',
              params: {
                count: restoredCount,
                nextName: formatName(state.currentIndex, state.config)
              }
            }
          : {
              type: 'info',
              key: 'undo-deleted',
              params: {}
            };
      figma.notify(state.config.lang === 'en' ? 'Undid last rename' : '已撤回上一步改名');
      sendState();
      return;
    }

    if (msg.type === 'reset-session') {
      state.currentIndex = state.config.start;
      state.renamedIds.clear();
      state.history = [];
      state.recentLog = [];
      state.prevSelectionIds = new Set(
        figma.currentPage.selection.map(function (node) {
          return node.id;
        })
      );
      state.lastNotice = {
        type: 'info',
        key: 'reset-done',
        params: { nextName: formatName(state.currentIndex, state.config) }
      };
      sendState();
    }
  };
}

// Export Section A helpers for Node unit tests
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    VALID_SORT_MODES: VALID_SORT_MODES,
    sanitizeConfig: sanitizeConfig,
    formatName: formatName,
    formatNotice: formatNotice,
    isComponentLike: isComponentLike,
    getNodeCoords: getNodeCoords,
    getLayerIndexPath: getLayerIndexPath,
    compareLayerPaths: compareLayerPaths,
    sortNodes: sortNodes,
    computeClickRenameTargets: computeClickRenameTargets
  };
}
