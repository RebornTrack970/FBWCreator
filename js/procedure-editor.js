// MCreator-style Visual Procedure / Action Stack Builder
import { createActionStep } from './state.js';
import { ICONS } from './icons.js';

export const ACTION_CATALOG = [
  { type: 'msg', label: 'Chat Message', group: 'UI', color: '#4c8eda' },
  { type: 'hud', label: 'HUD Notification', group: 'UI', color: '#4c8eda' },
  { type: 'textbox', label: 'Text Box Popup', group: 'UI', color: '#4c8eda' },
  { type: 'open_window', label: 'Open Window', group: 'UI', color: '#a06cd5' },
  { type: 'sound', label: 'Play Sound', group: 'Audio', color: '#a06cd5' },
  { type: 'gold', label: 'Add / Take Gold', group: 'Player', color: '#529940' },
  { type: 'health', label: 'Add / Take Health', group: 'Player', color: '#529940' },
  { type: 'armor', label: 'Add / Take Armor', group: 'Player', color: '#529940' },
  { type: 'xp', label: 'Add XP', group: 'Player', color: '#529940' },
  { type: 'ammo', label: 'Add Weapon Ammo', group: 'Player', color: '#529940' },
  { type: 'set_block', label: 'Change Block', group: 'World', color: '#c48a2c' },
  { type: 'add_bent', label: 'Place Bent', group: 'World', color: '#c48a2c' },
  { type: 'spawn_ment', label: 'Spawn Ment', group: 'World', color: '#c48a2c' },
  { type: 'if_gold', label: 'Check / Spend Gold', group: 'Logic', color: '#7d8a99' },
  { type: 'if_chance', label: 'Random Chance', group: 'Logic', color: '#7d8a99' },
  { type: 'set_global', label: 'Set Global Var', group: 'Logic', color: '#7d8a99' },
  { type: 'command', label: 'Console Command', group: 'Lua', color: '#7d8a99' },
  { type: 'kill_player', label: 'Kill Player', group: 'Player', color: '#c94a4a' },
  { type: 'lua', label: 'Raw Lua', group: 'Lua', color: '#7d8a99' },
];

const ACTION_MAP = Object.fromEntries(ACTION_CATALOG.map((a) => [a.type, a]));

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render an interactive MCreator-style Procedure / Action stack into `container`.
 */
export function renderProcedureEditor(container, { title, subtitle, steps, project, onChange, openPicker }) {
  const list = Array.isArray(steps) ? steps : [];

  const render = () => {
    container.innerHTML = `
      <div class="proc-box">
        <div class="proc-head">
          <div>
            <div class="proc-title">${esc(title)}</div>
            ${subtitle ? `<div class="proc-sub">${esc(subtitle)}</div>` : ''}
          </div>
          <div class="proc-add-row">
            <select class="proc-add-select">
              <option value="">Add action...</option>
              ${ACTION_CATALOG.map((a) => `<option value="${a.type}">[${a.group}] ${esc(a.label)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-sm btn-primary proc-add-btn">Add</button>
          </div>
        </div>
        <div class="proc-list">
          ${list.length === 0 ? `<div class="proc-empty">No actions configured.</div>` : ''}
          ${list.map((step, idx) => renderStepCard(step, idx, project)).join('')}
        </div>
      </div>
    `;

    const sel = container.querySelector('.proc-add-select');
    const addBtn = container.querySelector('.proc-add-btn');
    const doAdd = () => {
      if (!sel.value) return;
      list.push(createActionStep(sel.value));
      onChange([...list]);
      render();
    };
    addBtn.addEventListener('click', doAdd);
    sel.addEventListener('change', () => { if (sel.value) doAdd(); });

    container.querySelectorAll('.proc-step').forEach((card) => {
      const idx = Number(card.dataset.idx);
      const step = list[idx];

      card.querySelector('.step-up')?.addEventListener('click', () => {
        if (idx <= 0) return;
        [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
        onChange([...list]);
        render();
      });
      card.querySelector('.step-down')?.addEventListener('click', () => {
        if (idx >= list.length - 1) return;
        [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
        onChange([...list]);
        render();
      });
      card.querySelector('.step-del')?.addEventListener('click', () => {
        list.splice(idx, 1);
        onChange([...list]);
        render();
      });

      card.querySelectorAll('[data-field]').forEach((el) => {
        const field = el.dataset.field;
        const ev = el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input';
        el.addEventListener(ev, () => {
          if (el.type === 'checkbox') step[field] = el.checked;
          else if (el.type === 'number') step[field] = parseFloat(el.value) || 0;
          else step[field] = el.value;
          onChange([...list]);
        });
      });

      card.querySelectorAll('[data-pick]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const kind = btn.dataset.pick;
          const field = btn.dataset.target;
          openPicker(kind, step[field] || '', (picked) => {
            step[field] = picked;
            onChange([...list]);
            render();
          });
        });
      });
    });
  };

  render();
}

function renderStepCard(step, idx, project) {
  const meta = ACTION_MAP[step.type] || { label: step.type, color: '#7d8a99' };
  let fieldsHtml = '';

  switch (step.type) {
    case 'msg':
      fieldsHtml = `<input type="text" data-field="text" value="${esc(step.text)}" placeholder="Message shown in bottom-left log" />`;
      break;
    case 'hud':
      fieldsHtml = `
        <input type="text" data-field="text" value="${esc(step.text)}" placeholder="HUD popup text" style="flex:2" />
        <label class="inline-lbl">Sec <input type="number" step="0.5" min="0.5" max="30" data-field="duration" value="${esc(step.duration ?? 3)}" style="width:68px" /></label>
      `;
      break;
    case 'textbox':
      fieldsHtml = `<textarea rows="2" data-field="text" placeholder="Supports ^xRRGGBB color and ^! reset">${esc(step.text)}</textarea>`;
      break;
    case 'sound':
      fieldsHtml = `
        <input type="text" data-field="sound" value="${esc(step.sound)}" placeholder="sound name (e.g. gold)" />
        <button type="button" class="btn btn-xs" data-pick="sound" data-target="sound">Browse Sounds</button>
      `;
      break;
    case 'gold':
    case 'health':
    case 'armor':
    case 'xp':
      fieldsHtml = `
        <label class="inline-lbl">Amount (negative subtracts): <input type="number" step="1" data-field="amount" value="${esc(step.amount ?? 0)}" style="width:120px" /></label>
      `;
      break;
    case 'ammo':
      fieldsHtml = `
        <label class="inline-lbl">Weapon Slot (0-9): <input type="number" min="0" max="9" data-field="gun" value="${esc(step.gun ?? 1)}" style="width:64px" /></label>
        <label class="inline-lbl">Ammo: <input type="number" step="1" data-field="amount" value="${esc(step.amount ?? 20)}" style="width:90px" /></label>
      `;
      break;
    case 'open_window':
      fieldsHtml = `
        <select data-field="windowId">
          <option value="">-- Select Custom Window --</option>
          ${(project.windows || []).map((w) => `<option value="${esc(w.id)}" ${step.windowId === w.id ? 'selected' : ''}>win_${esc(w.id)} (${esc(w.name)})</option>`).join('')}
        </select>
      `;
      break;
    case 'command':
      fieldsHtml = `<input type="text" data-field="command" value="${esc(step.command)}" placeholder="Console command(s), separate with ; (e.g. god; give ...)" />`;
      break;
    case 'set_block':
      fieldsHtml = `
        <input type="text" data-field="blockType" value="${esc(step.blockType)}" placeholder="block_e or block_..." />
        <button type="button" class="btn btn-xs" data-pick="block" data-target="blockType">Pick Block</button>
        <label class="inline-lbl">dX <input type="number" data-field="dx" value="${esc(step.dx ?? 0)}" style="width:52px" /></label>
        <label class="inline-lbl">dY <input type="number" data-field="dy" value="${esc(step.dy ?? 0)}" style="width:52px" /></label>
        <label class="inline-lbl">dZ <input type="number" data-field="dz" value="${esc(step.dz ?? 0)}" style="width:52px" /></label>
      `;
      break;
    case 'add_bent':
      fieldsHtml = `
        <input type="text" data-field="bentType" value="${esc(step.bentType)}" placeholder="bent_..." />
        <button type="button" class="btn btn-xs" data-pick="bent" data-target="bentType">Pick Bent</button>
        <label class="inline-lbl">dX <input type="number" data-field="dx" value="${esc(step.dx ?? 0)}" style="width:52px" /></label>
        <label class="inline-lbl">dY <input type="number" data-field="dy" value="${esc(step.dy ?? 0)}" style="width:52px" /></label>
        <label class="inline-lbl">dZ <input type="number" data-field="dz" value="${esc(step.dz ?? 1)}" style="width:52px" /></label>
      `;
      break;
    case 'spawn_ment':
      fieldsHtml = `
        <input type="text" data-field="mentType" value="${esc(step.mentType)}" placeholder="ment_..." />
        <button type="button" class="btn btn-xs" data-pick="ment" data-target="mentType">Pick Ment</button>
        <label class="inline-lbl">Dist <input type="number" step="0.5" min="1" max="50" data-field="dist" value="${esc(step.dist ?? 4)}" style="width:64px" /></label>
      `;
      break;
    case 'set_global':
      fieldsHtml = `
        <select data-field="varType" style="width:76px">
          <option value="i" ${step.varType === 'i' ? 'selected' : ''}>int</option>
          <option value="f" ${step.varType === 'f' ? 'selected' : ''}>float</option>
          <option value="b" ${step.varType === 'b' ? 'selected' : ''}>bool</option>
          <option value="s" ${step.varType === 's' ? 'selected' : ''}>string</option>
        </select>
        <input type="text" data-field="varName" value="${esc(step.varName)}" placeholder="var_name" style="width:130px" />
        <select data-field="mode" style="width:82px">
          <option value="set" ${step.mode === 'set' ? 'selected' : ''}>Set =</option>
          <option value="add" ${step.mode === 'add' ? 'selected' : ''}>Add +=</option>
        </select>
        <input type="text" data-field="value" value="${esc(step.value)}" placeholder="value" style="width:100px" />
      `;
      break;
    case 'if_gold':
      fieldsHtml = `
        <label class="inline-lbl">Min Gold <input type="number" min="0" data-field="minGold" value="${esc(step.minGold ?? 50)}" style="width:86px" /></label>
        <label class="inline-lbl"><input type="checkbox" data-field="deduct" ${step.deduct ? 'checked' : ''} /> Spend gold</label>
        <input type="text" data-field="failMsg" value="${esc(step.failMsg)}" placeholder="Failure HUD message" />
      `;
      break;
    case 'if_chance':
      fieldsHtml = `
        <label class="inline-lbl">Continue only with <input type="number" min="1" max="100" data-field="percent" value="${esc(step.percent ?? 50)}" style="width:70px" />% chance</label>
      `;
      break;
    case 'kill_player':
      fieldsHtml = `<span class="muted">Calls <code>ga_kill_player()</code> immediately.</span>`;
      break;
    case 'lua':
      fieldsHtml = `<textarea rows="3" class="code-input" data-field="code" placeholder="-- Raw Lua snippet">${esc(step.code)}</textarea>`;
      break;
  }

  return `
    <div class="proc-step" data-idx="${idx}" style="border-left: 3px solid ${meta.color}">
      <div class="proc-step-head">
        <span class="proc-badge" style="background:${meta.color}22;color:${meta.color}">${esc(meta.label)}</span>
        <div class="proc-step-btns">
          <button type="button" class="btn-icon step-up" title="Move Up">${ICONS.up}</button>
          <button type="button" class="btn-icon step-down" title="Move Down">${ICONS.down}</button>
          <button type="button" class="btn-icon step-del" title="Remove">${ICONS.close}</button>
        </div>
      </div>
      <div class="proc-step-body">${fieldsHtml}</div>
    </div>
  `;
}
