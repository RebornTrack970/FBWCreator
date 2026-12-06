// Interactive 3D Canvas Previewer for FBW Blocks, Bents, Ments, and .OBJ Meshes
import { parseObj, UNIT_CUBE_OBJ } from './mesh-gen.js';

const objCache = new Map();
const imgCache = new Map();

function loadImageCached(url, onReady) {
  if (!url) return null;
  const cached = imgCache.get(url);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) return cached;
    cached.addEventListener('load', onReady, { once: true });
    return null;
  }
  const img = new Image();
  img.decoding = 'async';
  img.addEventListener('load', onReady, { once: true });
  img.src = url;
  imgCache.set(url, img);
  return null;
}

async function fetchObjCached(url) {
  if (objCache.has(url)) return objCache.get(url);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  objCache.set(url, text);
  return text;
}

function hexToRgb(hex) {
  const clean = String(hex || '#ffffff').replace('#', '').padEnd(6, 'f').slice(0, 6);
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isNaN(r) ? 255 : r,
    Number.isNaN(g) ? 255 : g,
    Number.isNaN(b) ? 255 : b,
  ];
}

// Affine-textured triangle draw on Canvas2D (with slight subpixel expansion to prevent diagonal seam gaps)
function drawTexturedTriangle(ctx, img, p0, p1, p2, uv0, uv1, uv2, shade, tint) {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return;

  const u0 = uv0[0] * w, v0 = (1 - uv0[1]) * h;
  const u1 = uv1[0] * w, v1 = (1 - uv1[1]) * h;
  const u2 = uv2[0] * w, v2 = (1 - uv2[1]) * h;

  const denom = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
  if (Math.abs(denom) < 1e-4) return;

  const x0 = p0[0], y0 = p0[1];
  const x1 = p1[0], y1 = p1[1];
  const x2 = p2[0], y2 = p2[1];

  // Expand clip polygon slightly outward from centroid to close 0.5px raster seam between paired quad tris
  const cx = (x0 + x1 + x2) / 3;
  const cy = (y0 + y1 + y2) / 3;
  const exp = (x, y) => {
    const dx = x - cx, dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return [x + (dx / len) * 0.6, y + (dy / len) * 0.6];
  };
  const e0 = exp(x0, y0), e1 = exp(x1, y1), e2 = exp(x2, y2);

  const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / denom;
  const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / denom;
  const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / denom;
  const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / denom;
  const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / denom;
  const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / denom;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(e0[0], e0[1]);
  ctx.lineTo(e1[0], e1[1]);
  ctx.lineTo(e2[0], e2[1]);
  ctx.closePath();
  ctx.clip();

  ctx.imageSmoothingEnabled = false;
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();

  const isWhiteTint = tint[0] === 255 && tint[1] === 255 && tint[2] === 255;
  if (!isWhiteTint) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e0[0], e0[1]); ctx.lineTo(e1[0], e1[1]); ctx.lineTo(e2[0], e2[1]); ctx.closePath();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgb(${tint[0]},${tint[1]},${tint[2]})`;
    ctx.fill();
    ctx.restore();
  }
  if (shade < 0.99) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(e0[0], e0[1]); ctx.lineTo(e1[0], e1[1]); ctx.lineTo(e2[0], e2[1]); ctx.closePath();
    ctx.fillStyle = `rgba(0,0,0,${(1 - shade).toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }
}

// UNIT_CUBE_OBJ face order (2 tris per face): +X, -X, +Y, -Y, +Z, -Z
const CUBE_FACE_KEYS = ['xPos', 'xNeg', 'yPos', 'yNeg', 'zPos', 'zNeg'];

export class Preview3D {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.yaw = opts.yaw ?? 0.65;
    this.pitch = opts.pitch ?? 0.42;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;
    this.opts = {
      objText: UNIT_CUBE_OBJ,
      objUrl: null,
      isUnitCube: true,
      textureUrl: null,
      faceTextures: null,
      tint: '#ffffff',
      alpha: 1.0,
      glow: false,
      pulse: false,
      spin: 24,
      wireframe: false,
      baseColor: '#7a8a99',
      ...opts,
    };
    this.parsed = parseObj(this.opts.objText || UNIT_CUBE_OBJ);
    this.img = null;
    this.faceImgs = {};
    this.rafId = null;
    this.startTime = performance.now();
    this._objReqId = 0;

    this._syncTextures();
    if (this.opts.objUrl) this._loadObjUrl(this.opts.objUrl);
    this._bindEvents();
    this.start();
  }

  _bindEvents() {
    this._onDown = (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };
    this._onMove = (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.yaw += dx * 0.012;
      this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch + dy * 0.012));
    };
    this._onUp = () => { this.dragging = false; };
    this.canvas.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
  }

  _syncTextures() {
    const refresh = () => {
      this.img = this.opts.textureUrl ? loadImageCached(this.opts.textureUrl, refresh) : null;
      this.faceImgs = {};
      if (this.opts.faceTextures) {
        for (const k of CUBE_FACE_KEYS) {
          const u = this.opts.faceTextures[k];
          if (u) this.faceImgs[k] = loadImageCached(u, refresh);
        }
      }
    };
    refresh();
  }

  _loadObjUrl(url) {
    const reqId = ++this._objReqId;
    fetchObjCached(url)
      .then((text) => {
        if (reqId !== this._objReqId) return;
        this.parsed = parseObj(text);
      })
      .catch(() => {
        // Fallback to whatever objText was provided
      });
  }

  update(newOpts) {
    const prevUrl = this.opts.objUrl;
    const prevText = this.opts.objText;
    this.opts = { ...this.opts, ...newOpts };
    if (this.opts.objUrl && this.opts.objUrl !== prevUrl) {
      this._loadObjUrl(this.opts.objUrl);
    } else if (!this.opts.objUrl && this.opts.objText !== prevText) {
      this.parsed = parseObj(this.opts.objText || UNIT_CUBE_OBJ);
    }
    this._syncTextures();
  }

  start() {
    if (this.rafId) return;
    const tick = (now) => {
      if (!this.canvas.isConnected) {
        this.destroy();
        return;
      }
      this.render((now - this.startTime) / 1000);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.canvas.removeEventListener('pointerdown', this._onDown);
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
  }

  render(t) {
    const { ctx, canvas, parsed, opts } = this;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Neutral dark 3D viewport background + subtle grid
    ctx.fillStyle = '#17191b';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    const step = 20;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const spinRad = this.dragging ? 0 : ((Number(opts.spin) || 0) * Math.PI / 180) * t;
    const yaw = this.yaw + spinRad;
    const pitch = this.pitch;

    const pulseScale = opts.pulse ? (1 + Math.cos(6 * t) * 0.09) : 1;
    const normScale = (Math.min(w, h) * 0.36) / (parsed.maxR || 1) * pulseScale;

    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    // Transform FBW (+Z up) -> screen coordinates (+rz points toward camera)
    const transform = (v) => {
      const x1 = v[0] * cy - v[1] * sy;
      const y1 = v[0] * sy + v[1] * cy;
      const z1 = v[2];
      const rx = x1;
      const ry = z1 * cp - y1 * sp; // screen up
      const rz = z1 * sp + y1 * cp; // depth toward viewer
      const persp = 4.2 / (4.2 - rz * 0.85);
      return [
        w / 2 + rx * normScale * persp,
        h / 2 - ry * normScale * persp,
        rz,
        [rx, ry, rz],
      ];
    };

    const tint = hexToRgb(opts.tint || '#ffffff');
    const baseRgb = hexToRgb(opts.baseColor || '#7a8a99');
    const lightDir = [0.35, 0.65, 0.68];
    const lightLen = Math.hypot(...lightDir);
    const isOpaque = Number(opts.alpha ?? 1) >= 0.99;

    const drawList = [];
    for (let fi = 0; fi < parsed.faces.length; fi++) {
      const face = parsed.faces[fi];
      const p0 = transform(face.v[0]);
      const p1 = transform(face.v[1]);
      const p2 = transform(face.v[2]);

      // In this projection (+rz toward camera, screen Y down), front-facing CCW triangles have cross2d > 0.
      // Cull backfaces on unit cubes; render arbitrary/vanilla .obj meshes double-sided (sorted by depth) since some FBW .obj files have mixed winding.
      const ax = p1[0] - p0[0], ay = p1[1] - p0[1];
      const bx = p2[0] - p0[0], by = p2[1] - p0[1];
      const cross2d = ax * by - ay * bx;
      if (opts.isUnitCube && cross2d < 0 && !opts.wireframe && isOpaque) continue;

      // 3D normal in view space for lighting
      const e1 = [p1[3][0] - p0[3][0], p1[3][1] - p0[3][1], p1[3][2] - p0[3][2]];
      const e2 = [p2[3][0] - p0[3][0], p2[3][1] - p0[3][1], p2[3][2] - p0[3][2]];
      let nx = e1[1] * e2[2] - e1[2] * e2[1];
      let ny = e1[2] * e2[0] - e1[0] * e2[2];
      let nz = e1[0] * e2[1] - e1[1] * e2[0];
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      const dot = Math.abs((nx * lightDir[0] + ny * lightDir[1] + nz * lightDir[2]) / lightLen);
      const shade = opts.glow ? 1.0 : (0.52 + 0.48 * dot);
      const depth = (p0[2] + p1[2] + p2[2]) / 3;

      let triImg = this.img;
      if (opts.isUnitCube && parsed.faces.length === 12 && opts.faceTextures) {
        const fk = CUBE_FACE_KEYS[Math.floor(fi / 2)];
        if (fk && this.faceImgs[fk]) triImg = this.faceImgs[fk];
      }
      drawList.push({ p0, p1, p2, uv: face.uv, shade, depth, img: triImg });
    }

    drawList.sort((a, b) => a.depth - b.depth);

    ctx.save();
    ctx.globalAlpha = Math.max(0.08, Math.min(1, Number(opts.alpha ?? 1)));
    for (const tri of drawList) {
      if (tri.img && !opts.wireframe) {
        drawTexturedTriangle(ctx, tri.img, tri.p0, tri.p1, tri.p2, tri.uv[0], tri.uv[1], tri.uv[2], tri.shade, tint);
      } else {
        const r = Math.round(((baseRgb[0] * tint[0]) / 255) * tri.shade);
        const g = Math.round(((baseRgb[1] * tint[1]) / 255) * tri.shade);
        const b = Math.round(((baseRgb[2] * tint[2]) / 255) * tri.shade);
        ctx.beginPath();
        ctx.moveTo(tri.p0[0], tri.p0[1]);
        ctx.lineTo(tri.p1[0], tri.p1[1]);
        ctx.lineTo(tri.p2[0], tri.p2[1]);
        ctx.closePath();
        if (!opts.wireframe) {
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fill();
        }
        ctx.strokeStyle = opts.wireframe ? '#9aa8b8' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = opts.wireframe ? 1.2 : 0.7;
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(150, 158, 168, 0.55)';
    ctx.font = '10px Consolas, monospace';
    ctx.fillText('drag to orbit | +Z up', 7, h - 7);
  }
}
