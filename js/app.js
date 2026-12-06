// FBW Creator - Main MCreator-style IDE Controller
import {
  loadSavedProject,
  saveProject,
  createEmptyProject,
  createStarterProject,
  createBlock,
  createBent,
  createMent,
  createEnvRect,
  createWindow,
  createScript,
  uniqueId,
  sanitizeId,
} from './state.js';
import { VANILLA_CATALOG } from './vanilla-catalog.js';
import { generateModPackage } from './lua-generator.js';
import { buildZipBlob, triggerDownload } from './zip.js';
import { generatePrimitiveObj } from './mesh-gen.js';
import { renderTextureStudio } from './texture-studio.js';
import { ICONS } from './icons.js';
import {
  renderBlockEditor,
  renderBentEditor,
  renderMentEditor,
  renderEnvRectEditor,
  renderWindowEditor,
  renderScriptEditor,
  renderMeshStudio,
  renderGlobalsEditor,
  renderSoundsEditor,
  renderModSettingsEditor,
} from './editors.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ELEMENT_TYPES = [
  { key: 'block', label: 'Block', icon: ICONS.block, color: '#6b9ac4', desc: 'Solid, glass, one-way, ladder, 3D custom render, or fractal interior WorldNode.' },
  { key: 'bent', label: 'Basic Entity (Bent)', icon: ICONS.bent, color: '#c49a52', desc: 'Pickups, signs, buttons, and shrines with touch & use hooks.' },
  { key: 'ment', label: 'Moving Entity (Ment)', icon: ICONS.ment, color: '#9a7bb8', desc: 'Monsters, NPCs, projectiles, and ambient moving entities.' },
  { key: 'envrect', label: 'EnvRect Zone', icon: ICONS.envrect, color: '#5fa06e', desc: 'Area trigger volume fired on player touch or movement crossing.' },
  { key: 'window', label: 'Window GUI', icon: ICONS.window, color: '#b56e8c', desc: 'In-game menu, shop, or dialog window with text and buttons.' },
  { key: 'script', label: 'Script / Keybind', icon: ICONS.script, color: '#b8a052', desc: 'Console command, binds.txt hotkey, load/tick hook, or Game/*.lua.' },
  { key: 'texture', label: 'Texture (.png)', icon: ICONS.texture, color: '#5e9ea6', desc: 'Pixel editor, pattern generator, or PNG/JPG/WEBP image import.' },
  { key: 'mesh', label: '3D Mesh (.obj)', icon: ICONS.mesh, color: '#6d94b5', desc: 'Procedural Wavefront .obj generator or custom .obj import.' },
];

let project = loadSavedProject();
let currentView = { type: 'workspace' }; // workspace | edit | globals | sounds | settings | package
let wsFilter = 'all';
let wsSearch = '';
let selectedPkgFile = null;

function toast(msg, kind = 'info') {
  const host = document.getElementById('toast-host');
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => el.classList.add('show'), 10);
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 260);
  }, 2800);
}

function persist() {
  saveProject(project);
  updateHeaderMeta();
  updateSidebarCounts();
}

function sizeNameInput(el) {
  el.size = Math.max(8, Math.min(30, (el.value || '').length + 1));
}

function updateHeaderMeta() {
  const modId = sanitizeId(project.meta.modId);
  const nameInput = document.getElementById('hdr-mod-name');
  if (nameInput && document.activeElement !== nameInput) {
    nameInput.value = project.meta.name || 'Untitled Mod';
    sizeNameInput(nameInput);
  }
  document.getElementById('hdr-mod-id').textContent = `${modId} / ${project.meta.targetPackage}`;
  const sbLeft = document.getElementById('sb-left');
  if (sbLeft) sbLeft.textContent = `Target: Input/Packages/${modId}/`;
  const sbRight = document.getElementById('sb-right');
  if (sbRight) {
    const pkg = generateModPackage(project);
    sbRight.textContent = `${pkg.files.length} files | ${pkg.warnings.length} warnings | base+xar catalog`;
  }
}

function updateSidebarCounts() {
  const totalElements =
    project.blocks.length +
    project.bents.length +
    project.ments.length +
    project.envrects.length +
    project.windows.length +
    project.scripts.length;

  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v);
  };
  setTxt('cnt-elements', totalElements);
  setTxt('cnt-textures', project.textures.length);
  setTxt('cnt-meshes', project.meshes.length);
  setTxt('cnt-sounds', project.sounds.length);
  setTxt('cnt-globals', project.globals.length);
}

function setActiveNav(navId) {
  document.querySelectorAll('.nav-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.nav === navId);
  });
}

// ============================================================================
// SEARCHABLE ASSET PICKER MODAL (Custom + Vanilla FBW Catalog)
// ============================================================================
function openAssetPicker(kind, currentVal, onSelect) {
  const modal = document.getElementById('modal-host');
  let tab = 'custom';
  let q = '';

  const getCustomItems = () => {
    if (kind === 'texture') return project.textures.map((t) => ({ value: t.name, label: t.name, img: t.dataUrl }));
    if (kind === 'mesh') return project.meshes.map((m) => ({ value: m.name, label: `${m.name} (${m.primitiveType || 'obj'})` }));
    if (kind === 'sound') return project.sounds.map((s) => ({ value: s.name, label: s.name }));
    if (kind === 'block') return project.blocks.map((b) => ({ value: `block_${b.id}`, label: `block_${b.id} — ${b.name}` }));
    if (kind === 'bent') return project.bents.map((e) => ({ value: `bent_${e.id}`, label: `bent_${e.id} — ${e.name}` }));
    if (kind === 'ment') return project.ments.map((m) => ({ value: `ment_${m.id}`, label: `ment_${m.id} — ${m.name}` }));
    if (kind === 'projectile') {
      return project.ments
        .filter((m) => m.archetype === 'monster_proj' || m.archetype === 'player_proj')
        .map((m) => ({ value: `ment_${m.id}`, label: `ment_${m.id} — ${m.name}` }));
    }
    return [];
  };

  const getVanillaItems = () => {
    if (kind === 'texture') return VANILLA_CATALOG.textures;
    if (kind === 'mesh') return VANILLA_CATALOG.meshes;
    if (kind === 'sound') return VANILLA_CATALOG.sounds;
    if (kind === 'block') return VANILLA_CATALOG.blocks;
    if (kind === 'bent') return VANILLA_CATALOG.bents;
    if (kind === 'projectile') return VANILLA_CATALOG.projectiles;
    if (kind === 'ment') return [...VANILLA_CATALOG.projectiles];
    return [];
  };

  if (getCustomItems().length === 0) tab = 'vanilla';

  const renderModal = () => {
    const customItems = getCustomItems();
    const vanillaItems = getVanillaItems();
    const ql = q.trim().toLowerCase();

    const filteredCustom = customItems.filter((it) => !ql || it.label.toLowerCase().includes(ql));
    const filteredVanilla = vanillaItems.filter((n) => !ql || n.toLowerCase().includes(ql));

    const isTexVisual = kind === 'texture';
    const isMeshVisual = kind === 'mesh';
    const vanillaThumb = (name) => {
      if (isTexVisual) return VANILLA_CATALOG.textureFiles?.[name] || null;
      if (isMeshVisual) {
        const mTex = VANILLA_CATALOG.meshFiles?.[name]?.tex;
        return mTex ? (VANILLA_CATALOG.textureFiles?.[mTex] || null) : null;
      }
      return null;
    };

    modal.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal modal-lg">
          <div class="modal-head">
            <h3>Select ${esc(kind.toUpperCase())} Asset</h3>
            <button type="button" class="btn-icon modal-close">✕</button>
          </div>
          <div class="modal-body">
            <div class="picker-bar">
              <div class="pill-group">
                <button type="button" class="pill-btn ${tab === 'custom' ? 'active' : ''}" data-ptab="custom">My Mod (${customItems.length})</button>
                <button type="button" class="pill-btn ${tab === 'vanilla' ? 'active' : ''}" data-ptab="vanilla">Vanilla FBW base+xar (${vanillaItems.length})</button>
              </div>
              <input type="search" id="picker-search" value="${esc(q)}" placeholder="Search ${esc(kind)}s..." autofocus />
              <button type="button" class="btn btn-xs" id="picker-clear-val">Set Empty</button>
            </div>

            <div class="${isTexVisual ? 'picker-tex-grid' : 'picker-grid'}">
              ${tab === 'custom' ? (
                filteredCustom.length === 0
                  ? `<div class="proc-empty">No matching custom ${esc(kind)}s in your mod yet. Switch to "Vanilla FBW" or create one!</div>`
                  : filteredCustom.map((it) => isTexVisual ? `
                      <button type="button" class="picker-tex-card ${it.value === currentVal ? 'selected' : ''}" data-val="${esc(it.value)}" title="${esc(it.label)}">
                        ${it.img ? `<img src="${it.img}" class="picker-tex-img" alt="" />` : `<div class="picker-tex-empty">?</div>`}
                        <span class="picker-tex-lbl">${esc(it.label)}</span>
                      </button>
                    ` : `
                      <button type="button" class="picker-item ${it.value === currentVal ? 'selected' : ''}" data-val="${esc(it.value)}">
                        ${it.img ? `<img src="${it.img}" class="picker-thumb" alt="" />` : `<span class="picker-dot">▪</span>`}
                        <span>${esc(it.label)}</span>
                      </button>
                    `).join('')
              ) : (
                filteredVanilla.length === 0
                  ? `<div class="proc-empty">No matching vanilla ${esc(kind)}s found.</div>`
                  : filteredVanilla.slice(0, 240).map((name) => {
                      const img = vanillaThumb(name);
                      if (isTexVisual) {
                        return `
                          <button type="button" class="picker-tex-card ${name === currentVal ? 'selected' : ''}" data-val="${esc(name)}" title="${esc(name)}">
                            ${img ? `<img src="${img}" loading="lazy" class="picker-tex-img" alt="" />` : `<div class="picker-tex-empty">?</div>`}
                            <span class="picker-tex-lbl">${esc(name)}</span>
                          </button>
                        `;
                      }
                      return `
                        <button type="button" class="picker-item ${name === currentVal ? 'selected' : ''}" data-val="${esc(name)}">
                          ${img ? `<img src="${img}" loading="lazy" class="picker-thumb" alt="" />` : `<span class="picker-dot">▪</span>`}
                          <span>${esc(name)}</span>
                        </button>
                      `;
                    }).join('')
              )}
            </div>
            ${tab === 'vanilla' && filteredVanilla.length > 240 ? `<p class="muted" style="margin-top:8px;font-size:12px">Showing first 240 of ${filteredVanilla.length} results — type to narrow search.</p>` : ''}
          </div>
        </div>
      </div>
    `;

    modal.querySelector('.modal-close').addEventListener('click', () => { modal.innerHTML = ''; });
    modal.querySelector('.modal-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) modal.innerHTML = ''; });
    modal.querySelectorAll('[data-ptab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.ptab; renderModal(); }));
    const searchEl = modal.querySelector('#picker-search');
    searchEl.addEventListener('input', (e) => {
      q = e.target.value;
      renderModal();
      const s2 = modal.querySelector('#picker-search');
      s2.focus();
      s2.setSelectionRange(q.length, q.length);
    });
    modal.querySelector('#picker-clear-val').addEventListener('click', () => {
      onSelect('');
      modal.innerHTML = '';
    });
    modal.querySelectorAll('.picker-item, .picker-tex-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelect(btn.dataset.val);
        modal.innerHTML = '';
      });
    });
  };

  renderModal();
}

// ============================================================================
// CREATE NEW ELEMENT MODAL (MCreator Style)
// ============================================================================
function openNewElementModal(preselect = null) {
  const modal = document.getElementById('modal-host');
  modal.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal modal-lg">
        <div class="modal-head">
          <h3>Create New Mod Element</h3>
          <button type="button" class="btn-icon modal-close">✕</button>
        </div>
        <div class="modal-body">
          <p class="muted" style="margin-bottom:14px">Pick any Fractal Block World element type to add to <strong>${esc(project.meta.name)}</strong>:</p>
          <div class="new-el-grid">
            ${ELEMENT_TYPES.map((t) => `
              <button type="button" class="new-el-card" data-create="${t.key}">
                <div class="new-el-head" style="color:${t.color}">${t.icon}<span>${t.label}</span></div>
                <div class="new-el-desc">${t.desc}</div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  modal.querySelector('.modal-close').addEventListener('click', () => { modal.innerHTML = ''; });
  modal.querySelector('.modal-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) modal.innerHTML = ''; });

  const createOfType = (key) => {
    modal.innerHTML = '';
    if (key === 'block') {
      const id = uniqueId('custom_block', project.blocks.map((x) => x.id));
      const el = createBlock(id, { name: `Custom Block ${project.blocks.length + 1}` });
      project.blocks.push(el);
      persist();
      openView({ type: 'edit', kind: 'block', id: el.id });
    } else if (key === 'bent') {
      const id = uniqueId('custom_bent', project.bents.map((x) => x.id));
      const el = createBent(id, { name: `Custom Bent ${project.bents.length + 1}` });
      project.bents.push(el);
      persist();
      openView({ type: 'edit', kind: 'bent', id: el.id });
    } else if (key === 'ment') {
      const id = uniqueId('custom_ment', project.ments.map((x) => x.id));
      const el = createMent(id, { name: `Custom Ment ${project.ments.length + 1}` });
      project.ments.push(el);
      persist();
      openView({ type: 'edit', kind: 'ment', id: el.id });
    } else if (key === 'envrect') {
      const id = uniqueId('custom_zone', project.envrects.map((x) => x.id));
      const el = createEnvRect(id, { name: `Trigger Zone ${project.envrects.length + 1}` });
      project.envrects.push(el);
      persist();
      openView({ type: 'edit', kind: 'envrect', id: el.id });
    } else if (key === 'window') {
      const id = uniqueId('custom_menu', project.windows.map((x) => x.id));
      const el = createWindow(id, { name: `Custom Menu ${project.windows.length + 1}` });
      project.windows.push(el);
      persist();
      openView({ type: 'edit', kind: 'window', id: el.id });
    } else if (key === 'script') {
      const id = uniqueId('custom_cmd', project.scripts.map((x) => x.id));
      const el = createScript(id, { name: `Custom Script ${project.scripts.length + 1}`, commandName: `${sanitizeId(project.meta.modId)}_${id}` });
      project.scripts.push(el);
      persist();
      openView({ type: 'edit', kind: 'script', id: el.id });
    } else if (key === 'texture') {
      const id = uniqueId('new_tex', project.textures.map((x) => x.id));
      const el = { id, name: id, alpha: false, width: 16, height: 16, dataUrl: '', source: 'pixel' };
      project.textures.push(el);
      persist();
      openView({ type: 'edit', kind: 'texture', id: el.id });
    } else if (key === 'mesh') {
      const id = uniqueId('custom_mesh', project.meshes.map((x) => x.id));
      const el = { id, name: id, defaultTex: 'block_default', primitiveType: 'crystal', objText: generatePrimitiveObj('crystal'), source: 'primitive' };
      project.meshes.push(el);
      persist();
      openView({ type: 'edit', kind: 'mesh', id: el.id });
    }
  };

  if (preselect) {
    createOfType(preselect);
    return;
  }

  modal.querySelectorAll('[data-create]').forEach((btn) => {
    btn.addEventListener('click', () => createOfType(btn.dataset.create));
  });
}

// ============================================================================
// WORKSPACE VIEWS
// ============================================================================
function renderWorkspace(container, mode = 'elements') {
  const items = [];
  const pushAll = (arr, kind, icon, color, prefix, subtitleFn) => {
    for (const x of arr) {
      items.push({
        kind,
        id: x.id,
        name: x.name,
        codeName: prefix ? `${prefix}${x.id}` : x.name,
        icon,
        color,
        subtitle: subtitleFn(x),
        thumb: kind === 'texture'
          ? x.dataUrl
          : (x.tex
              ? (project.textures.find((t) => t.name === x.tex)?.dataUrl || VANILLA_CATALOG.textureFiles?.[x.tex] || null)
              : (x.mesh && VANILLA_CATALOG.meshFiles?.[x.mesh]?.tex ? (VANILLA_CATALOG.textureFiles?.[VANILLA_CATALOG.meshFiles[x.mesh].tex] || null) : null)),
      });
    }
  };

  if (mode === 'elements') {
    pushAll(project.blocks, 'block', ICONS.block, '#6b9ac4', 'block_', (b) => `${b.category} | ${b.tex || 'custom'}`);
    pushAll(project.bents, 'bent', ICONS.bent, '#c49a52', 'bent_', (e) => `${e.afterAction} | ${e.mesh || 'cube'}`);
    pushAll(project.ments, 'ment', ICONS.ment, '#9a7bb8', 'ment_', (m) => `${m.archetype} | HP ${m.health}`);
    pushAll(project.envrects, 'envrect', ICONS.envrect, '#5fa06e', 'env_rect_', (r) => `${r.onEnter?.length || 0} actions`);
    pushAll(project.windows, 'window', ICONS.window, '#b56e8c', 'win_', (w) => `${w.buttons?.length || 0} buttons`);
    pushAll(project.scripts, 'script', ICONS.script, '#b8a052', '', (s) => `${s.kind}${s.commandName ? ' | ' + s.commandName : ''}`);
  } else if (mode === 'textures') {
    pushAll(project.textures, 'texture', ICONS.texture, '#5e9ea6', '', (t) => `${t.width || 64}x${t.height || 64}${t.alpha ? ' | alpha' : ''}`);
  } else if (mode === 'meshes') {
    pushAll(project.meshes, 'mesh', ICONS.mesh, '#6d94b5', '', (m) => `${m.primitiveType || 'obj'} | tex: ${m.defaultTex || 'none'}`);
  }

  const q = wsSearch.trim().toLowerCase();
  const visible = items.filter((it) => {
    if (mode === 'elements' && wsFilter !== 'all' && it.kind !== wsFilter) return false;
    if (q && !it.name.toLowerCase().includes(q) && !it.codeName.toLowerCase().includes(q)) return false;
    return true;
  });

  const heading = mode === 'textures' ? 'Custom Textures' : mode === 'meshes' ? 'Custom 3D Meshes' : 'Mod Elements Workspace';
  const addAction = mode === 'textures' ? 'texture' : mode === 'meshes' ? 'mesh' : null;

  container.innerHTML = `
    <div class="editor-header">
      <div>
        <h2>${heading}</h2>
        <p class="muted">Click any element to configure visuals, fractal interiors, AI, and visual procedures.</p>
      </div>
      <div class="editor-actions">
        <button type="button" class="btn btn-primary" id="ws-add-btn">+ New ${mode === 'textures' ? 'Texture' : mode === 'meshes' ? '3D Mesh' : 'Mod Element'}</button>
      </div>
    </div>

    <div class="ws-toolbar">
      ${mode === 'elements' ? `
        <div class="pill-group">
          ${[
            ['all', 'All'],
            ['block', 'Blocks'],
            ['bent', 'Bents'],
            ['ment', 'Ments'],
            ['envrect', 'EnvRects'],
            ['window', 'Windows'],
            ['script', 'Scripts'],
          ].map(([k, lbl]) => `<button type="button" class="pill-btn ${wsFilter === k ? 'active' : ''}" data-wf="${k}">${lbl}</button>`).join('')}
        </div>
      ` : '<div></div>'}
      <input type="search" id="ws-search" value="${esc(wsSearch)}" placeholder="Filter by name or ID..." />
    </div>

    ${visible.length === 0 ? `
      <div class="empty-state">
        <h3>No ${mode === 'elements' ? 'mod elements' : mode} yet</h3>
        <p class="muted">Create a new ${mode === 'textures' ? 'texture' : mode === 'meshes' ? '3D mesh' : 'block, bent, ment, window, or script'} to get started.</p>
        <button type="button" class="btn btn-primary" id="empty-add-btn">+ New ${mode === 'textures' ? 'Texture' : mode === 'meshes' ? '3D Mesh' : 'Element'}</button>
      </div>
    ` : `
      <div class="el-grid">
        ${visible.map((it) => `
          <div class="el-card" data-kind="${it.kind}" data-id="${esc(it.id)}">
            <div class="el-card-top">
              ${it.thumb ? `<img src="${it.thumb}" class="el-thumb" alt="" />` : `<div class="el-icon" style="--accent-color:${it.color}">${it.icon}</div>`}
              <div class="el-card-meta">
                <div class="el-card-name">${esc(it.name)}</div>
                <div class="el-card-code">${esc(it.codeName)}</div>
              </div>
              <span class="el-kind-badge">${it.kind}</span>
            </div>
            <div class="el-card-sub">${esc(it.subtitle)}</div>
            <div class="el-card-foot">
              <button type="button" class="btn btn-xs btn-secondary el-open">Edit</button>
              <button type="button" class="btn btn-xs el-dup" title="Duplicate">Copy</button>
              <button type="button" class="btn btn-xs btn-danger el-del" title="Delete">Delete</button>
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;

  container.querySelector('#ws-add-btn')?.addEventListener('click', () => openNewElementModal(addAction));
  container.querySelector('#empty-add-btn')?.addEventListener('click', () => openNewElementModal(addAction));

  container.querySelectorAll('[data-wf]').forEach((b) => b.addEventListener('click', () => {
    wsFilter = b.dataset.wf;
    renderWorkspace(container, mode);
  }));

  const searchIn = container.querySelector('#ws-search');
  searchIn?.addEventListener('input', (e) => {
    wsSearch = e.target.value;
    renderWorkspace(container, mode);
    const s2 = container.querySelector('#ws-search');
    s2.focus();
    s2.setSelectionRange(wsSearch.length, wsSearch.length);
  });

  container.querySelectorAll('.el-card').forEach((card) => {
    const kind = card.dataset.kind;
    const id = card.dataset.id;
    const open = () => openView({ type: 'edit', kind, id });
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      open();
    });
    card.querySelector('.el-open').addEventListener('click', open);
    card.querySelector('.el-dup').addEventListener('click', () => duplicateElement(kind, id));
    card.querySelector('.el-del').addEventListener('click', () => deleteElement(kind, id));
  });
}

function getCollection(kind) {
  const map = {
    block: project.blocks,
    bent: project.bents,
    ment: project.ments,
    envrect: project.envrects,
    window: project.windows,
    script: project.scripts,
    texture: project.textures,
    mesh: project.meshes,
  };
  return map[kind];
}

function duplicateElement(kind, id) {
  const arr = getCollection(kind);
  const src = arr?.find((x) => x.id === id);
  if (!src) return;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = uniqueId(src.id + '_copy', arr.map((x) => x.id));
  copy.name = kind === 'texture' || kind === 'mesh' ? copy.id : `${src.name} Copy`;
  arr.push(copy);
  persist();
  toast(`Duplicated ${copy.name}`, 'success');
  renderCurrentView();
}

function deleteElement(kind, id) {
  const arr = getCollection(kind);
  if (!arr) return;
  const idx = arr.findIndex((x) => x.id === id);
  if (idx === -1) return;
  const removed = arr.splice(idx, 1)[0];
  persist();
  toast(`Deleted ${removed.name}`, 'info');
  openView({ type: kind === 'texture' ? 'textures' : kind === 'mesh' ? 'meshes' : 'workspace' });
}

// ============================================================================
// GENERATED PACKAGE EXPLORER
// ============================================================================
function renderPackageExplorer(container) {
  const pkg = generateModPackage(project);
  if (!selectedPkgFile || !pkg.files.some((f) => f.path === selectedPkgFile)) {
    selectedPkgFile = pkg.files[0]?.path || null;
  }
  const activeFile = pkg.files.find((f) => f.path === selectedPkgFile);

  container.innerHTML = `
    <div class="editor-header">
      <div>
        <h2>Package Files <span class="tag">${pkg.files.length} files</span></h2>
        <p class="muted">Preview of <code>Input/Packages/${esc(pkg.modId)}/</code> as exported in the ZIP archive.</p>
      </div>
      <button type="button" class="btn btn-export" id="pkg-export-btn">${ICONS.export} Download ${esc(pkg.modId)}.zip</button>
    </div>

    ${pkg.warnings.length > 0 ? `
      <div class="warn-box">
        <strong>Warnings (${pkg.warnings.length}):</strong>
        <ul>${pkg.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
      </div>
    ` : `<div class="ok-box">0 warnings. Package structure and <code>cached_lua_scripts.dat</code> files are valid for <code>Input/Packages/</code>.</div>`}

    <div class="pkg-split">
      <div class="pkg-tree card">
        <div class="pkg-tree-head">Files</div>
        <div class="pkg-file-list">
          ${pkg.files.map((f) => `
            <button type="button" class="pkg-file-btn ${f.path === selectedPkgFile ? 'active' : ''}" data-fpath="${esc(f.path)}">
              <span class="pkg-file-icon">${f.path.endsWith('.png') ? ICONS.texture : f.path.endsWith('.obj') ? ICONS.mesh : f.path.endsWith('.ogg') ? ICONS.sound : ICONS.file}</span>
              <span class="pkg-file-path">${esc(f.path.replace(pkg.modId + '/', ''))}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="pkg-viewer card">
        <div class="proc-head" style="margin-bottom:8px">
          <div>
            <strong>${esc(activeFile?.path || '')}</strong>
            <span class="muted" style="margin-left:8px;font-size:11px">${activeFile ? (activeFile.isBinary ? `${activeFile.content.length} bytes` : `${activeFile.content.length} chars`) : ''}</span>
          </div>
          ${activeFile && !activeFile.isBinary ? `<button type="button" class="btn btn-xs" id="pkg-copy-btn">${ICONS.copy} Copy</button>` : ''}
        </div>
        ${activeFile?.path.endsWith('.png') ? `
          <div class="binary-preview">
            <img src="${project.textures.find((t) => activeFile.path.endsWith(`/${sanitizeId(t.name)}.png`))?.dataUrl || ''}" class="binary-img" />
          </div>
        ` : activeFile?.isBinary ? `
          <div class="proc-empty">Binary asset (${activeFile.content.length} bytes) — bundled directly into the exported ZIP archive.</div>
        ` : `
          <pre class="code-viewer">${esc(activeFile?.content || '')}</pre>
        `}
      </div>
    </div>
  `;

  container.querySelector('#pkg-export-btn').addEventListener('click', exportZip);
  container.querySelector('#pkg-copy-btn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      toast('Copied file contents to clipboard!', 'success');
    } catch {
      toast('Clipboard permission denied', 'error');
    }
  });
  container.querySelectorAll('.pkg-file-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedPkgFile = btn.dataset.fpath;
      renderPackageExplorer(container);
    });
  });
}

// ============================================================================
// EXPORT / IMPORT / TEMPLATES / HELP MODALS
// ============================================================================
function exportZip() {
  try {
    const pkg = generateModPackage(project);
    const blob = buildZipBlob(pkg.files);
    triggerDownload(blob, `${pkg.modId}.zip`);
    toast(`Exported ${pkg.modId}.zip (${pkg.files.length} files)!`, 'success');
  } catch (err) {
    console.error(err);
    toast(`Export failed: ${err.message}`, 'error');
  }
}

function saveProjectJson() {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${sanitizeId(project.meta.modId)}.fbwmod.json`);
  toast('Saved project JSON!', 'success');
}

function openTemplatesModal() {
  const modal = document.getElementById('modal-host');
  modal.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal">
        <div class="modal-head">
          <h3>Start New Mod Project</h3>
          <button type="button" class="btn-icon modal-close">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:8px">
          <button type="button" class="template-card" id="tpl-starter">
            <strong>Example Xar Pack</strong>
            <span class="muted">Sample workspace with a solid fractal block, custom 3D block, bent pickup, monster + projectile ment, trigger zone, shop window, global var, texture, and .obj mesh.</span>
          </button>
          <button type="button" class="template-card" id="tpl-empty">
            <strong>Empty Workspace</strong>
            <span class="muted">Blank project with only the base package structure.</span>
          </button>
        </div>
      </div>
    </div>
  `;
  modal.querySelector('.modal-close').addEventListener('click', () => { modal.innerHTML = ''; });
  modal.querySelector('.modal-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) modal.innerHTML = ''; });
  modal.querySelector('#tpl-starter').addEventListener('click', () => {
    project = createStarterProject();
    persist();
    modal.innerHTML = '';
    toast('Loaded Example Xar Pack', 'success');
    openView({ type: 'workspace' });
  });
  modal.querySelector('#tpl-empty').addEventListener('click', () => {
    project = createEmptyProject();
    persist();
    modal.innerHTML = '';
    toast('Created new blank mod workspace!', 'info');
    openView({ type: 'workspace' });
  });
}

function openHelpModal() {
  const modal = document.getElementById('modal-host');
  modal.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal modal-lg">
        <div class="modal-head">
          <h3>How to Install Mods &amp; Host on GitHub Pages</h3>
          <button type="button" class="btn-icon modal-close">✕</button>
        </div>
        <div class="modal-body help-content">
          <h4>1. Installing Your Exported Mod in Fractal Block World</h4>
          <ol>
            <li>Click <strong>Export .ZIP</strong> in the top bar.</li>
            <li>Extract the folder into:<br /><code>&lt;Steam&gt;/steamapps/common/Fractal Block World/Input/Packages/</code></li>
            <li>Launch Fractal Block World, select <strong>xar</strong>, open <strong>Mods</strong>, and enable your package.</li>
          </ol>
          <p class="muted">Note: FBW Creator automatically builds <code>BasicEnts/cached_lua_scripts.dat</code>, <code>MovingEnts/cached_lua_scripts.dat</code>, and <code>EnvRects/cached_lua_scripts.dat</code>, which Fractal Block World requires for user packages.</p>

          <h4>2. Hosting FBW Creator on GitHub Pages (Zero Build Step!)</h4>
          <ol>
            <li>Push the <code>fbw-mod-creator/</code> folder contents to a GitHub repository (e.g. <code>fbw-mod-creator</code>).</li>
            <li>Open your repository on GitHub → <strong>Settings → Pages</strong>.</li>
            <li>Under <strong>Build and deployment</strong>, choose <strong>Deploy from a branch</strong> → select <code>main</code> and <code>/ (root)</code> → click <strong>Save</strong>.</li>
            <li>Your live MCreator-style FBW Mod Creator will be online at <code>https://&lt;username&gt;.github.io/&lt;repo&gt;/</code> within ~1 minute — 100% static HTML/CSS/JS with zero external dependencies!</li>
          </ol>
        </div>
      </div>
    </div>
  `;
  modal.querySelector('.modal-close').addEventListener('click', () => { modal.innerHTML = ''; });
  modal.querySelector('.modal-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) modal.innerHTML = ''; });
}

// ============================================================================
// NAVIGATION ROUTER
// ============================================================================
function openView(view) {
  currentView = view;
  renderCurrentView();
}

function renderCurrentView() {
  const main = document.getElementById('main-stage');
  const v = currentView;

  if (v.type === 'workspace') {
    setActiveNav('workspace');
    renderWorkspace(main, 'elements');
  } else if (v.type === 'textures') {
    setActiveNav('textures');
    renderWorkspace(main, 'textures');
  } else if (v.type === 'meshes') {
    setActiveNav('meshes');
    renderWorkspace(main, 'meshes');
  } else if (v.type === 'sounds') {
    setActiveNav('sounds');
    renderSoundsEditor(main, { project, onChange: persist });
  } else if (v.type === 'globals') {
    setActiveNav('globals');
    renderGlobalsEditor(main, { project, onChange: persist });
  } else if (v.type === 'settings') {
    setActiveNav('settings');
    renderModSettingsEditor(main, { project, onChange: persist });
  } else if (v.type === 'package') {
    setActiveNav('package');
    renderPackageExplorer(main);
  } else if (v.type === 'edit') {
    const arr = getCollection(v.kind);
    const item = arr?.find((x) => x.id === v.id);
    if (!item) {
      openView({ type: 'workspace' });
      return;
    }
    setActiveNav(v.kind === 'texture' ? 'textures' : v.kind === 'mesh' ? 'meshes' : 'workspace');

    const backBar = document.createElement('div');
    backBar.className = 'back-crumb';
    backBar.innerHTML = `<button type="button" class="btn btn-xs" id="crumb-back">← Back to ${v.kind === 'texture' ? 'Textures' : v.kind === 'mesh' ? '3D Meshes' : 'Workspace'}</button>`;
    main.innerHTML = '';
    main.appendChild(backBar);
    const mount = document.createElement('div');
    main.appendChild(mount);

    backBar.querySelector('#crumb-back').addEventListener('click', () => {
      openView({ type: v.kind === 'texture' ? 'textures' : v.kind === 'mesh' ? 'meshes' : 'workspace' });
    });

    const onDelete = () => deleteElement(v.kind, v.id);
    if (v.kind === 'block') {
      renderBlockEditor(mount, { block: item, project, onChange: persist, onDelete, openPicker: openAssetPicker });
    } else if (v.kind === 'bent') {
      renderBentEditor(mount, { bent: item, project, onChange: persist, onDelete, openPicker: openAssetPicker });
    } else if (v.kind === 'ment') {
      renderMentEditor(mount, { ment: item, project, onChange: persist, onDelete, openPicker: openAssetPicker });
    } else if (v.kind === 'envrect') {
      renderEnvRectEditor(mount, { envrect: item, project, onChange: persist, onDelete, openPicker: openAssetPicker });
    } else if (v.kind === 'window') {
      renderWindowEditor(mount, { win: item, project, onChange: persist, onDelete, openPicker: openAssetPicker });
    } else if (v.kind === 'script') {
      renderScriptEditor(mount, { script: item, project, onChange: persist, onDelete, openPicker: openAssetPicker });
    } else if (v.kind === 'mesh') {
      renderMeshStudio(mount, { mesh: item, project, onChange: persist, onDelete, openPicker: openAssetPicker });
    } else if (v.kind === 'texture') {
      renderTextureStudio(mount, {
        texture: item,
        onSave: (updated) => {
          const idx = project.textures.findIndex((t) => t.id === item.id);
          if (idx !== -1) project.textures[idx] = updated;
          v.id = updated.id;
          persist();
          toast(`Saved texture "${updated.name}"!`, 'success');
        },
        onDelete,
      });
    }
  }
}

// ============================================================================
// BOOTSTRAP
// ============================================================================
function init() {
  // Inject crisp monochrome SVG icons into sidebar items
  document.querySelectorAll('[data-ico]').forEach((el) => {
    const k = el.dataset.ico;
    if (ICONS[k]) el.insertAdjacentHTML('afterbegin', ICONS[k]);
  });

  updateHeaderMeta();
  updateSidebarCounts();

  const hdrName = document.getElementById('hdr-mod-name');
  hdrName.addEventListener('input', () => {
    const prevAutoId = sanitizeId(project.meta.name || 'my_fbw_mod');
    const shouldSyncId = !project.meta.modId || project.meta.modId === prevAutoId;
    project.meta.name = hdrName.value;
    if (shouldSyncId && hdrName.value.trim()) {
      project.meta.modId = sanitizeId(hdrName.value, 'my_fbw_mod');
    }
    sizeNameInput(hdrName);
    persist();
    if (currentView.type === 'settings' || currentView.type === 'package') renderCurrentView();
  });
  hdrName.addEventListener('blur', () => {
    if (!hdrName.value.trim()) {
      hdrName.value = 'My FBW Mod';
      project.meta.name = hdrName.value;
      persist();
    }
    sizeNameInput(hdrName);
  });
  hdrName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') hdrName.blur();
  });
  document.getElementById('hdr-mod-id').addEventListener('click', () => openView({ type: 'settings' }));

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => openView({ type: btn.dataset.nav }));
  });

  document.getElementById('btn-new-element').addEventListener('click', () => openNewElementModal());
  document.getElementById('btn-export-zip').addEventListener('click', exportZip);
  document.getElementById('btn-save-json').addEventListener('click', saveProjectJson);
  document.getElementById('btn-templates').addEventListener('click', openTemplatesModal);
  document.getElementById('btn-help').addEventListener('click', openHelpModal);

  document.getElementById('input-load-json').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !parsed.meta) throw new Error('Invalid .fbwmod.json file');
        project = { ...createEmptyProject(), ...parsed, meta: { ...createEmptyProject().meta, ...parsed.meta } };
        persist();
        toast(`Loaded project "${project.meta.name}"!`, 'success');
        openView({ type: 'workspace' });
      } catch (err) {
        toast(`Could not load project: ${err.message}`, 'error');
      }
    };
    reader.readAsText(f);
    e.target.value = '';
  });

  openView({ type: 'workspace' });
}

document.addEventListener('DOMContentLoaded', init);
