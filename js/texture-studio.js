// Built-in Pixel Art Texture Studio + Procedural Generators + Image Importer
import { sanitizeId } from './state.js';
import { Preview3D } from './preview3d.js';
import { UNIT_CUBE_OBJ } from './mesh-gen.js';
import { ICONS } from './icons.js';

const PALETTE = [
  '#000000', '#1e293b', '#475569', '#94a3b8', '#e2e8f0', '#ffffff',
  '#7f1d1d', '#dc2626', '#f87171', '#9a3412', '#f97316', '#facc15',
  '#fef08a', '#14532d', '#16a34a', '#4ade80', '#115e59', '#14b8a6',
  '#00f0ff', '#1e3a8a', '#2563eb', '#60a5fa', '#4c1d95', '#7c3aed',
  '#c084fc', '#831843', '#db2777', '#f472b6', '#451a03', '#92400e',
  '#d97706', '#fde68a',
];

function hexToRgba(hex) {
  const c = hex.replace('#', '');
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
    255,
  ];
}

function rgbaToHex(r, g, b) {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderTextureStudio(container, { texture, onSave, onDelete }) {
  let size = texture.width && [8, 16, 32, 64].includes(texture.width) ? texture.width : 16;
  let tool = 'pencil'; // pencil | eraser | fill | picker | line | rect
  let color = '#9aa3ad';
  let mirrorX = false;
  let mirrorY = false;
  let drawing = false;
  let startPt = null;
  let undoStack = [];
  let redoStack = [];
  let preview3d = null;

  // Offscreen pixel buffer canvas
  const buf = document.createElement('canvas');
  buf.width = size;
  buf.height = size;
  const bctx = buf.getContext('2d', { willReadFrequently: true });

  const loadExisting = () => {
    if (!texture.dataUrl) {
      bctx.fillStyle = '#111827';
      bctx.fillRect(0, 0, size, size);
      return;
    }
    const img = new Image();
    img.onload = () => {
      size = [8, 16, 32, 64].includes(img.width) && img.width === img.height ? img.width : 32;
      buf.width = size;
      buf.height = size;
      bctx.imageSmoothingEnabled = false;
      bctx.clearRect(0, 0, size, size);
      bctx.drawImage(img, 0, 0, size, size);
      const sizeSel = container.querySelector('#tex-size');
      if (sizeSel) sizeSel.value = String(size);
      pushHistory();
      redrawAll();
    };
    img.src = texture.dataUrl;
  };

  const snapshot = () => bctx.getImageData(0, 0, size, size);
  const pushHistory = () => {
    undoStack.push(snapshot());
    if (undoStack.length > 40) undoStack.shift();
    redoStack = [];
  };

  const hasAlphaChannel = () => {
    const d = bctx.getImageData(0, 0, size, size).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
    return false;
  };

  const exportPngDataUrl = () => {
    // Export at least 64x64 crisp nearest-neighbor PNG so FBW mipmaps stay sharp!
    const outSize = Math.max(64, size);
    const out = document.createElement('canvas');
    out.width = outSize;
    out.height = outSize;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.drawImage(buf, 0, 0, outSize, outSize);
    return out.toDataURL('image/png');
  };

  container.innerHTML = `
    <div class="editor-header">
      <div>
        <h2>Texture Editor <span class="tag">${esc(texture.name || 'new_tex')}.png</span></h2>
        <p class="muted">Pixel editor and image importer for <code>Textures/texture_names.txt</code>.</p>
      </div>
      <div class="editor-actions">
        <label class="btn btn-secondary">
          ${ICONS.upload} Import Image
          <input type="file" id="tex-upload" accept="image/*" hidden />
        </label>
        <button type="button" class="btn btn-primary" id="tex-save-btn">${ICONS.save} Save Texture</button>
        ${onDelete ? `<button type="button" class="btn btn-danger" id="tex-del-btn">Delete</button>` : ''}
      </div>
    </div>

    <div class="tex-studio-grid">
      <div class="card">
        <div class="form-row">
          <div class="field">
            <label>Texture Name (registered in texture_names.txt)</label>
            <input type="text" id="tex-name" value="${texture.name || 'my_texture'}" />
          </div>
          <div class="field" style="max-width:130px">
            <label>Grid Size</label>
            <select id="tex-size">
              <option value="8" ${size === 8 ? 'selected' : ''}>8 x 8</option>
              <option value="16" ${size === 16 ? 'selected' : ''}>16 x 16</option>
              <option value="32" ${size === 32 ? 'selected' : ''}>32 x 32</option>
              <option value="64" ${size === 64 ? 'selected' : ''}>64 x 64</option>
            </select>
          </div>
          <div class="field" style="max-width:140px">
            <label>Alpha Flag</label>
            <label class="check-row"><input type="checkbox" id="tex-alpha" ${texture.alpha ? 'checked' : ''} /> Transparent (a)</label>
          </div>
        </div>

        <div class="tex-toolbar">
          <button type="button" class="tool-btn active" data-tool="pencil" title="Pencil">${ICONS.pencil} Draw</button>
          <button type="button" class="tool-btn" data-tool="eraser" title="Erase to Transparent">${ICONS.eraser} Erase</button>
          <button type="button" class="tool-btn" data-tool="fill" title="Bucket Fill">${ICONS.fill} Fill</button>
          <button type="button" class="tool-btn" data-tool="picker" title="Eyedropper">${ICONS.picker} Pick</button>
          <button type="button" class="tool-btn" data-tool="rect" title="Rectangle">${ICONS.rect} Rect</button>
          <span class="sep"></span>
          <label class="check-pill"><input type="checkbox" id="tex-mx" /> Mirror X</label>
          <label class="check-pill"><input type="checkbox" id="tex-my" /> Mirror Y</label>
          <span class="sep"></span>
          <button type="button" class="btn btn-xs" id="tex-undo">${ICONS.undo} Undo</button>
          <button type="button" class="btn btn-xs" id="tex-redo">${ICONS.redo} Redo</button>
          <button type="button" class="btn btn-xs" id="tex-clear">Clear</button>
        </div>

        <div class="tex-canvas-wrap">
          <canvas id="tex-editor-canvas" width="384" height="384"></canvas>
        </div>

        <div class="tex-palette-bar">
          <input type="color" id="tex-color-input" value="${color}" />
          <div class="tex-swatches">
            ${PALETTE.map((c) => `<button type="button" class="swatch ${c === color ? 'active' : ''}" data-c="${c}" style="background:${c}" title="${c}"></button>`).join('')}
          </div>
        </div>
      </div>

      <div class="tex-side-col">
        <div class="card">
          <h3>3D Block Preview</h3>
          <canvas id="tex-preview-3d" width="240" height="200" class="preview3d-canvas"></canvas>
          <h3 style="margin-top:12px">2x2 Tiled Preview</h3>
          <canvas id="tex-tile-preview" width="160" height="160" class="tile-preview-canvas"></canvas>
        </div>

        <div class="card">
          <h3>Pattern Fill</h3>
          <div class="gen-grid">
            <button type="button" class="btn btn-xs" data-gen="fbw_border">Bordered Tile</button>
            <button type="button" class="btn btn-xs" data-gen="circuit">Panel Grid</button>
            <button type="button" class="btn btn-xs" data-gen="bricks">Brick Wall</button>
            <button type="button" class="btn btn-xs" data-gen="checker">Checker</button>
            <button type="button" class="btn btn-xs" data-gen="noise">Stone Noise</button>
            <button type="button" class="btn btn-xs" data-gen="energy">Radial Glow</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const edCanvas = container.querySelector('#tex-editor-canvas');
  const ectx = edCanvas.getContext('2d');
  const tileCanvas = container.querySelector('#tex-tile-preview');
  const tctx = tileCanvas.getContext('2d');
  const p3dCanvas = container.querySelector('#tex-preview-3d');
  preview3d = new Preview3D(p3dCanvas, { objText: UNIT_CUBE_OBJ, spin: 24 });

  const redrawAll = () => {
    const cw = edCanvas.width, ch = edCanvas.height;
    // Checkerboard background for alpha
    const sq = 12;
    for (let y = 0; y < ch; y += sq) {
      for (let x = 0; x < cw; x += sq) {
        ectx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#25282c' : '#1b1d20';
        ectx.fillRect(x, y, sq, sq);
      }
    }
    ectx.imageSmoothingEnabled = false;
    ectx.drawImage(buf, 0, 0, cw, ch);

    // Pixel grid lines
    if (size <= 32) {
      ectx.strokeStyle = 'rgba(255,255,255,0.08)';
      ectx.lineWidth = 1;
      const step = cw / size;
      for (let i = 1; i < size; i++) {
        ectx.beginPath(); ectx.moveTo(i * step, 0); ectx.lineTo(i * step, ch); ectx.stroke();
        ectx.beginPath(); ectx.moveTo(0, i * step); ectx.lineTo(cw, i * step); ectx.stroke();
      }
    }

    // 2x2 tile preview
    tctx.clearRect(0, 0, 160, 160);
    tctx.imageSmoothingEnabled = false;
    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < 2; tx++) {
        tctx.drawImage(buf, tx * 80, ty * 80, 80, 80);
      }
    }

    // 3D cube preview
    preview3d.update({ textureUrl: buf.toDataURL('image/png') });
  };

  const setPixel = (x, y, rgba) => {
    const pts = [[x, y]];
    if (mirrorX) pts.push([size - 1 - x, y]);
    if (mirrorY) pts.push([x, size - 1 - y]);
    if (mirrorX && mirrorY) pts.push([size - 1 - x, size - 1 - y]);
    for (const [px, py] of pts) {
      if (px < 0 || py < 0 || px >= size || py >= size) continue;
      if (rgba[3] === 0) {
        bctx.clearRect(px, py, 1, 1);
      } else {
        bctx.fillStyle = `rgba(${rgba[0]},${rgba[1]},${rgba[2]},${rgba[3] / 255})`;
        bctx.fillRect(px, py, 1, 1);
      }
    }
  };

  const floodFill = (sx, sy, fillRgba) => {
    const img = bctx.getImageData(0, 0, size, size);
    const d = img.data;
    const idx0 = (sy * size + sx) * 4;
    const tr = d[idx0], tg = d[idx0 + 1], tb = d[idx0 + 2], ta = d[idx0 + 3];
    if (tr === fillRgba[0] && tg === fillRgba[1] && tb === fillRgba[2] && ta === fillRgba[3]) return;
    const stack = [[sx, sy]];
    const seen = new Uint8Array(size * size);
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const p = y * size + x;
      if (seen[p]) continue;
      const i = p * 4;
      if (d[i] !== tr || d[i + 1] !== tg || d[i + 2] !== tb || d[i + 3] !== ta) continue;
      seen[p] = 1;
      d[i] = fillRgba[0]; d[i + 1] = fillRgba[1]; d[i + 2] = fillRgba[2]; d[i + 3] = fillRgba[3];
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    bctx.putImageData(img, 0, 0);
  };

  const getCell = (e) => {
    const r = edCanvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * size);
    const y = Math.floor(((e.clientY - r.top) / r.height) * size);
    return [Math.max(0, Math.min(size - 1, x)), Math.max(0, Math.min(size - 1, y))];
  };

  const setActiveColor = (hex) => {
    color = hex;
    container.querySelector('#tex-color-input').value = hex;
    container.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('active', s.dataset.c === hex));
  };

  edCanvas.addEventListener('pointerdown', (e) => {
    const [x, y] = getCell(e);
    if (tool === 'picker') {
      const px = bctx.getImageData(x, y, 1, 1).data;
      if (px[3] > 0) setActiveColor(rgbaToHex(px[0], px[1], px[2]));
      return;
    }
    if (tool === 'fill') {
      floodFill(x, y, hexToRgba(color));
      pushHistory();
      redrawAll();
      return;
    }
    drawing = true;
    startPt = [x, y];
    if (tool === 'pencil' || tool === 'eraser') {
      setPixel(x, y, tool === 'eraser' ? [0, 0, 0, 0] : hexToRgba(color));
      redrawAll();
    }
  });

  edCanvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const [x, y] = getCell(e);
    if (tool === 'pencil' || tool === 'eraser') {
      setPixel(x, y, tool === 'eraser' ? [0, 0, 0, 0] : hexToRgba(color));
      redrawAll();
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (!drawing) return;
    drawing = false;
    if (tool === 'rect' && startPt) {
      const [x1, y1] = getCell(e);
      const [x0, y0] = startPt;
      const rgba = hexToRgba(color);
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
        for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
          setPixel(x, y, rgba);
        }
      }
      redrawAll();
    }
    pushHistory();
    container.querySelector('#tex-alpha').checked = hasAlphaChannel();
  });

  // Toolbar bindings
  container.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      tool = btn.dataset.tool;
      container.querySelectorAll('.tool-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });
  container.querySelector('#tex-mx').addEventListener('change', (e) => { mirrorX = e.target.checked; });
  container.querySelector('#tex-my').addEventListener('change', (e) => { mirrorY = e.target.checked; });
  container.querySelector('#tex-color-input').addEventListener('input', (e) => setActiveColor(e.target.value));
  container.querySelectorAll('.swatch').forEach((s) => s.addEventListener('click', () => setActiveColor(s.dataset.c)));

  container.querySelector('#tex-size').addEventListener('change', (e) => {
    const nextSize = parseInt(e.target.value, 10) || 16;
    const tmp = document.createElement('canvas');
    tmp.width = size; tmp.height = size;
    tmp.getContext('2d').drawImage(buf, 0, 0);
    size = nextSize;
    buf.width = size; buf.height = size;
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(tmp, 0, 0, size, size);
    pushHistory();
    redrawAll();
  });

  container.querySelector('#tex-undo').addEventListener('click', () => {
    if (undoStack.length <= 1) return;
    redoStack.push(undoStack.pop());
    const prev = undoStack[undoStack.length - 1];
    buf.width = prev.width; buf.height = prev.height; size = prev.width;
    bctx.putImageData(prev, 0, 0);
    redrawAll();
  });

  container.querySelector('#tex-redo').addEventListener('click', () => {
    if (!redoStack.length) return;
    const nxt = redoStack.pop();
    undoStack.push(nxt);
    buf.width = nxt.width; buf.height = nxt.height; size = nxt.width;
    bctx.putImageData(nxt, 0, 0);
    redrawAll();
  });

  container.querySelector('#tex-clear').addEventListener('click', () => {
    bctx.clearRect(0, 0, size, size);
    pushHistory();
    container.querySelector('#tex-alpha').checked = true;
    redrawAll();
  });

  // Procedural Generators
  container.querySelectorAll('[data-gen]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = btn.dataset.gen;
      const [cr, cg, cb] = hexToRgba(color);
      bctx.fillStyle = '#0f172a';
      bctx.fillRect(0, 0, size, size);
      if (g === 'fbw_border') {
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
            const inner = x === 2 || y === 2 || x === size - 3 || y === size - 3;
            const n = ((x * 37 + y * 17) % 19) - 9;
            if (border) bctx.fillStyle = color;
            else if (inner) bctx.fillStyle = `rgb(${Math.round(cr * 0.45)},${Math.round(cg * 0.45)},${Math.round(cb * 0.45)})`;
            else bctx.fillStyle = `rgb(${26 + n},${34 + n},${48 + n})`;
            bctx.fillRect(x, y, 1, 1);
          }
        }
      } else if (g === 'circuit') {
        bctx.fillStyle = '#090f1d';
        bctx.fillRect(0, 0, size, size);
        bctx.fillStyle = color;
        for (let i = 0; i < size; i++) {
          if (i === 0 || i === size - 1) { bctx.fillRect(i, 0, 1, size); bctx.fillRect(0, i, size, 1); }
        }
        const mid = Math.floor(size / 2);
        bctx.fillRect(mid - 1, 2, 2, size - 4);
        bctx.fillRect(2, mid - 1, size - 4, 2);
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(mid - 1, mid - 1, 2, 2);
      } else if (g === 'bricks') {
        const bh = Math.max(2, Math.floor(size / 4));
        const bw = Math.max(4, Math.floor(size / 2));
        for (let y = 0; y < size; y++) {
          const row = Math.floor(y / bh);
          const off = (row % 2) * Math.floor(bw / 2);
          for (let x = 0; x < size; x++) {
            const mortar = (y % bh === 0) || ((x + off) % bw === 0);
            const shade = 0.72 + (((x * 13 + y * 29) % 11) / 35);
            bctx.fillStyle = mortar ? '#1e293b' : `rgb(${Math.min(255, Math.round(cr * shade))},${Math.min(255, Math.round(cg * shade))},${Math.min(255, Math.round(cb * shade))})`;
            bctx.fillRect(x, y, 1, 1);
          }
        }
      } else if (g === 'checker') {
        const cell = Math.max(1, Math.floor(size / 4));
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            bctx.fillStyle = ((Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0) ? color : '#111827';
            bctx.fillRect(x, y, 1, 1);
          }
        }
      } else if (g === 'noise') {
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const k = 0.55 + Math.random() * 0.45;
            bctx.fillStyle = `rgb(${Math.round(cr * k)},${Math.round(cg * k)},${Math.round(cb * k)})`;
            bctx.fillRect(x, y, 1, 1);
          }
        }
      } else if (g === 'energy') {
        const half = (size - 1) / 2;
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const d = Math.hypot(x - half, y - half) / half;
            const k = Math.max(0, 1 - d * 0.85);
            const r = Math.min(255, Math.round(cr * k + (k > 0.7 ? 120 : 0)));
            const gg = Math.min(255, Math.round(cg * k + (k > 0.7 ? 120 : 0)));
            const b = Math.min(255, Math.round(cb * k + (k > 0.7 ? 120 : 0)));
            bctx.fillStyle = `rgb(${r},${gg},${b})`;
            bctx.fillRect(x, y, 1, 1);
          }
        }
      }
      pushHistory();
      container.querySelector('#tex-alpha').checked = false;
      redrawAll();
    });
  });

  // Upload external image
  container.querySelector('#tex-upload').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Keep full uploaded quality up to 512px in saved dataUrl, while previewing in canvas
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const nw = Math.max(8, Math.round((img.width * scale) / 4) * 4);
        const nh = Math.max(8, Math.round((img.height * scale) / 4) * 4);
        const hi = document.createElement('canvas');
        hi.width = nw; hi.height = nh;
        const hctx = hi.getContext('2d');
        hctx.drawImage(img, 0, 0, nw, nh);
        const data = hctx.getImageData(0, 0, nw, nh).data;
        let alpha = false;
        for (let i = 3; i < data.length; i += 4) if (data[i] < 255) { alpha = true; break; }

        size = 64;
        buf.width = 64; buf.height = 64;
        bctx.clearRect(0, 0, 64, 64);
        bctx.drawImage(hi, 0, 0, 64, 64);
        container.querySelector('#tex-size').value = '64';
        container.querySelector('#tex-alpha').checked = alpha;
        texture._hiResDataUrl = hi.toDataURL('image/png');
        texture._hiResW = nw;
        texture._hiResH = nh;
        if (!texture.name || texture.name.startsWith('new_tex')) {
          container.querySelector('#tex-name').value = sanitizeId(file.name.replace(/\.[^.]+$/, ''), 'tex');
        }
        pushHistory();
        redrawAll();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  container.querySelector('#tex-save-btn').addEventListener('click', () => {
    const cleanName = sanitizeId(container.querySelector('#tex-name').value, 'custom_tex');
    const alpha = container.querySelector('#tex-alpha').checked;
    const dataUrl = texture._hiResDataUrl || exportPngDataUrl();
    onSave({
      ...texture,
      id: cleanName,
      name: cleanName,
      alpha,
      width: texture._hiResW || Math.max(64, size),
      height: texture._hiResH || Math.max(64, size),
      dataUrl,
    });
  });

  container.querySelector('#tex-del-btn')?.addEventListener('click', () => onDelete());

  loadExisting();
  if (!texture.dataUrl) {
    pushHistory();
    redrawAll();
  }
}
