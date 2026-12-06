// Procedural Wavefront .OBJ generator & parser for Fractal Block World (+Z is UP in FBW!)

export const UNIT_CUBE_OBJ = `# FBW Creator: unit cube centred on 0 (+Z up)
v 0.5 -0.5 -0.5
v 0.5 0.5 -0.5
v 0.5 0.5 0.5
v 0.5 -0.5 0.5
v -0.5 0.5 -0.5
v -0.5 -0.5 -0.5
v -0.5 -0.5 0.5
v -0.5 0.5 0.5
v 0.5 0.5 -0.5
v -0.5 0.5 -0.5
v -0.5 0.5 0.5
v 0.5 0.5 0.5
v -0.5 -0.5 -0.5
v 0.5 -0.5 -0.5
v 0.5 -0.5 0.5
v -0.5 -0.5 0.5
v -0.5 -0.5 0.5
v 0.5 -0.5 0.5
v 0.5 0.5 0.5
v -0.5 0.5 0.5
v 0.5 -0.5 -0.5
v -0.5 -0.5 -0.5
v -0.5 0.5 -0.5
v 0.5 0.5 -0.5
vt 0 0
vt 1 0
vt 1 1
vt 0 1
vn 1 0 0
vn -1 0 0
vn 0 1 0
vn 0 -1 0
vn 0 0 1
vn 0 0 -1
f 1/1/1 2/2/1 3/3/1 4/4/1
f 5/1/2 6/2/2 7/3/2 8/4/2
f 9/1/3 10/2/3 11/3/3 12/4/3
f 13/1/4 14/2/4 15/3/4 16/4/4
f 17/1/5 18/2/5 19/3/5 20/4/5
f 21/1/6 22/2/6 23/3/6 24/4/6
`;

export const UNIT_SIDES_OBJ = `# FBW Creator: 4 side faces of unit cube
v 0.5 -0.5 -0.5
v 0.5 0.5 -0.5
v 0.5 0.5 0.5
v 0.5 -0.5 0.5
v -0.5 0.5 -0.5
v -0.5 -0.5 -0.5
v -0.5 -0.5 0.5
v -0.5 0.5 0.5
v 0.5 0.5 -0.5
v -0.5 0.5 -0.5
v -0.5 0.5 0.5
v 0.5 0.5 0.5
v -0.5 -0.5 -0.5
v 0.5 -0.5 -0.5
v 0.5 -0.5 0.5
v -0.5 -0.5 0.5
vt 0 0
vt 1 0
vt 1 1
vt 0 1
vn 1 0 0
vn -1 0 0
vn 0 1 0
vn 0 -1 0
f 1/1/1 2/2/1 3/3/1 4/4/1
f 5/1/2 6/2/2 7/3/2 8/4/2
f 9/1/3 10/2/3 11/3/3 12/4/3
f 13/1/4 14/2/4 15/3/4 16/4/4
`;

export const UNIT_TOP_OBJ = `# FBW Creator: top (+Z) face of unit cube
v -0.5 -0.5 0.5
v 0.5 -0.5 0.5
v 0.5 0.5 0.5
v -0.5 0.5 0.5
vt 0 0
vt 1 0
vt 1 1
vt 0 1
vn 0 0 1
f 1/1/1 2/2/1 3/3/1 4/4/1
`;

export const UNIT_BOTTOM_OBJ = `# FBW Creator: bottom (-Z) face of unit cube
v 0.5 -0.5 -0.5
v -0.5 -0.5 -0.5
v -0.5 0.5 -0.5
v 0.5 0.5 -0.5
vt 0 0
vt 1 0
vt 1 1
vt 0 1
vn 0 0 -1
f 1/1/1 2/2/1 3/3/1 4/4/1
`;

function fmt(n) {
  const v = Math.abs(n) < 1e-6 ? 0 : n;
  return Number(v.toFixed(5)).toString();
}

function buildObjFromTriangles(tris, comment = 'FBW Creator procedural mesh') {
  const lines = [`# ${comment}`];
  const verts = [];
  const uvs = [];
  const norms = [];
  const faces = [];

  for (const tri of tris) {
    const [a, b, c] = tri.v;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    const ni = norms.length + 1;
    norms.push(`vn ${fmt(nx)} ${fmt(ny)} ${fmt(nz)}`);

    const fIdx = [];
    for (let i = 0; i < 3; i++) {
      const vi = verts.length + 1;
      verts.push(`v ${fmt(tri.v[i][0])} ${fmt(tri.v[i][1])} ${fmt(tri.v[i][2])}`);
      const uv = tri.uv ? tri.uv[i] : [i === 1 ? 1 : 0, i === 2 ? 1 : 0];
      const ti = uvs.length + 1;
      uvs.push(`vt ${fmt(uv[0])} ${fmt(uv[1])}`);
      fIdx.push(`${vi}/${ti}/${ni}`);
    }
    faces.push(`f ${fIdx.join(' ')}`);
  }

  return [...lines, ...verts, ...uvs, ...norms, ...faces, ''].join('\n');
}

function addQuad(tris, a, b, c, d, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  tris.push({ v: [a, b, c], uv: [uv[0], uv[1], uv[2]] });
  tris.push({ v: [a, c, d], uv: [uv[0], uv[2], uv[3]] });
}

function addBox(tris, cx, cy, cz, sx, sy, sz) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const x0 = cx - hx, x1 = cx + hx;
  const y0 = cy - hy, y1 = cy + hy;
  const z0 = cz - hz, z1 = cz + hz;
  addQuad(tris, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]); // +X
  addQuad(tris, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); // -X
  addQuad(tris, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); // +Y
  addQuad(tris, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); // -Y
  addQuad(tris, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); // +Z
  addQuad(tris, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); // -Z
}

export const PRIMITIVE_TYPES = [
  { id: 'cube', label: 'Unit Cube' },
  { id: 'crystal', label: 'Crystal / Gem' },
  { id: 'pyramid', label: 'Pyramid' },
  { id: 'octahedron', label: 'Octahedron / Diamond' },
  { id: 'sphere', label: 'UV Sphere' },
  { id: 'cylinder', label: 'Cylinder' },
  { id: 'torus', label: 'Ring / Torus' },
  { id: 'pillar', label: 'Temple Pillar' },
  { id: 'pedestal', label: 'Pedestal Altar' },
  { id: 'star', label: '3D Star Core' },
  { id: 'spike', label: 'Spiked Orb' },
  { id: 'prism', label: 'Hex Prism' },
];

export function generatePrimitiveObj(type, opts = {}) {
  const sx = Number(opts.scaleX ?? 1);
  const sy = Number(opts.scaleY ?? 1);
  const sz = Number(opts.scaleZ ?? 1);
  const segs = Math.max(3, Math.min(32, Math.round(Number(opts.segments ?? 12))));

  if (type === 'cube' && sx === 1 && sy === 1 && sz === 1) {
    return UNIT_CUBE_OBJ;
  }

  const tris = [];
  const sc = (p) => [p[0] * sx, p[1] * sy, p[2] * sz];

  if (type === 'cube') {
    addBox(tris, 0, 0, 0, sx, sy, sz);
  } else if (type === 'pyramid') {
    const top = sc([0, 0, 0.5]);
    const b0 = sc([-0.5, -0.5, -0.5]);
    const b1 = sc([0.5, -0.5, -0.5]);
    const b2 = sc([0.5, 0.5, -0.5]);
    const b3 = sc([-0.5, 0.5, -0.5]);
    tris.push({ v: [b0, b1, top], uv: [[0, 0], [1, 0], [0.5, 1]] });
    tris.push({ v: [b1, b2, top], uv: [[0, 0], [1, 0], [0.5, 1]] });
    tris.push({ v: [b2, b3, top], uv: [[0, 0], [1, 0], [0.5, 1]] });
    tris.push({ v: [b3, b0, top], uv: [[0, 0], [1, 0], [0.5, 1]] });
    addQuad(tris, b3, b2, b1, b0);
  } else if (type === 'octahedron' || type === 'crystal') {
    const sides = type === 'crystal' ? 6 : 4;
    const h = type === 'crystal' ? 0.65 : 0.5;
    const r = type === 'crystal' ? 0.36 : 0.5;
    const top = sc([0, 0, h]);
    const bot = sc([0, 0, -h]);
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      ring.push(sc([Math.cos(a) * r, Math.sin(a) * r, 0]));
    }
    for (let i = 0; i < sides; i++) {
      const p0 = ring[i];
      const p1 = ring[(i + 1) % sides];
      tris.push({ v: [p0, p1, top], uv: [[0, 0], [1, 0], [0.5, 1]] });
      tris.push({ v: [p1, p0, bot], uv: [[1, 1], [0, 1], [0.5, 0]] });
    }
  } else if (type === 'sphere') {
    const rings = Math.max(6, Math.round(segs * 0.75));
    const cols = Math.max(8, segs);
    const grid = [];
    for (let r = 0; r <= rings; r++) {
      const phi = (r / rings) * Math.PI;
      const row = [];
      for (let c = 0; c <= cols; c++) {
        const theta = (c / cols) * Math.PI * 2;
        const x = 0.5 * Math.sin(phi) * Math.cos(theta);
        const y = 0.5 * Math.sin(phi) * Math.sin(theta);
        const z = 0.5 * Math.cos(phi);
        row.push({ p: sc([x, y, z]), uv: [c / cols, 1 - r / rings] });
      }
      grid.push(row);
    }
    for (let r = 0; r < rings; r++) {
      for (let c = 0; c < cols; c++) {
        const a = grid[r][c], b = grid[r + 1][c], d = grid[r][c + 1], e = grid[r + 1][c + 1];
        if (r > 0) tris.push({ v: [a.p, b.p, d.p], uv: [a.uv, b.uv, d.uv] });
        if (r < rings - 1) tris.push({ v: [b.p, e.p, d.p], uv: [b.uv, e.uv, d.uv] });
      }
    }
  } else if (type === 'cylinder' || type === 'prism') {
    const n = type === 'prism' ? 6 : segs;
    const topC = sc([0, 0, 0.5]);
    const botC = sc([0, 0, -0.5]);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const t0 = sc([Math.cos(a0) * 0.5, Math.sin(a0) * 0.5, 0.5]);
      const t1 = sc([Math.cos(a1) * 0.5, Math.sin(a1) * 0.5, 0.5]);
      const b0 = sc([Math.cos(a0) * 0.5, Math.sin(a0) * 0.5, -0.5]);
      const b1 = sc([Math.cos(a1) * 0.5, Math.sin(a1) * 0.5, -0.5]);
      addQuad(tris, b0, b1, t1, t0, [[i / n, 0], [(i + 1) / n, 0], [(i + 1) / n, 1], [i / n, 1]]);
      tris.push({ v: [topC, t0, t1], uv: [[0.5, 0.5], [Math.cos(a0) * 0.5 + 0.5, Math.sin(a0) * 0.5 + 0.5], [Math.cos(a1) * 0.5 + 0.5, Math.sin(a1) * 0.5 + 0.5]] });
      tris.push({ v: [botC, b1, b0], uv: [[0.5, 0.5], [Math.cos(a1) * 0.5 + 0.5, Math.sin(a1) * 0.5 + 0.5], [Math.cos(a0) * 0.5 + 0.5, Math.sin(a0) * 0.5 + 0.5]] });
    }
  } else if (type === 'torus') {
    const R = 0.36, r = 0.14;
    const maj = Math.max(8, segs);
    const min = Math.max(6, Math.round(segs * 0.65));
    const pt = (i, j) => {
      const u = (i / maj) * Math.PI * 2;
      const v = (j / min) * Math.PI * 2;
      return sc([
        (R + r * Math.cos(v)) * Math.cos(u),
        (R + r * Math.cos(v)) * Math.sin(u),
        r * Math.sin(v),
      ]);
    };
    for (let i = 0; i < maj; i++) {
      for (let j = 0; j < min; j++) {
        addQuad(
          tris,
          pt(i, j),
          pt(i + 1, j),
          pt(i + 1, j + 1),
          pt(i, j + 1),
          [[i / maj, j / min], [(i + 1) / maj, j / min], [(i + 1) / maj, (j + 1) / min], [i / maj, (j + 1) / min]]
        );
      }
    }
  } else if (type === 'pillar') {
    addBox(tris, 0, 0, -0.42 * sz, 0.92 * sx, 0.92 * sy, 0.16 * sz);
    addBox(tris, 0, 0, 0, 0.58 * sx, 0.58 * sy, 0.68 * sz);
    addBox(tris, 0, 0, 0.42 * sz, 0.92 * sx, 0.92 * sy, 0.16 * sz);
  } else if (type === 'pedestal') {
    addBox(tris, 0, 0, -0.4 * sz, 0.96 * sx, 0.96 * sy, 0.2 * sz);
    addBox(tris, 0, 0, -0.1 * sz, 0.62 * sx, 0.62 * sy, 0.4 * sz);
    addBox(tris, 0, 0, 0.2 * sz, 0.85 * sx, 0.85 * sy, 0.2 * sz);
    addBox(tris, 0, 0, 0.4 * sz, 0.45 * sx, 0.45 * sy, 0.2 * sz);
  } else if (type === 'star' || type === 'spike') {
    // Central cube + 6 axial spikes (plus diagonal spikes for spike)
    addBox(tris, 0, 0, 0, 0.42 * sx, 0.42 * sy, 0.42 * sz);
    const dirs = [
      [1, 0, 0], [-1, 0, 0],
      [0, 1, 0], [0, -1, 0],
      [0, 0, 1], [0, 0, -1],
    ];
    for (const d of dirs) {
      const tip = sc([d[0] * 0.6, d[1] * 0.6, d[2] * 0.6]);
      const t1 = d[0] !== 0 ? [0, 1, 0] : [1, 0, 0];
      const t2 = [
        d[1] * t1[2] - d[2] * t1[1],
        d[2] * t1[0] - d[0] * t1[2],
        d[0] * t1[1] - d[1] * t1[0],
      ];
      const b = 0.21;
      const w = 0.17;
      const c0 = sc([d[0] * b + (t1[0] + t2[0]) * w, d[1] * b + (t1[1] + t2[1]) * w, d[2] * b + (t1[2] + t2[2]) * w]);
      const c1 = sc([d[0] * b + (-t1[0] + t2[0]) * w, d[1] * b + (-t1[1] + t2[1]) * w, d[2] * b + (-t1[2] + t2[2]) * w]);
      const c2 = sc([d[0] * b + (-t1[0] - t2[0]) * w, d[1] * b + (-t1[1] - t2[1]) * w, d[2] * b + (-t1[2] - t2[2]) * w]);
      const c3 = sc([d[0] * b + (t1[0] - t2[0]) * w, d[1] * b + (t1[1] - t2[1]) * w, d[2] * b + (t1[2] - t2[2]) * w]);
      tris.push({ v: [c0, c1, tip] });
      tris.push({ v: [c1, c2, tip] });
      tris.push({ v: [c2, c3, tip] });
      tris.push({ v: [c3, c0, tip] });
    }
    if (type === 'spike') {
      const diag = 0.48;
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) {
          for (const z of [-1, 1]) {
            const tip = sc([x * diag, y * diag, z * diag]);
            const p0 = sc([x * 0.21, y * 0.08, z * 0.08]);
            const p1 = sc([x * 0.08, y * 0.21, z * 0.08]);
            const p2 = sc([x * 0.08, y * 0.08, z * 0.21]);
            if (x * y * z > 0) {
              tris.push({ v: [p0, p1, tip] });
              tris.push({ v: [p1, p2, tip] });
              tris.push({ v: [p2, p0, tip] });
            } else {
              tris.push({ v: [p1, p0, tip] });
              tris.push({ v: [p2, p1, tip] });
              tris.push({ v: [p0, p2, tip] });
            }
          }
        }
      }
    }
  } else {
    addBox(tris, 0, 0, 0, sx, sy, sz);
  }

  return buildObjFromTriangles(tris, `FBW Creator ${type} mesh`);
}

/**
 * Parse a Wavefront .obj string into triangles for interactive Canvas 3D preview
 */
export function parseObj(objText) {
  const verts = [];
  const uvs = [];
  const faces = [];

  for (const raw of (objText || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    if (parts[0] === 'v' && parts.length >= 4) {
      verts.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
    } else if (parts[0] === 'vt' && parts.length >= 3) {
      uvs.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0]);
    } else if (parts[0] === 'f' && parts.length >= 4) {
      const idx = parts.slice(1).map((tok) => {
        const segs = tok.split('/');
        let vi = parseInt(segs[0], 10);
        if (vi < 0) vi = verts.length + vi;
        else vi = vi - 1;
        let ti = segs[1] ? parseInt(segs[1], 10) : -1;
        if (ti < 0 && segs[1]) ti = uvs.length + ti;
        else if (ti > 0) ti = ti - 1;
        return { vi, ti };
      });
      // Fan triangulate quads / n-gons
      for (let i = 1; i < idx.length - 1; i++) {
        const a = verts[idx[0].vi];
        const b = verts[idx[i].vi];
        const c = verts[idx[i + 1].vi];
        if (!a || !b || !c) continue;
        faces.push({
          v: [a, b, c],
          uv: [
            uvs[idx[0].ti] || [0, 0],
            uvs[idx[i].ti] || [1, 0],
            uvs[idx[i + 1].ti] || [1, 1],
          ],
        });
      }
    }
  }

  // Compute bounding radius to normalize preview
  let maxR = 0.001;
  for (const v of verts) {
    const r = Math.hypot(v[0], v[1], v[2]);
    if (r > maxR) maxR = r;
  }
  return { verts, faces, maxR };
}
