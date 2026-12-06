// Dedicated MCreator-style visual editors for every FBW Mod Element
import { sanitizeId, createActionStep } from './state.js';
import { Preview3D } from './preview3d.js';
import { PRIMITIVE_TYPES, generatePrimitiveObj, UNIT_CUBE_OBJ } from './mesh-gen.js';
import { renderProcedureEditor } from './procedure-editor.js';
import { generateModPackage } from './lua-generator.js';
import { ICONS } from './icons.js';
import { VANILLA_CATALOG } from './vanilla-catalog.js';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolvePreviewMesh(project, meshName) {
  if (!meshName) return { objText: UNIT_CUBE_OBJ, objUrl: null, isUnitCube: true, defaultTex: null };
  const custom = (project.meshes || []).find((m) => m.name === meshName || m.id === meshName);
  if (custom && custom.objText) {
    return { objText: custom.objText, objUrl: null, isUnitCube: false, defaultTex: custom.defaultTex || null };
  }
  const vanilla = VANILLA_CATALOG.meshFiles?.[meshName];
  if (vanilla) {
    return { objText: UNIT_CUBE_OBJ, objUrl: vanilla.file, isUnitCube: false, defaultTex: vanilla.tex || null };
  }
  return { objText: generatePrimitiveObj('octahedron'), objUrl: null, isUnitCube: false, defaultTex: null };
}

function getPreviewTexUrl(project, texName) {
  if (!texName) return null;
  const custom = (project.textures || []).find((t) => t.name === texName || t.id === texName);
  if (custom?.dataUrl) return custom.dataUrl;
  return VANILLA_CATALOG.textureFiles?.[texName] || null;
}

function getBlockFaceTexUrls(project, block) {
  const main = getPreviewTexUrl(project, block.tex);
  return {
    xPos: getPreviewTexUrl(project, block.texXPos) || main,
    xNeg: getPreviewTexUrl(project, block.texXNeg) || main,
    yPos: getPreviewTexUrl(project, block.texYPos) || main,
    yNeg: getPreviewTexUrl(project, block.texYNeg) || main,
    zPos: getPreviewTexUrl(project, block.texZPos) || main,
    zNeg: getPreviewTexUrl(project, block.texZNeg) || main,
  };
}

function renderFbwColorPreview(text) {
  const parts = String(text || '').split(/(\^x[0-9a-fA-F]{6}|\^!)/g);
  let curColor = null;
  let html = '';
  for (const part of parts) {
    if (/^\^x[0-9a-fA-F]{6}$/.test(part)) {
      curColor = '#' + part.slice(2);
    } else if (part === '^!') {
      curColor = null;
    } else if (part) {
      html += curColor
        ? `<span style="color:${curColor}">${esc(part)}</span>`
        : `<span>${esc(part)}</span>`;
    }
  }
  return html;
}

function bindFieldInputs(root, obj, onMutate) {
  root.querySelectorAll('[data-bind]').forEach((el) => {
    const key = el.dataset.bind;
    const ev = el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input';
    el.addEventListener(ev, () => {
      if (el.type === 'checkbox') obj[key] = el.checked;
      else if (el.type === 'number') obj[key] = el.value === '' ? 0 : parseFloat(el.value);
      else obj[key] = el.value;
      onMutate(key);
    });
  });
}

function bindPickers(root, obj, openPicker, onPicked) {
  root.querySelectorAll('[data-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.pick;
      const key = btn.dataset.target;
      openPicker(kind, obj[key] || '', (val) => {
        obj[key] = val;
        const inp = root.querySelector(`[data-bind="${key}"]`);
        if (inp) inp.value = val;
        onPicked(key, val);
      });
    });
  });
}

function showLiveLuaTab(container, project, fileSuffix) {
  const pre = container.querySelector('.live-lua-code');
  if (!pre) return;
  const pkg = generateModPackage(project);
  const match = pkg.files.find((f) => f.path.endsWith(fileSuffix));
  pre.textContent = match ? match.content : '-- Save or add content to preview generated Lua.';
}

// ============================================================================
// 1. BLOCK EDITOR
// ============================================================================
export function renderBlockEditor(container, { block, project, onChange, onDelete, openPicker }) {
  let activeTab = 'look'; // look | interior | events | vars | lua

  const render = () => {
    const isCustom = block.category === 'custom_render';
    const isOneWay = block.category === 'one_way';
    const isLadder = block.category === 'ladder';
    const showSides = !isCustom && !isLadder;

    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>Block: ${esc(block.name)} <span class="tag tag-block">block_${esc(block.id)}</span></h2>
          <p class="muted">WorldNode block script exported to <code>WorldNodes/Nodes/block_${esc(block.id)}.lua</code></p>
        </div>
        <div class="editor-actions">
          <button type="button" class="btn btn-danger" id="el-del">Delete Block</button>
        </div>
      </div>

      <div class="editor-tabs">
        <button type="button" class="tab-btn ${activeTab === 'look' ? 'active' : ''}" data-tab="look">Look &amp; Physics</button>
        <button type="button" class="tab-btn ${activeTab === 'interior' ? 'active' : ''}" data-tab="interior">Fractal Interior</button>
        <button type="button" class="tab-btn ${activeTab === 'events' ? 'active' : ''}" data-tab="events">Triggers &amp; Actions</button>
        <button type="button" class="tab-btn ${activeTab === 'vars' ? 'active' : ''}" data-tab="vars">Variables</button>
        <button type="button" class="tab-btn ${activeTab === 'lua' ? 'active' : ''}" data-tab="lua">Lua Output</button>
      </div>

      <div class="editor-split">
        <div class="editor-main">
          ${activeTab === 'look' ? `
            <div class="card">
              <h3>Identity & Block Type</h3>
              <div class="form-grid-2">
                <div class="field">
                  <label>Display Name</label>
                  <input type="text" data-bind="name" value="${esc(block.name)}" />
                </div>
                <div class="field">
                  <label>Block ID (becomes <code>block_${esc(block.id)}</code>)</label>
                  <input type="text" id="block-id-input" value="${esc(block.id)}" />
                </div>
              </div>
              <div class="field" style="margin-top:10px">
                <label>Block Archetype / Physics</label>
                <div class="pill-group">
                  ${[
                    ['solid', 'Solid Cube'],
                    ['walkthrough', 'Walk-Through'],
                    ['glass', 'Glass'],
                    ['one_way', 'One-Way'],
                    ['ladder', 'Ladder'],
                    ['custom_render', 'Custom 3D Render'],
                  ].map(([k, lbl]) => `<button type="button" class="pill-btn ${block.category === k ? 'active' : ''}" data-cat="${k}">${lbl}</button>`).join('')}
                </div>
              </div>
              ${isOneWay ? `
                <div class="field" style="margin-top:10px">
                  <label>One-Way Passable Direction</label>
                  <select data-bind="oneWayDir">
                    ${['X_POS', 'X_NEG', 'Y_POS', 'Y_NEG', 'Z_POS', 'Z_NEG'].map((d) => `<option value="${d}" ${block.oneWayDir === d ? 'selected' : ''}>ONE_WAY_${d}</option>`).join('')}
                  </select>
                </div>
              ` : ''}
              ${isLadder ? `
                <div class="field" style="margin-top:10px">
                  <label>Ladder Wall Side</label>
                  <select data-bind="ladderDir">
                    ${['x_pos', 'x_neg', 'y_pos', 'y_neg'].map((d) => `<option value="${d}" ${block.ladderDir === d ? 'selected' : ''}>ladder_${d}</option>`).join('')}
                  </select>
                </div>
              ` : ''}
            </div>

            <div class="card">
              <h3>Textures & Visuals</h3>
              <div class="field">
                <label>${isLadder ? 'Ladder Texture' : 'Main Texture (all sides default)'}</label>
                <div class="input-with-btn">
                  <input type="text" data-bind="tex" value="${esc(block.tex)}" placeholder="e.g. block_default or your custom texture" />
                  <button type="button" class="btn btn-sm" data-pick="texture" data-target="tex">Browse Textures</button>
                </div>
              </div>

              ${showSides ? `
                <div class="sub-label" style="margin-top:12px">Optional Per-Face Textures (leave blank to use Main Texture)</div>
                <div class="form-grid-3">
                  ${[
                    ['texZPos', 'Top (+Z)'], ['texZNeg', 'Bottom (-Z)'],
                    ['texXPos', 'East (+X)'], ['texXNeg', 'West (-X)'],
                    ['texYPos', 'North (+Y)'], ['texYNeg', 'South (-Y)'],
                  ].map(([k, lbl]) => `
                    <div class="field">
                      <label>${lbl}</label>
                      <div class="input-with-btn">
                        <input type="text" data-bind="${k}" value="${esc(block[k])}" placeholder="same" />
                        <button type="button" class="btn btn-xs" data-pick="texture" data-target="${k}">...</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : ''}

              ${isCustom ? `
                <div class="form-grid-2" style="margin-top:12px">
                  <div class="field">
                    <label>3D Mesh (empty = unit cube)</label>
                    <div class="input-with-btn">
                      <input type="text" data-bind="mesh" value="${esc(block.mesh)}" placeholder="cube (default)" />
                      <button type="button" class="btn btn-sm" data-pick="mesh" data-target="mesh">Browse Meshes</button>
                    </div>
                  </div>
                  <div class="field">
                    <label>Color Tint</label>
                    <div class="input-with-btn">
                      <input type="color" data-bind="tint" value="${esc(block.tint || '#ffffff')}" style="width:48px;padding:2px" />
                      <input type="text" data-bind="tint" value="${esc(block.tint || '#ffffff')}" />
                    </div>
                  </div>
                </div>
                <div class="form-grid-4" style="margin-top:10px">
                  <div class="field"><label>Size (0.05-2)</label><input type="number" step="0.05" min="0.05" max="2" data-bind="size" value="${esc(block.size)}" /></div>
                  <div class="field"><label>Opacity (0.05-1)</label><input type="number" step="0.05" min="0.05" max="1" data-bind="alpha" value="${esc(block.alpha)}" /></div>
                  <div class="field"><label>Spin (deg/s)</label><input type="number" step="5" data-bind="spin" value="${esc(block.spin)}" /></div>
                  <div class="field"><label>Render VCP Depth</label><input type="number" min="1" max="6" data-bind="renderMaxVcp" value="${esc(block.renderMaxVcp ?? 3)}" /></div>
                </div>
                <div class="check-bar" style="margin-top:10px">
                  <label class="check-row"><input type="checkbox" data-bind="glow" ${block.glow ? 'checked' : ''} /> Glow (Fullbright / No Lighting)</label>
                  <label class="check-row"><input type="checkbox" data-bind="pulse" ${block.pulse ? 'checked' : ''} /> Pulse Animation</label>
                </div>
              ` : ''}
            </div>
          ` : ''}

          ${activeTab === 'interior' ? `
            <div class="card">
              <h3>Fractal Interior Generator (<code>p.__main()</code>)</h3>
              <p class="muted" style="margin-bottom:12px">In Fractal Block World, shrinking inside a block reveals a 16×16×16 sub-world generated by <code>__main()</code>!</p>
              <div class="field">
                <label>Interior Layout Preset</label>
                <select data-bind="interiorMode" id="interior-mode-sel">
                  <option value="default" ${block.interiorMode === 'default' ? 'selected' : ''}>Solid / Uniform Default Sub-Block</option>
                  <option value="empty_room" ${block.interiorMode === 'empty_room' ? 'selected' : ''}>Hollow 14×14×14 Room</option>
                  <option value="edges" ${block.interiorMode === 'edges' ? 'selected' : ''}>Framed Wireframe Edges (std.create_edges)</option>
                  <option value="pedestal" ${block.interiorMode === 'pedestal' ? 'selected' : ''}>Pedestal Sanctuary Room (with center block/bent/text)</option>
                  <option value="cross_hall" ${block.interiorMode === 'cross_hall' ? 'selected' : ''}>6-Way Cross Corridor Hub</option>
                  <option value="pillars" ${block.interiorMode === 'pillars' ? 'selected' : ''}>4-Pillar Temple Hall</option>
                  <option value="custom_lua" ${block.interiorMode === 'custom_lua' ? 'selected' : ''}>Custom WorldNode Lua</option>
                </select>
              </div>
              ${block.interiorMode !== 'custom_lua' ? `
                <div class="form-grid-2" style="margin-top:10px">
                  <div class="field">
                    <label>Empty / Fill Sub-Block</label>
                    <div class="input-with-btn">
                      <input type="text" data-bind="defaultSubBlock" value="${esc(block.defaultSubBlock)}" />
                      <button type="button" class="btn btn-xs" data-pick="block" data-target="defaultSubBlock">Pick</button>
                    </div>
                  </div>
                  <div class="field">
                    <label>Wall / Frame Sub-Block</label>
                    <div class="input-with-btn">
                      <input type="text" data-bind="wallSubBlock" value="${esc(block.wallSubBlock)}" />
                      <button type="button" class="btn btn-xs" data-pick="block" data-target="wallSubBlock">Pick</button>
                    </div>
                  </div>
                </div>
                ${block.interiorMode === 'pedestal' ? `
                  <div class="form-grid-2" style="margin-top:10px">
                    <div class="field">
                      <label>Pedestal Top Block (at 7,7,6)</label>
                      <div class="input-with-btn">
                        <input type="text" data-bind="interiorCenterBlock" value="${esc(block.interiorCenterBlock)}" />
                        <button type="button" class="btn btn-xs" data-pick="block" data-target="interiorCenterBlock">Pick</button>
                      </div>
                    </div>
                    <div class="field">
                      <label>Optional Bent above Pedestal (at 7,7,7)</label>
                      <div class="input-with-btn">
                        <input type="text" data-bind="interiorBent" value="${esc(block.interiorBent)}" placeholder="none" />
                        <button type="button" class="btn btn-xs" data-pick="bent" data-target="interiorBent">Pick</button>
                      </div>
                    </div>
                  </div>
                  <div class="field" style="margin-top:10px">
                    <label>Optional Lore Text Box (bent_base_txt inside room)</label>
                    <textarea rows="2" data-bind="interiorText" placeholder="Leave empty for no text box">${esc(block.interiorText)}</textarea>
                  </div>
                ` : ''}
              ` : `
                <div class="field" style="margin-top:10px">
                  <label>Custom <code>p.__main()</code> Lua Body</label>
                  <textarea rows="10" class="code-input" data-bind="interiorLua" placeholder="set_default_block(&quot;block_s&quot;)\nstd.create_center(12, &quot;block_e&quot;)">${esc(block.interiorLua)}</textarea>
                </div>
              `}
            </div>
          ` : ''}

          ${activeTab === 'events' ? `
            <div class="card">
              <h3>When Used (F Key)</h3>
              <div class="form-grid-2">
                <div class="field">
                  <label>Use Prompt Label (shown on crosshair)</label>
                  <input type="text" data-bind="useLabel" value="${esc(block.useLabel)}" placeholder="Empty unless On Use actions exist" />
                </div>
                <div class="field">
                  <label>Consumable?</label>
                  <label class="check-row"><input type="checkbox" data-bind="useBreak" ${block.useBreak ? 'checked' : ''} /> Break block (turn to air) after use</label>
                </div>
              </div>
              <div id="proc-block-use" style="margin-top:12px"></div>
            </div>

            <div class="card">
              <h3>Secondary Use & Periodic Block Update</h3>
              <div class="form-row" style="margin-bottom:10px">
                <label class="check-row"><input type="checkbox" data-bind="updateEnabled" ${block.updateEnabled ? 'checked' : ''} /> Enable <code>__on_block_update</code> tick</label>
                <label class="inline-lbl">Run every <input type="number" min="1" max="1000" data-bind="updateSkip" value="${esc(block.updateSkip ?? 4)}" style="width:72px" /> ticks</label>
              </div>
              <div id="proc-block-update"></div>
              <div id="proc-block-sec" style="margin-top:12px"></div>
            </div>
          ` : ''}

          ${activeTab === 'vars' ? `
            <div class="card">
              <div class="proc-head">
                <div>
                  <h3>Per-Block Instance Variables</h3>
                  <p class="muted">Registered via <code>ia_block_new_var_*</code> inside <code>__type_init</code>.</p>
                </div>
                <button type="button" class="btn btn-sm btn-primary" id="add-bvar-btn">+ Add Variable</button>
              </div>
              <div id="bvar-list" style="margin-top:10px">
                ${(block.vars || []).length === 0 ? `<div class="proc-empty">No custom block variables. Add one to store per-block counters, flags, or strings!</div>` : ''}
                ${(block.vars || []).map((v, i) => `
                  <div class="var-row" data-vi="${i}">
                    <select class="bv-type" style="width:90px">
                      <option value="i" ${v.type === 'i' ? 'selected' : ''}>int</option>
                      <option value="f" ${v.type === 'f' ? 'selected' : ''}>float</option>
                      <option value="b" ${v.type === 'b' ? 'selected' : ''}>bool</option>
                      <option value="s" ${v.type === 's' ? 'selected' : ''}>string</option>
                    </select>
                    <input type="text" class="bv-name" value="${esc(v.name)}" placeholder="var_name" />
                    <input type="text" class="bv-def" value="${esc(v.defaultVal)}" placeholder="default value" />
                    <button type="button" class="btn-icon bv-del">✕</button>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${activeTab === 'lua' ? `
            <div class="card">
              <h3>Live Generated Lua (<code>WorldNodes/Nodes/block_${esc(block.id)}.lua</code>)</h3>
              <pre class="code-viewer live-lua-code"></pre>
            </div>
          ` : ''}
        </div>

        <div class="editor-aside">
          <div class="card sticky-card">
            <h3>Live 3D Preview</h3>
            <canvas id="block-3d" width="250" height="220" class="preview3d-canvas"></canvas>
            <div class="meta-pills">
              <span class="pill">Type: <code>block_${esc(block.id)}</code></span>
              <span class="pill">Category: ${esc(block.category)}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    // 3D Preview
    const buildBlockPreviewOpts = () => {
      const customMesh = block.category === 'custom_render'
        ? resolvePreviewMesh(project, block.mesh)
        : { objText: UNIT_CUBE_OBJ, objUrl: null, isUnitCube: true, defaultTex: null };
      const texName = block.tex || customMesh.defaultTex;
      return {
        objText: customMesh.objText,
        objUrl: customMesh.objUrl,
        isUnitCube: customMesh.isUnitCube,
        textureUrl: getPreviewTexUrl(project, texName),
        faceTextures: customMesh.isUnitCube ? getBlockFaceTexUrls(project, block) : null,
        tint: block.category === 'custom_render' ? (block.tint || '#ffffff') : '#ffffff',
        alpha: block.category === 'custom_render' ? block.alpha : (block.category === 'glass' ? 0.6 : 1.0),
        glow: block.category === 'custom_render' ? block.glow : false,
        pulse: block.category === 'custom_render' ? block.pulse : false,
        spin: block.category === 'custom_render' ? block.spin : 20,
        baseColor: '#6d8299',
      };
    };
    const p3d = new Preview3D(container.querySelector('#block-3d'), buildBlockPreviewOpts());
    const syncPreview = () => p3d.update(buildBlockPreviewOpts());

    container.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        render();
      });
    });

    container.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        block.category = btn.dataset.cat;
        onChange();
        render();
      });
    });

    container.querySelector('#interior-mode-sel')?.addEventListener('change', (e) => {
      block.interiorMode = e.target.value;
      onChange();
      render();
    });

    container.querySelector('#block-id-input')?.addEventListener('change', (e) => {
      block.id = sanitizeId(e.target.value, 'block');
      onChange();
      render();
    });

    bindFieldInputs(container, block, () => {
      onChange();
      syncPreview();
    });

    bindPickers(container, block, openPicker, () => {
      onChange();
      syncPreview();
    });

    if (activeTab === 'events') {
      renderProcedureEditor(container.querySelector('#proc-block-use'), {
        title: 'On Use (F Key) Procedure',
        subtitle: 'Runs when player presses F while looking at this block.',
        steps: block.onUse,
        project,
        openPicker,
        onChange: (next) => { block.onUse = next; onChange(); },
      });
      renderProcedureEditor(container.querySelector('#proc-block-update'), {
        title: 'On Block Update Procedure',
        subtitle: 'Runs periodically when discrete block update is enabled.',
        steps: block.onUpdate,
        project,
        openPicker,
        onChange: (next) => { block.onUpdate = next; onChange(); },
      });
      renderProcedureEditor(container.querySelector('#proc-block-sec'), {
        title: 'On Secondary Use Procedure',
        subtitle: 'Optional alternate interaction hook.',
        steps: block.onSecondaryUse,
        project,
        openPicker,
        onChange: (next) => { block.onSecondaryUse = next; onChange(); },
      });
    }

    if (activeTab === 'vars') {
      container.querySelector('#add-bvar-btn')?.addEventListener('click', () => {
        block.vars = block.vars || [];
        block.vars.push({ type: 'i', name: `counter_${block.vars.length + 1}`, defaultVal: '0' });
        onChange();
        render();
      });
      container.querySelectorAll('.var-row').forEach((row) => {
        const i = Number(row.dataset.vi);
        row.querySelector('.bv-type').addEventListener('change', (e) => { block.vars[i].type = e.target.value; onChange(); });
        row.querySelector('.bv-name').addEventListener('input', (e) => { block.vars[i].name = e.target.value; onChange(); });
        row.querySelector('.bv-def').addEventListener('input', (e) => { block.vars[i].defaultVal = e.target.value; onChange(); });
        row.querySelector('.bv-del').addEventListener('click', () => { block.vars.splice(i, 1); onChange(); render(); });
      });
    }

    if (activeTab === 'lua') {
      showLiveLuaTab(container, project, `block_${block.id}.lua`);
    }

    container.querySelector('#el-del')?.addEventListener('click', () => onDelete());
  };

  render();
}

// ============================================================================
// 2. BENT (BASIC ENTITY) EDITOR
// ============================================================================
export function renderBentEditor(container, { bent, project, onChange, onDelete, openPicker }) {
  let activeTab = 'look';

  const render = () => {
    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>Basic Entity (Bent): ${esc(bent.name)} <span class="tag tag-bent">bent_${esc(bent.id)}</span></h2>
          <p class="muted">Exported to <code>BasicEnts/bent_${esc(bent.id)}.lua</code> and auto-packed into <code>BasicEnts/cached_lua_scripts.dat</code></p>
        </div>
        <div class="editor-actions">
          <button type="button" class="btn btn-danger" id="el-del">Delete Bent</button>
        </div>
      </div>

      <div class="editor-tabs">
        <button type="button" class="tab-btn ${activeTab === 'look' ? 'active' : ''}" data-tab="look">Visuals &amp; Model</button>
        <button type="button" class="tab-btn ${activeTab === 'touch' ? 'active' : ''}" data-tab="touch">On Touch</button>
        <button type="button" class="tab-btn ${activeTab === 'use' ? 'active' : ''}" data-tab="use">On Use (F)</button>
        <button type="button" class="tab-btn ${activeTab === 'lua' ? 'active' : ''}" data-tab="lua">Lua Output</button>
      </div>

      <div class="editor-split">
        <div class="editor-main">
          ${activeTab === 'look' ? `
            <div class="card">
              <h3>Identity & Model</h3>
              <div class="form-grid-2">
                <div class="field"><label>Display Name</label><input type="text" data-bind="name" value="${esc(bent.name)}" /></div>
                <div class="field"><label>Bent ID (becomes <code>bent_${esc(bent.id)}</code>)</label><input type="text" id="bent-id-input" value="${esc(bent.id)}" /></div>
              </div>
              <div class="form-grid-2" style="margin-top:10px">
                <div class="field">
                  <label>3D Mesh (empty = textured cube)</label>
                  <div class="input-with-btn">
                    <input type="text" data-bind="mesh" value="${esc(bent.mesh)}" placeholder="cube (default)" />
                    <button type="button" class="btn btn-sm" data-pick="mesh" data-target="mesh">Browse Meshes</button>
                  </div>
                </div>
                <div class="field">
                  <label>Texture (empty = mesh default)</label>
                  <div class="input-with-btn">
                    <input type="text" data-bind="tex" value="${esc(bent.tex)}" placeholder="mesh default" />
                    <button type="button" class="btn btn-sm" data-pick="texture" data-target="tex">Browse Textures</button>
                  </div>
                </div>
              </div>
              <div class="form-grid-4" style="margin-top:10px">
                <div class="field"><label>Size (blocks)</label><input type="number" step="0.05" min="0.05" max="8" data-bind="size" value="${esc(bent.size)}" /></div>
                <div class="field"><label>Opacity (0.05-1)</label><input type="number" step="0.05" min="0.05" max="1" data-bind="alpha" value="${esc(bent.alpha)}" /></div>
                <div class="field"><label>Spin (deg/s)</label><input type="number" step="5" data-bind="spin" value="${esc(bent.spin)}" /></div>
                <div class="field"><label>Tint</label><input type="color" data-bind="tint" value="${esc(bent.tint || '#ffffff')}" style="height:34px;padding:2px" /></div>
              </div>
              <div class="check-bar" style="margin-top:10px">
                <label class="check-row"><input type="checkbox" data-bind="glow" ${bent.glow ? 'checked' : ''} /> Glow (Fullbright)</label>
                <label class="check-row"><input type="checkbox" data-bind="pulse" ${bent.pulse ? 'checked' : ''} /> Pulse (Pickup Bob)</label>
              </div>
            </div>

            <div class="card">
              <h3>After Trigger Behavior</h3>
              <div class="form-grid-2">
                <div class="field">
                  <label>After Touch or Use</label>
                  <select data-bind="afterAction" id="bent-after-sel">
                    <option value="stays" ${bent.afterAction === 'stays' ? 'selected' : ''}>Stays in world (repeatable)</option>
                    <option value="respawns" ${bent.afterAction === 'respawns' ? 'selected' : ''}>Disappears &amp; Respawns after timer</option>
                    <option value="gone" ${bent.afterAction === 'gone' ? 'selected' : ''}>Permanently Removed (one-time)</option>
                  </select>
                </div>
                <div class="field">
                  <label>Respawn Timer (seconds)</label>
                  <input type="number" min="1" data-bind="respawnSec" value="${esc(bent.respawnSec ?? 60)}" ${bent.afterAction !== 'respawns' ? 'disabled' : ''} />
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === 'touch' ? `
            <div class="card">
              <h3>Touch &amp; Telekinesis Settings</h3>
              <div class="check-bar">
                <label class="check-row"><input type="checkbox" data-bind="touchEnabled" ${bent.touchEnabled ? 'checked' : ''} /> Trigger when player walks into it</label>
                <label class="check-row"><input type="checkbox" data-bind="telekinesis" ${bent.telekinesis ? 'checked' : ''} /> Works with Xar Telekinesis (T)</label>
              </div>
              <div class="form-grid-3" style="margin-top:10px">
                <div class="field">
                  <label>Touch Distance Mode</label>
                  <select data-bind="touchDistMode">
                    <option value="normal" ${bent.touchDistMode === 'normal' ? 'selected' : ''}>Xar Normal Pickup Dist</option>
                    <option value="custom" ${bent.touchDistMode === 'custom' ? 'selected' : ''}>Custom Radius</option>
                  </select>
                </div>
                <div class="field"><label>Custom Radius (blocks)</label><input type="number" step="0.1" min="0.2" max="10" data-bind="touchDist" value="${esc(bent.touchDist ?? 1.2)}" /></div>
                <div class="field"><label>Cooldown (sec)</label><input type="number" step="0.1" min="0.1" data-bind="touchCooldown" value="${esc(bent.touchCooldown ?? 1.5)}" /></div>
              </div>
              <div id="proc-bent-touch" style="margin-top:12px"></div>
            </div>
          ` : ''}

          ${activeTab === 'use' ? `
            <div class="card">
              <h3>When Used (F Key)</h3>
              <div class="form-grid-2">
                <div class="field"><label>Use Prompt Label</label><input type="text" data-bind="useLabel" value="${esc(bent.useLabel)}" placeholder="Empty = cannot press F" /></div>
                <div class="field"><label>Action Mode</label><label class="check-row"><input type="checkbox" id="bent-copy-touch" data-bind="useCopiesTouch" ${bent.useCopiesTouch ? 'checked' : ''} /> Run same actions as Touch</label></div>
              </div>
              <div id="proc-bent-use" style="margin-top:12px"></div>
            </div>
          ` : ''}

          ${activeTab === 'lua' ? `
            <div class="card">
              <h3>Live Generated Lua (<code>BasicEnts/bent_${esc(bent.id)}.lua</code>)</h3>
              <pre class="code-viewer live-lua-code"></pre>
            </div>
          ` : ''}
        </div>

        <div class="editor-aside">
          <div class="card sticky-card">
            <h3>Live 3D Bent Preview</h3>
            <canvas id="bent-3d" width="250" height="220" class="preview3d-canvas"></canvas>
            <div class="meta-pills">
              <span class="pill">Type: <code>bent_${esc(bent.id)}</code></span>
              <span class="pill">After: ${esc(bent.afterAction)}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    const buildBentPreviewOpts = () => {
      const m = resolvePreviewMesh(project, bent.mesh);
      const texName = bent.tex || m.defaultTex;
      return {
        objText: m.objText,
        objUrl: m.objUrl,
        isUnitCube: m.isUnitCube,
        textureUrl: getPreviewTexUrl(project, texName),
        tint: bent.tint || '#ffffff',
        alpha: bent.alpha,
        glow: bent.glow,
        pulse: bent.pulse,
        spin: bent.spin,
        baseColor: '#b38b4d',
      };
    };
    const p3d = new Preview3D(container.querySelector('#bent-3d'), buildBentPreviewOpts());
    const syncPreview = () => p3d.update(buildBentPreviewOpts());

    container.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => { activeTab = b.dataset.tab; render(); }));
    container.querySelector('#bent-id-input')?.addEventListener('change', (e) => { bent.id = sanitizeId(e.target.value, 'bent'); onChange(); render(); });
    container.querySelector('#bent-after-sel')?.addEventListener('change', () => render());
    container.querySelector('#bent-copy-touch')?.addEventListener('change', () => render());

    bindFieldInputs(container, bent, () => { onChange(); syncPreview(); });
    bindPickers(container, bent, openPicker, () => { onChange(); syncPreview(); });

    if (activeTab === 'touch') {
      renderProcedureEditor(container.querySelector('#proc-bent-touch'), {
        title: 'On Touch Procedure',
        steps: bent.onTouch,
        project,
        openPicker,
        onChange: (next) => { bent.onTouch = next; onChange(); },
      });
    }
    if (activeTab === 'use' && !bent.useCopiesTouch) {
      renderProcedureEditor(container.querySelector('#proc-bent-use'), {
        title: 'On Use (F Key) Procedure',
        steps: bent.onUse,
        project,
        openPicker,
        onChange: (next) => { bent.onUse = next; onChange(); },
      });
    } else if (activeTab === 'use') {
      container.querySelector('#proc-bent-use').innerHTML = `<div class="proc-empty">Uncheck "Run same actions as Touch" to configure separate F-key actions (like opening a shop window!).</div>`;
    }
    if (activeTab === 'lua') showLiveLuaTab(container, project, `bent_${bent.id}.lua`);
    container.querySelector('#el-del')?.addEventListener('click', () => onDelete());
  };

  render();
}

// ============================================================================
// 3. MENT (MOVING ENTITY) EDITOR
// ============================================================================
export function renderMentEditor(container, { ment, project, onChange, onDelete, openPicker }) {
  let activeTab = 'look';

  const render = () => {
    const isProj = ment.archetype === 'monster_proj' || ment.archetype === 'player_proj';
    const isMonster = ment.archetype === 'monster';

    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>Moving Entity (Ment): ${esc(ment.name)} <span class="tag tag-ment">ment_${esc(ment.id)}</span></h2>
          <p class="muted">Exported to <code>MovingEnts/ment_${esc(ment.id)}.lua</code> and auto-packed into <code>MovingEnts/cached_lua_scripts.dat</code></p>
        </div>
        <div class="editor-actions">
          <button type="button" class="btn btn-danger" id="el-del">Delete Ment</button>
        </div>
      </div>

      <div class="editor-tabs">
        <button type="button" class="tab-btn ${activeTab === 'look' ? 'active' : ''}" data-tab="look">Archetype &amp; Body</button>
        <button type="button" class="tab-btn ${activeTab === 'ai' ? 'active' : ''}" data-tab="ai">${isProj ? 'Projectile' : 'AI & Combat'}</button>
        <button type="button" class="tab-btn ${activeTab === 'events' ? 'active' : ''}" data-tab="events">Triggers &amp; Tick</button>
        <button type="button" class="tab-btn ${activeTab === 'lua' ? 'active' : ''}" data-tab="lua">Lua Output</button>
      </div>

      <div class="editor-split">
        <div class="editor-main">
          ${activeTab === 'look' ? `
            <div class="card">
              <h3>Identity & Archetype</h3>
              <div class="form-grid-2">
                <div class="field"><label>Display Name (shown when shot)</label><input type="text" data-bind="name" value="${esc(ment.name)}" /></div>
                <div class="field"><label>Ment ID (becomes <code>ment_${esc(ment.id)}</code>)</label><input type="text" id="ment-id-input" value="${esc(ment.id)}" /></div>
              </div>
              <div class="field" style="margin-top:10px">
                <label>Moving Entity Archetype</label>
                <div class="pill-group">
                  ${[
                    ['monster', 'Monster'],
                    ['npc', 'Friendly NPC'],
                    ['monster_proj', 'Enemy Projectile'],
                    ['player_proj', 'Player Projectile'],
                    ['ambient', 'Ambient / Custom'],
                  ].map(([k, lbl]) => `<button type="button" class="pill-btn ${ment.archetype === k ? 'active' : ''}" data-arch="${k}">${lbl}</button>`).join('')}
                </div>
              </div>
            </div>

            <div class="card">
              <h3>3D Model & Appearance</h3>
              <div class="form-grid-2">
                <div class="field">
                  <label>3D Mesh (empty = cube)</label>
                  <div class="input-with-btn">
                    <input type="text" data-bind="mesh" value="${esc(ment.mesh)}" placeholder="MonsterGoblin" />
                    <button type="button" class="btn btn-sm" data-pick="mesh" data-target="mesh">Browse Meshes</button>
                  </div>
                </div>
                <div class="field">
                  <label>Texture Override (empty = mesh default)</label>
                  <div class="input-with-btn">
                    <input type="text" data-bind="tex" value="${esc(ment.tex)}" placeholder="mesh's own texture" />
                    <button type="button" class="btn btn-sm" data-pick="texture" data-target="tex">Browse Textures</button>
                  </div>
                </div>
              </div>
              <div class="form-grid-3" style="margin-top:10px">
                <div class="field"><label>Radius (blocks)</label><input type="number" step="0.1" min="0.1" max="100" data-bind="radius" value="${esc(ment.radius)}" /></div>
                <div class="field"><label>Opacity (0.05-1)</label><input type="number" step="0.05" min="0.05" max="1" data-bind="alpha" value="${esc(ment.alpha)}" /></div>
                <div class="field"><label>Fullbright</label><label class="check-row"><input type="checkbox" data-bind="glow" ${ment.glow ? 'checked' : ''} /> Ignore Lighting</label></div>
              </div>
            </div>

            ${!isProj ? `
              <div class="card">
                <h3>Body & Durability</h3>
                <div class="form-grid-3">
                  <div class="field"><label>Health (HP)</label><input type="number" min="1" max="2000000000" data-bind="health" value="${esc(ment.health)}" /></div>
                  <div class="field"><label>Respawn Time (sec)</label><input type="number" min="1" data-bind="respawnSec" value="${esc(ment.respawnSec ?? 3600)}" /></div>
                  <div class="field"><label>TTL (-1 = permanent)</label><input type="number" step="1" data-bind="ttl" value="${esc(ment.ttl ?? -1)}" /></div>
                </div>
                <div class="check-bar" style="margin-top:10px">
                  <label class="check-row"><input type="checkbox" data-bind="invulnerable" ${ment.invulnerable ? 'checked' : ''} /> Invulnerable</label>
                  <label class="check-row"><input type="checkbox" data-bind="solid" ${ment.solid ? 'checked' : ''} /> Solid to Player</label>
                  <label class="check-row"><input type="checkbox" data-bind="pointBlockCorrect" ${ment.pointBlockCorrect ? 'checked' : ''} /> Collide with Blocks</label>
                  <label class="check-row"><input type="checkbox" data-bind="mentCorrect" ${ment.mentCorrect ? 'checked' : ''} /> Collide with Ments</label>
                </div>
              </div>
            ` : ''}
          ` : ''}

          ${activeTab === 'ai' ? (isProj ? `
            <div class="card">
              <h3>Projectile Behavior</h3>
              <div class="form-grid-3">
                <div class="field"><label>Damage</label><input type="number" min="0" data-bind="projDamage" value="${esc(ment.projDamage ?? 50)}" /></div>
                <div class="field"><label>Default Speed</label><input type="number" step="0.5" min="0" data-bind="projSpeed" value="${esc(ment.projSpeed ?? 18)}" /></div>
                <div class="field"><label>Lifetime TTL (sec)</label><input type="number" step="1" min="0.5" data-bind="projTtl" value="${esc(ment.projTtl ?? 15)}" /></div>
              </div>
              <div class="check-bar" style="margin-top:10px">
                <label class="check-row"><input type="checkbox" data-bind="projHoming" ${ment.projHoming ? 'checked' : ''} /> Homing Missile</label>
                <label class="check-row"><input type="checkbox" data-bind="countsForPacifist" ${ment.countsForPacifist ? 'checked' : ''} /> Counts for Pacifist</label>
              </div>
            </div>
          ` : `
            <div class="card">
              <h3>Movement & Steering</h3>
              <div class="check-bar">
                <label class="check-row"><input type="checkbox" data-bind="homing" ${ment.homing ? 'checked' : ''} /> Chases Player</label>
                <label class="check-row"><input type="checkbox" data-bind="turns" ${ment.turns ? 'checked' : ''} /> Turns to Face Player</label>
              </div>
              <div class="form-grid-3" style="margin-top:10px">
                <div class="field"><label>Move Speed (blocks/s)</label><input type="number" step="0.5" min="0" data-bind="speed" value="${esc(ment.speed)}" /></div>
                <div class="field"><label>Keep Distance (blocks)</label><input type="number" step="0.5" min="0" data-bind="keepDist" value="${esc(ment.keepDist)}" /></div>
                <div class="field"><label>Turn Speed</label><input type="number" step="0.1" min="0" max="10" data-bind="turnSpeed" value="${esc(ment.turnSpeed ?? 0.5)}" /></div>
              </div>
            </div>

            ${isMonster ? `
              <div class="card">
                <h3>Melee & Ranged Attacks</h3>
                <div class="form-grid-3">
                  <div class="field"><label>Touch Damage (0 = off)</label><input type="number" min="0" data-bind="touchDamage" value="${esc(ment.touchDamage)}" /></div>
                  <div class="field"><label>Touch Range (blocks)</label><input type="number" step="0.5" min="0" data-bind="touchRange" value="${esc(ment.touchRange)}" /></div>
                  <div class="field"><label>Touch Interval (sec)</label><input type="number" step="0.1" min="0.1" data-bind="touchEvery" value="${esc(ment.touchEvery)}" /></div>
                </div>
                <hr class="divider" />
                <label class="check-row" style="margin-bottom:8px"><input type="checkbox" data-bind="shootEnabled" ${ment.shootEnabled ? 'checked' : ''} /> Shoots Projectiles at Player</label>
                <div class="form-grid-2">
                  <div class="field">
                    <label>Projectile Ment Type</label>
                    <div class="input-with-btn">
                      <input type="text" data-bind="shootProj" value="${esc(ment.shootProj)}" placeholder="ment_monster_goblin_proj" />
                      <button type="button" class="btn btn-sm" data-pick="projectile" data-target="shootProj">Pick Projectile</button>
                    </div>
                  </div>
                  <div class="field"><label>Shot Damage</label><input type="number" min="0" data-bind="shootDamage" value="${esc(ment.shootDamage)}" /></div>
                </div>
                <div class="form-grid-4" style="margin-top:10px">
                  <div class="field"><label>Fire Every (sec)</label><input type="number" step="0.1" min="0.1" data-bind="shootEvery" value="${esc(ment.shootEvery)}" /></div>
                  <div class="field"><label>Shot Speed</label><input type="number" step="0.5" min="0.5" data-bind="shootSpeed" value="${esc(ment.shootSpeed)}" /></div>
                  <div class="field"><label>Aggro Range</label><input type="number" step="1" min="1" data-bind="shootRange" value="${esc(ment.shootRange)}" /></div>
                  <div class="field"><label>Proj TTL (sec)</label><input type="number" step="1" min="1" data-bind="shootTtl" value="${esc(ment.shootTtl ?? 12)}" /></div>
                </div>
              </div>

              <div class="card">
                <h3>Sounds & Death Drop</h3>
                <div class="form-grid-3">
                  <div class="field">
                    <label>Hurt Sound</label>
                    <div class="input-with-btn">
                      <input type="text" data-bind="hurtSound" value="${esc(ment.hurtSound)}" />
                      <button type="button" class="btn btn-xs" data-pick="sound" data-target="hurtSound">...</button>
                    </div>
                  </div>
                  <div class="field">
                    <label>Death Sound</label>
                    <div class="input-with-btn">
                      <input type="text" data-bind="deathSound" value="${esc(ment.deathSound)}" />
                      <button type="button" class="btn btn-xs" data-pick="sound" data-target="deathSound">...</button>
                    </div>
                  </div>
                  <div class="field">
                    <label>Death Drop Bent</label>
                    <div class="input-with-btn">
                      <input type="text" data-bind="dieDropBent" value="${esc(ment.dieDropBent)}" placeholder="none" />
                      <button type="button" class="btn btn-xs" data-pick="bent" data-target="dieDropBent">...</button>
                    </div>
                  </div>
                </div>
              </div>
            ` : ''}
          `) : ''}

          ${activeTab === 'events' ? (isProj ? `
            <div class="card">
              <div id="proc-ment-hit"></div>
            </div>
          ` : `
            <div class="card">
              <h3>When Used (F Key — e.g. Talk to NPC / Open Shop)</h3>
              <div class="field" style="margin-bottom:10px"><label>Use Prompt Label</label><input type="text" data-bind="useLabel" value="${esc(ment.useLabel)}" placeholder="Empty = not usable" /></div>
              <div id="proc-ment-use"></div>
            </div>
            <div class="card"><div id="proc-ment-death"></div></div>
            <div class="card"><div id="proc-ment-tick"></div></div>
          `) : ''}

          ${activeTab === 'lua' ? `
            <div class="card">
              <h3>Live Generated Lua (<code>MovingEnts/ment_${esc(ment.id)}.lua</code>)</h3>
              <pre class="code-viewer live-lua-code"></pre>
            </div>
          ` : ''}
        </div>

        <div class="editor-aside">
          <div class="card sticky-card">
            <h3>Live 3D Ment Preview</h3>
            <canvas id="ment-3d" width="250" height="220" class="preview3d-canvas"></canvas>
            <div class="meta-pills">
              <span class="pill">Type: <code>ment_${esc(ment.id)}</code></span>
              <span class="pill">Archetype: ${esc(ment.archetype)}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    const buildMentPreviewOpts = () => {
      const m = resolvePreviewMesh(project, ment.mesh);
      const texName = ment.tex || m.defaultTex;
      return {
        objText: m.objText,
        objUrl: m.objUrl,
        isUnitCube: m.isUnitCube,
        textureUrl: getPreviewTexUrl(project, texName),
        alpha: ment.alpha,
        glow: ment.glow,
        spin: 22,
        baseColor: isProj ? '#b85c5c' : '#8570a8',
      };
    };
    const p3d = new Preview3D(container.querySelector('#ment-3d'), buildMentPreviewOpts());
    const syncPreview = () => p3d.update(buildMentPreviewOpts());

    container.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => { activeTab = b.dataset.tab; render(); }));
    container.querySelectorAll('[data-arch]').forEach((b) => b.addEventListener('click', () => {
      ment.archetype = b.dataset.arch;
      if (ment.archetype === 'npc') { ment.invulnerable = true; ment.touchDamage = 0; ment.shootEnabled = false; }
      onChange();
      render();
    }));
    container.querySelector('#ment-id-input')?.addEventListener('change', (e) => { ment.id = sanitizeId(e.target.value, 'ment'); onChange(); render(); });

    bindFieldInputs(container, ment, () => { onChange(); syncPreview(); });
    bindPickers(container, ment, openPicker, () => { onChange(); syncPreview(); });

    if (activeTab === 'events') {
      if (isProj) {
        renderProcedureEditor(container.querySelector('#proc-ment-hit'), {
          title: 'On Projectile Hit Procedure',
          steps: ment.onHit,
          project,
          openPicker,
          onChange: (next) => { ment.onHit = next; onChange(); },
        });
      } else {
        renderProcedureEditor(container.querySelector('#proc-ment-use'), {
          title: 'On Use (F Key) Procedure',
          steps: ment.onUse,
          project,
          openPicker,
          onChange: (next) => { ment.onUse = next; onChange(); },
        });
        renderProcedureEditor(container.querySelector('#proc-ment-death'), {
          title: 'On Death Procedure (via xar death hook)',
          steps: ment.onDeath,
          project,
          openPicker,
          onChange: (next) => { ment.onDeath = next; onChange(); },
        });
        renderProcedureEditor(container.querySelector('#proc-ment-tick'), {
          title: 'Every 0.1s Tick Procedure (Advanced)',
          subtitle: 'Variable inst_id holds this ment instance ID.',
          steps: ment.onTick,
          project,
          openPicker,
          onChange: (next) => { ment.onTick = next; onChange(); },
        });
      }
    }
    if (activeTab === 'lua') showLiveLuaTab(container, project, `ment_${ment.id}.lua`);
    container.querySelector('#el-del')?.addEventListener('click', () => onDelete());
  };

  render();
}

// ============================================================================
// 4. ENVRECT EDITOR
// ============================================================================
export function renderEnvRectEditor(container, { envrect, project, onChange, onDelete, openPicker }) {
  const render = () => {
    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>EnvRect Zone: ${esc(envrect.name)} <span class="tag tag-env">env_rect_${esc(envrect.id)}</span></h2>
          <p class="muted">Trigger volume exported to <code>EnvRects/env_rect_${esc(envrect.id)}.lua</code> + <code>EnvRects/cached_lua_scripts.dat</code></p>
        </div>
        <button type="button" class="btn btn-danger" id="el-del">Delete Zone</button>
      </div>
      <div class="card">
        <div class="form-grid-3">
          <div class="field"><label>Zone Name</label><input type="text" data-bind="name" value="${esc(envrect.name)}" /></div>
          <div class="field"><label>EnvRect ID</label><input type="text" id="er-id-input" value="${esc(envrect.id)}" /></div>
          <div class="field"><label>Trigger Cooldown (sec)</label><input type="number" step="0.1" min="0" data-bind="cooldown" value="${esc(envrect.cooldown ?? 1.5)}" /></div>
        </div>
        <div class="check-bar" style="margin-top:10px">
          <label class="check-row"><input type="checkbox" data-bind="triggerOnTouch" ${envrect.triggerOnTouch ? 'checked' : ''} /> Trigger on Touch (<code>__on_touch</code>)</label>
          <label class="check-row"><input type="checkbox" data-bind="triggerOnLineSeg" ${envrect.triggerOnLineSeg ? 'checked' : ''} /> Trigger on Movement Crossing (<code>__on_line_seg_hits</code>)</label>
        </div>
      </div>
      <div class="card"><div id="proc-er-enter"></div></div>
      <div class="card"><h3>Live Generated Lua</h3><pre class="code-viewer live-lua-code"></pre></div>
    `;

    container.querySelector('#er-id-input').addEventListener('change', (e) => { envrect.id = sanitizeId(e.target.value, 'zone'); onChange(); render(); });
    bindFieldInputs(container, envrect, () => { onChange(); showLiveLuaTab(container, project, `env_rect_${envrect.id}.lua`); });
    renderProcedureEditor(container.querySelector('#proc-er-enter'), {
      title: 'When Player Enters / Touches Zone',
      steps: envrect.onEnter,
      project,
      openPicker,
      onChange: (next) => { envrect.onEnter = next; onChange(); showLiveLuaTab(container, project, `env_rect_${envrect.id}.lua`); },
    });
    showLiveLuaTab(container, project, `env_rect_${envrect.id}.lua`);
    container.querySelector('#el-del').addEventListener('click', () => onDelete());
  };
  render();
}

// ============================================================================
// 5. CUSTOM WINDOW / GUI EDITOR
// ============================================================================
export function renderWindowEditor(container, { win, project, onChange, onDelete, openPicker }) {
  const render = () => {
    const btns = win.buttons || [];
    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>Window GUI: ${esc(win.name)} <span class="tag tag-win">win_${esc(win.id)}</span></h2>
          <p class="muted">Custom interactive screen exported to <code>Windows/win_${esc(win.id)}.lua</code>. Push it via "Open Custom Window" action!</p>
        </div>
        <button type="button" class="btn btn-danger" id="el-del">Delete Window</button>
      </div>

      <div class="editor-split">
        <div class="editor-main">
          <div class="card">
            <h3>Window Settings</h3>
            <div class="form-grid-3">
              <div class="field"><label>Name</label><input type="text" data-bind="name" value="${esc(win.name)}" /></div>
              <div class="field"><label>Window ID</label><input type="text" id="win-id-input" value="${esc(win.id)}" /></div>
              <div class="field"><label>Close Key</label><input type="text" data-bind="closeKey" value="${esc(win.closeKey || 'F')}" /></div>
            </div>
            <div class="field" style="margin-top:10px">
              <label>Header Title (supports <code>^xRRGGBB</code> color &amp; <code>^!</code> reset)</label>
              <input type="text" data-bind="title" value="${esc(win.title)}" />
            </div>
            <div class="check-bar" style="margin-top:10px">
              <label class="check-row"><input type="checkbox" data-bind="showGold" ${win.showGold ? 'checked' : ''} /> Show Player Gold</label>
              <label class="check-row"><input type="checkbox" data-bind="showHealth" ${win.showHealth ? 'checked' : ''} /> Show Player Health</label>
              <label class="check-row"><input type="checkbox" data-bind="showArmor" ${win.showArmor ? 'checked' : ''} /> Show Player Armor</label>
            </div>
            <div class="field" style="margin-top:10px">
              <label>Body Text Lines (one per line; supports <code>^xRRGGBB</code> colors)</label>
              <textarea rows="3" id="win-lines-input">${esc((win.subtitleLines || []).join('\n'))}</textarea>
            </div>
          </div>

          <div class="card">
            <div class="proc-head">
              <h3>Interactive Buttons (${btns.length})</h3>
              <button type="button" class="btn btn-sm btn-primary" id="win-add-btn">+ Add Button</button>
            </div>
            <div id="win-btns-container" style="margin-top:12px;display:flex;flex-direction:column;gap:12px">
              ${btns.length === 0 ? `<div class="proc-empty">No buttons yet. Add a button to make a shop, teleporter menu, or NPC dialog!</div>` : ''}
              ${btns.map((b, i) => `
                <div class="win-btn-card" data-bi="${i}">
                  <div class="form-row">
                    <div class="field" style="flex:2"><label>Button #${i + 1} Label</label><input type="text" class="wb-label" value="${esc(b.label)}" /></div>
                    <div class="field" style="max-width:120px"><label>Hotkey (opt)</label><input type="text" class="wb-hotkey" value="${esc(b.hotkey || '')}" placeholder="ENTER" /></div>
                    <button type="button" class="btn btn-xs btn-danger wb-del" style="align-self:flex-end">Remove</button>
                  </div>
                  <div class="wb-proc" style="margin-top:8px"></div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card"><h3>Live Generated Lua</h3><pre class="code-viewer live-lua-code"></pre></div>
        </div>

        <div class="editor-aside">
          <div class="card sticky-card">
            <h3>FBW Window Mockup</h3>
            <div class="fbw-win-mock" id="win-mock-preview"></div>
          </div>
        </div>
      </div>
    `;

    const updateMockup = () => {
      const mock = container.querySelector('#win-mock-preview');
      const stats = [];
      if (win.showGold) stats.push('Gold: 1,250');
      if (win.showHealth) stats.push('HP: 100');
      if (win.showArmor) stats.push('Armor: 50');
      mock.innerHTML = `
        <div class="mock-title">${renderFbwColorPreview(win.title || win.name)}</div>
        ${stats.length ? `<div class="mock-stats">${stats.join('  |  ')}</div>` : ''}
        <div class="mock-body">${(win.subtitleLines || []).map((l) => `<div>${renderFbwColorPreview(l)}</div>`).join('')}</div>
        <div class="mock-btns">
          ${(win.buttons || []).map((b) => `<div class="mock-btn">${renderFbwColorPreview(b.label || 'Button')}</div>`).join('')}
        </div>
        <div class="mock-back">Return To Game (ESC or ${esc(win.closeKey || 'F')})</div>
      `;
      showLiveLuaTab(container, project, `win_${win.id}.lua`);
    };

    container.querySelector('#win-id-input').addEventListener('change', (e) => { win.id = sanitizeId(e.target.value, 'menu'); onChange(); render(); });
    container.querySelector('#win-lines-input').addEventListener('input', (e) => {
      win.subtitleLines = e.target.value.split('\n');
      onChange();
      updateMockup();
    });

    bindFieldInputs(container, win, () => { onChange(); updateMockup(); });

    container.querySelector('#win-add-btn').addEventListener('click', () => {
      win.buttons = win.buttons || [];
      win.buttons.push({ label: `Option ${win.buttons.length + 1}`, hotkey: '', actions: [createActionStep('hud', { text: 'Clicked!' })] });
      onChange();
      render();
    });

    container.querySelectorAll('.win-btn-card').forEach((card) => {
      const i = Number(card.dataset.bi);
      const btn = win.buttons[i];
      card.querySelector('.wb-label').addEventListener('input', (e) => { btn.label = e.target.value; onChange(); updateMockup(); });
      card.querySelector('.wb-hotkey').addEventListener('input', (e) => { btn.hotkey = e.target.value.toUpperCase(); onChange(); updateMockup(); });
      card.querySelector('.wb-del').addEventListener('click', () => { win.buttons.splice(i, 1); onChange(); render(); });
      renderProcedureEditor(card.querySelector('.wb-proc'), {
        title: `Button #${i + 1} Click Actions`,
        steps: btn.actions,
        project,
        openPicker,
        onChange: (next) => { btn.actions = next; onChange(); updateMockup(); },
      });
    });

    updateMockup();
    container.querySelector('#el-del').addEventListener('click', () => onDelete());
  };
  render();
}

// ============================================================================
// 6. SCRIPT / KEYBIND / COMMAND EDITOR
// ============================================================================
export function renderScriptEditor(container, { script, project, onChange, onDelete, openPicker }) {
  const render = () => {
    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>Script / Keybind: ${esc(script.name)} <span class="tag tag-script">${esc(script.kind)}</span></h2>
          <p class="muted">Registers keybinds in <code>binds.txt</code>, console commands in <code>game_command_system</code>, or Game Lua hooks.</p>
        </div>
        <button type="button" class="btn btn-danger" id="el-del">Delete Script</button>
      </div>

      <div class="card">
        <div class="form-grid-3">
          <div class="field"><label>Name</label><input type="text" data-bind="name" value="${esc(script.name)}" /></div>
          <div class="field"><label>Script ID</label><input type="text" id="scr-id-input" value="${esc(script.id)}" /></div>
          <div class="field">
            <label>Script Type</label>
            <select data-bind="kind" id="scr-kind-sel">
              <option value="command" ${script.kind === 'command' ? 'selected' : ''}>Console Command</option>
              <option value="keybind" ${script.kind === 'keybind' ? 'selected' : ''}>Keybind + Command</option>
              <option value="load_hook" ${script.kind === 'load_hook' ? 'selected' : ''}>On Game Load (__load_game)</option>
              <option value="tick_hook" ${script.kind === 'tick_hook' ? 'selected' : ''}>Every Discrete Tick (__update_discrete_post)</option>
              <option value="raw_lua" ${script.kind === 'raw_lua' ? 'selected' : ''}>Standalone Game/*.lua Script</option>
            </select>
          </div>
        </div>

        ${(script.kind === 'command' || script.kind === 'keybind') ? `
          <div class="form-grid-3" style="margin-top:10px">
            <div class="field"><label>Console Command Name</label><input type="text" data-bind="commandName" value="${esc(script.commandName)}" placeholder="my_cmd" /></div>
            <div class="field"><label>Help Text</label><input type="text" data-bind="helpText" value="${esc(script.helpText)}" /></div>
            ${script.kind === 'keybind' ? `
              <div class="field"><label>Default Keybind (e.g. G.downup, F8.downup)</label><input type="text" data-bind="key" value="${esc(script.key || 'G.downup')}" /></div>
            ` : '<div></div>'}
          </div>
        ` : ''}
      </div>

      ${script.kind === 'raw_lua' ? `
        <div class="card">
          <h3>Raw Game Lua Script (<code>Game/game_${esc(sanitizeId(project.meta.modId))}_${esc(script.id)}.lua</code>)</h3>
          <textarea rows="14" class="code-input" data-bind="rawLua" placeholder="function p.__load_game()\n    ga_console_print(&quot;Hello from custom script!&quot;)\nend">${esc(script.rawLua)}</textarea>
        </div>
      ` : `
        <div class="card"><div id="proc-script-actions"></div></div>
      `}
    `;

    container.querySelector('#scr-id-input').addEventListener('change', (e) => { script.id = sanitizeId(e.target.value, 'script'); onChange(); render(); });
    container.querySelector('#scr-kind-sel').addEventListener('change', () => render());
    bindFieldInputs(container, script, () => onChange());

    if (script.kind !== 'raw_lua') {
      renderProcedureEditor(container.querySelector('#proc-script-actions'), {
        title: 'Script Actions',
        steps: script.actions,
        project,
        openPicker,
        onChange: (next) => { script.actions = next; onChange(); },
      });
    }
    container.querySelector('#el-del').addEventListener('click', () => onDelete());
  };
  render();
}

// ============================================================================
// 7. 3D MESH STUDIO
// ============================================================================
export function renderMeshStudio(container, { mesh, project, onChange, onDelete, openPicker }) {
  let scaleX = 1, scaleY = 1, scaleZ = 1, segments = 12;
  let wireframe = false;

  const render = () => {
    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>3D Mesh Studio: ${esc(mesh.name)} <span class="tag tag-mesh">.OBJ</span></h2>
          <p class="muted">Create procedural 3D meshes or import Wavefront <code>.obj</code> files for Blocks, Bents, and Ments.</p>
        </div>
        <div class="editor-actions">
          <label class="btn btn-secondary">${ICONS.upload} Import .OBJ<input type="file" id="mesh-upload" accept=".obj,.txt" hidden /></label>
          <button type="button" class="btn btn-danger" id="el-del">Delete Mesh</button>
        </div>
      </div>

      <div class="editor-split">
        <div class="editor-main">
          <div class="card">
            <h3>Mesh Identity</h3>
            <div class="form-grid-2">
              <div class="field"><label>Mesh Name (registered in mesh_names.txt)</label><input type="text" id="mesh-name-in" value="${esc(mesh.name)}" /></div>
              <div class="field">
                <label>Default Texture</label>
                <div class="input-with-btn">
                  <input type="text" data-bind="defaultTex" value="${esc(mesh.defaultTex || 'block_default')}" />
                  <button type="button" class="btn btn-sm" data-pick="texture" data-target="defaultTex">Pick Texture</button>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <h3>Procedural Shape Generator</h3>
            <div class="pill-group" style="margin-bottom:12px">
              ${PRIMITIVE_TYPES.map((p) => `<button type="button" class="pill-btn ${mesh.primitiveType === p.id ? 'active' : ''}" data-prim="${p.id}">${p.label}</button>`).join('')}
            </div>
            <div class="form-grid-4">
              <div class="field"><label>Scale X</label><input type="number" step="0.1" min="0.1" max="5" id="ms-sx" value="${scaleX}" /></div>
              <div class="field"><label>Scale Y</label><input type="number" step="0.1" min="0.1" max="5" id="ms-sy" value="${scaleY}" /></div>
              <div class="field"><label>Scale Z (Up)</label><input type="number" step="0.1" min="0.1" max="5" id="ms-sz" value="${scaleZ}" /></div>
              <div class="field"><label>Segments</label><input type="number" min="4" max="24" id="ms-seg" value="${segments}" /></div>
            </div>
          </div>

          <div class="card">
            <h3>Raw Wavefront .OBJ Data</h3>
            <textarea rows="12" class="code-input" id="mesh-obj-text">${esc(mesh.objText)}</textarea>
          </div>
        </div>

        <div class="editor-aside">
          <div class="card sticky-card">
            <div class="proc-head">
              <h3>Interactive 3D Viewport</h3>
              <label class="check-pill"><input type="checkbox" id="mesh-wire" ${wireframe ? 'checked' : ''} /> Wire</label>
            </div>
            <canvas id="mesh-3d" width="250" height="240" class="preview3d-canvas"></canvas>
            <div class="meta-pills">
              <span class="pill" id="mesh-stats"></span>
            </div>
          </div>
        </div>
      </div>
    `;

    const p3d = new Preview3D(container.querySelector('#mesh-3d'), {
      objText: mesh.objText,
      textureUrl: getPreviewTexUrl(project, mesh.defaultTex),
      wireframe,
      spin: 26,
      baseColor: '#768c9e',
    });

    const updateStats = () => {
      const vCount = (mesh.objText.match(/^v /gm) || []).length;
      const fCount = (mesh.objText.match(/^f /gm) || []).length;
      container.querySelector('#mesh-stats').textContent = `${vCount} vertices • ${fCount} faces`;
    };
    updateStats();

    const rebuildPrim = (primType) => {
      mesh.primitiveType = primType;
      mesh.objText = generatePrimitiveObj(primType, { scaleX, scaleY, scaleZ, segments });
      container.querySelector('#mesh-obj-text').value = mesh.objText;
      p3d.update({ objText: mesh.objText });
      updateStats();
      onChange();
    };

    container.querySelectorAll('[data-prim]').forEach((b) => b.addEventListener('click', () => {
      container.querySelectorAll('[data-prim]').forEach((x) => x.classList.toggle('active', x === b));
      rebuildPrim(b.dataset.prim);
    }));
    ['#ms-sx', '#ms-sy', '#ms-sz', '#ms-seg'].forEach((sel) => {
      container.querySelector(sel).addEventListener('input', () => {
        scaleX = parseFloat(container.querySelector('#ms-sx').value) || 1;
        scaleY = parseFloat(container.querySelector('#ms-sy').value) || 1;
        scaleZ = parseFloat(container.querySelector('#ms-sz').value) || 1;
        segments = parseInt(container.querySelector('#ms-seg').value, 10) || 12;
        rebuildPrim(mesh.primitiveType || 'crystal');
      });
    });

    container.querySelector('#mesh-name-in').addEventListener('change', (e) => {
      const clean = sanitizeId(e.target.value, 'mesh');
      mesh.name = clean; mesh.id = clean;
      onChange(); render();
    });

    container.querySelector('#mesh-obj-text').addEventListener('input', (e) => {
      mesh.objText = e.target.value;
      p3d.update({ objText: mesh.objText });
      updateStats();
      onChange();
    });

    container.querySelector('#mesh-wire').addEventListener('change', (e) => {
      wireframe = e.target.checked;
      p3d.update({ wireframe });
    });

    container.querySelector('#mesh-upload').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        mesh.objText = String(reader.result || '');
        mesh.primitiveType = 'imported';
        if (!mesh.name || mesh.name.startsWith('mesh_')) {
          const clean = sanitizeId(f.name.replace(/\.obj$/i, ''), 'mesh');
          mesh.name = clean; mesh.id = clean;
        }
        onChange();
        render();
      };
      reader.readAsText(f);
    });

    bindFieldInputs(container, mesh, () => {
      p3d.update({ textureUrl: getPreviewTexUrl(project, mesh.defaultTex) });
      onChange();
    });
    bindPickers(container, mesh, openPicker, () => {
      p3d.update({ textureUrl: getPreviewTexUrl(project, mesh.defaultTex) });
      onChange();
    });
    container.querySelector('#el-del').addEventListener('click', () => onDelete());
  };
  render();
}

// ============================================================================
// 8. GLOBALS, SOUNDS, & MOD SETTINGS EDITORS
// ============================================================================
export function renderGlobalsEditor(container, { project, onChange }) {
  const modId = sanitizeId(project.meta.modId, 'my_fbw_mod');
  const render = () => {
    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>Global Variables <span class="tag tag-meta">globals.txt</span></h2>
          <p class="muted">Persistent save-game variables initialized when a new game starts. Accessed as <code>game.globals.${esc(modId)}.&lt;name&gt;</code>.</p>
        </div>
        <button type="button" class="btn btn-primary" id="add-glob-btn">+ Add Global Var</button>
      </div>
      <div class="card">
        ${project.globals.length === 0 ? `<div class="proc-empty">No global variables yet.</div>` : ''}
        <div style="display:flex;flex-direction:column;gap:8px">
          ${project.globals.map((g, i) => `
            <div class="var-row" data-gi="${i}">
              <select class="gv-type" style="width:92px">
                <option value="i" ${g.type === 'i' ? 'selected' : ''}>int (i)</option>
                <option value="f" ${g.type === 'f' ? 'selected' : ''}>float (f)</option>
                <option value="b" ${g.type === 'b' ? 'selected' : ''}>bool (b)</option>
                <option value="s" ${g.type === 's' ? 'selected' : ''}>string (s)</option>
              </select>
              <input type="text" class="gv-name" value="${esc(g.name)}" placeholder="var_name" />
              <input type="text" class="gv-def" value="${esc(g.defaultValue)}" placeholder="default" style="max-width:140px" />
              <input type="text" class="gv-com" value="${esc(g.comment || '')}" placeholder="comment" />
              <button type="button" class="btn-icon gv-del">✕</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    container.querySelector('#add-glob-btn').addEventListener('click', () => {
      project.globals.push({ type: 'i', name: `counter_${project.globals.length + 1}`, defaultValue: '0', comment: '' });
      onChange(); render();
    });
    container.querySelectorAll('.var-row').forEach((r) => {
      const i = Number(r.dataset.gi);
      r.querySelector('.gv-type').addEventListener('change', (e) => { project.globals[i].type = e.target.value; onChange(); });
      r.querySelector('.gv-name').addEventListener('input', (e) => { project.globals[i].name = sanitizeId(e.target.value, 'var'); onChange(); });
      r.querySelector('.gv-def').addEventListener('input', (e) => { project.globals[i].defaultValue = e.target.value; onChange(); });
      r.querySelector('.gv-com').addEventListener('input', (e) => { project.globals[i].comment = e.target.value; onChange(); });
      r.querySelector('.gv-del').addEventListener('click', () => { project.globals.splice(i, 1); onChange(); render(); });
    });
  };
  render();
}

export function renderSoundsEditor(container, { project, onChange }) {
  const render = () => {
    container.innerHTML = `
      <div class="editor-header">
        <div>
          <h2>Custom Sounds <span class="tag tag-sound">Sounds/*.ogg</span></h2>
          <p class="muted">Upload Ogg Vorbis (<code>.ogg</code>) audio files to bundle in your mod package's <code>Sounds/sound_names.txt</code>.</p>
        </div>
        <label class="btn btn-primary">${ICONS.upload} Upload .OGG<input type="file" id="snd-upload" accept=".ogg,audio/ogg" hidden /></label>
      </div>
      <div class="card">
        ${project.sounds.length === 0 ? `<div class="proc-empty">No custom sounds uploaded yet. (All 182 vanilla FBW sounds are already available in every sound picker!)</div>` : ''}
        <div style="display:flex;flex-direction:column;gap:10px">
          ${project.sounds.map((s, i) => `
            <div class="sound-row" data-si="${i}">
              <input type="text" class="sn-name" value="${esc(s.name)}" style="max-width:200px" />
              <audio controls src="${s.dataUrl}" style="height:34px;flex:1"></audio>
              <span class="muted" style="font-size:12px">${esc(s.filename || '')}</span>
              <button type="button" class="btn btn-xs btn-danger sn-del">Delete</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    container.querySelector('#snd-upload').addEventListener('change', (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const clean = sanitizeId(f.name.replace(/\.[^.]+$/, ''), 'sound');
        project.sounds.push({ id: clean, name: clean, filename: f.name, dataUrl: reader.result });
        onChange();
        render();
      };
      reader.readAsDataURL(f);
    });

    container.querySelectorAll('.sound-row').forEach((r) => {
      const i = Number(r.dataset.si);
      r.querySelector('.sn-name').addEventListener('change', (e) => {
        const clean = sanitizeId(e.target.value, 'sound');
        project.sounds[i].name = clean;
        project.sounds[i].id = clean;
        onChange();
      });
      r.querySelector('.sn-del').addEventListener('click', () => { project.sounds.splice(i, 1); onChange(); render(); });
    });
  };
  render();
}

export function renderModSettingsEditor(container, { project, onChange }) {
  const m = project.meta;
  container.innerHTML = `
    <div class="editor-header">
      <div>
        <h2>Mod Settings <span class="tag tag-meta">${esc(m.modId)}</span></h2>
        <p class="muted">Configures <code>About/</code>, <code>dependencies.txt</code>, and <code>Steam/</code> metadata.</p>
      </div>
    </div>
    <div class="card">
      <h3>Package Metadata</h3>
      <div class="form-grid-2">
        <div class="field"><label>Mod Folder ID (lowercase, no spaces)</label><input type="text" id="meta-modid" value="${esc(m.modId)}" /></div>
        <div class="field"><label>Display Name</label><input type="text" data-bind="name" value="${esc(m.name)}" /></div>
        <div class="field"><label>Author</label><input type="text" data-bind="author" value="${esc(m.author)}" /></div>
        <div class="field"><label>Version</label><input type="text" data-bind="modVersion" value="${esc(m.modVersion)}" /></div>
      </div>
      <div class="field" style="margin-top:10px">
        <label>Target Parent Package (<code>mod_for.txt</code> &amp; <code>dependencies.txt</code>)</label>
        <select data-bind="targetPackage">
          <option value="xar" ${m.targetPackage === 'xar' ? 'selected' : ''}>xar (Standard Fractal Block World / Xar — Recommended)</option>
          <option value="base" ${m.targetPackage === 'base' ? 'selected' : ''}>base (Minimal Engine Base)</option>
        </select>
      </div>
      <div class="field" style="margin-top:10px">
        <label>Description</label>
        <textarea rows="3" data-bind="description">${esc(m.description)}</textarea>
      </div>
    </div>
  `;

  container.querySelector('#meta-modid').addEventListener('change', (e) => {
    m.modId = sanitizeId(e.target.value, 'my_fbw_mod');
    e.target.value = m.modId;
    onChange();
  });
  bindFieldInputs(container, m, () => onChange());
}
