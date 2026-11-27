# Figma Quick Renamer

[简体中文](README.md) | **English**

A zero-dependency local Figma plugin for quickly renaming selected components and layers sequentially (`1`, `2`, `3`...).

## Preview

| Click-to-Rename (Light) | Batch Rename (Light) | Dark Theme (Figma Dark) |
| :---: | :---: | :---: |
| ![Click-to-Rename Mode](docs/screenshots/click-mode-en.png) | ![Batch Rename Mode](docs/screenshots/batch-mode-en.png) | ![Dark Theme](docs/screenshots/dark-mode-en.png) |

## Features

1. **Click-to-Rename Mode (Default)**
   - Open the plugin and click layers one by one on the canvas: the 1st becomes `1`, the 2nd becomes `2`, and so on.
   - **Skip already renamed layers this session** is enabled by default to prevent accidental overwrites when re-clicking a layer.
   - Use **Pause** to inspect the canvas freely without triggering renames, or use the quick button to rename an already-selected single layer.

2. **Batch Rename Mode**
   - Select multiple components or layers and sort them by:
     - Left to right, top to bottom
     - Top to bottom, left to right
     - Selection order
     - Layers panel order (top → bottom / bottom → top)
   - Preview the exact old-to-new mapping live before clicking **Batch Rename**.

3. **Custom Naming Rules**
   - Customize **Prefix**, **Suffix**, **Start**, **Step**, and **Zero-Padding** (`01`, `001`, `0001`).
   - Toggle **Components & instances only** to ignore frames and basic shapes.
   - Preferences are persisted automatically via `figma.clientStorage`.

4. **Undo & Reset**
   - **Undo Last** restores original layer names and rolls back the counter.
   - **Reset Counter** resets back to the start value and clears the current session log.

5. **Built-in Bilingual UI (`EN / 中文`)**
   - Switch instantly between English and Simplified Chinese using the `中文 / EN` toggle button at the top-right of the plugin.

## Import into Figma Desktop

1. Open **Figma Desktop** (browser-only Figma does not support local manifest imports) and open any design file.
2. Go to `Plugins` → `Development` → `Import plugin from manifest...` from the menu bar or canvas context menu.
3. Select the `manifest.json` file in this directory.
4. Launch the plugin via `Plugins` → `Development` → `快速序号改名 (Quick Renamer)`.

## Run Tests

```bash
npm test
```
