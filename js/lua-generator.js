// Fractal Block World Complete Mod Package & Lua Code Generator
// Produces authentic Input/Packages/<mod_id>/ files including cached_lua_scripts.dat!

import { sanitizeId } from './state.js';
import { dataUrlToBytes } from './zip.js';
import { UNIT_CUBE_OBJ, UNIT_SIDES_OBJ, UNIT_TOP_OBJ, UNIT_BOTTOM_OBJ } from './mesh-gen.js';
import { VANILLA_CATALOG } from './vanilla-catalog.js';

function luaStr(s) {
  let out = '"';
  const str = String(s ?? '');
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const code = str.charCodeAt(i);
    if (ch === '\\') out += '\\\\';
    else if (ch === '"') out += '\\"';
    else if (ch === '\n') out += '\\n';
    else if (ch === '\r') continue;
    else if (code < 32 || code > 126) out += '\\' + String(code).padStart(3, '0');
    else out += ch;
  }
  return out + '"';
}

function hexToRgbVec(hex) {
  const clean = String(hex || '#ffffff').replace('#', '').padEnd(6, 'f').slice(0, 6);
  const pr = parseInt(clean.slice(0, 2), 16);
  const pg = parseInt(clean.slice(2, 4), 16);
  const pb = parseInt(clean.slice(4, 6), 16);
  const r = (Number.isNaN(pr) ? 255 : pr) / 255;
  const g = (Number.isNaN(pg) ? 255 : pg) / 255;
  const b = (Number.isNaN(pb) ? 255 : pb) / 255;
  return `std.vec(${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)})`;
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? Number(n.toFixed(5)).toString() : String(fallback);
}

function int(v, fallback = 0) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? String(n) : String(fallback);
}

function indent(code, spaces = 4) {
  const pad = ' '.repeat(spaces);
  return code
    .split('\n')
    .map((line) => (line.trim() ? pad + line : ''))
    .join('\n');
}

function buildCachedDat(modId, subDir, luaFiles) {
  const lines = [`-- Number of Lua scripts = ${luaFiles.length}`];
  for (const f of luaFiles) {
    const src = f.content.replace(/\r\n/g, '\n').replace(/\n?$/, '\n');
    lines.push(`BEGIN_FILE: "../../Input/Packages/${modId}/${subDir}/${f.name}"`);
    lines.push(src.slice(0, -1));
    lines.push('END_FILE');
  }
  return lines.join('\n') + '\n';
}

/**
 * Compile visual Procedure/Action steps into safe, idiomatic FBW Lua.
 * ctxKind: 'block' | 'bent' | 'ment' | 'window' | 'envrect' | 'command'
 */
export function compileActions(steps, rtName, modId, ctxKind = 'block') {
  if (!steps || steps.length === 0) return '';
  const out = [];
  const hasPos = ctxKind === 'block' || ctxKind === 'bent';

  for (const s of steps) {
    if (!s || !s.type) continue;
    switch (s.type) {
      case 'msg':
        out.push(`if type(game_msg) == "table" then game_msg.add(${rtName}.safe_txt(${luaStr(s.text)})) else ga_hud_msg(${rtName}.safe_txt(${luaStr(s.text)}), 3.0) end`);
        break;
      case 'hud':
        out.push(`ga_hud_msg(${rtName}.safe_txt(${luaStr(s.text)}), ${num(s.duration ?? 3.0, 3.0)})`);
        break;
      case 'textbox':
        out.push(`${rtName}.show_text(${luaStr(s.text)})`);
        break;
      case 'sound':
        if (s.sound) out.push(`${rtName}.play_sound(${luaStr(s.sound)})`);
        break;
      case 'gold':
        out.push(`${rtName}.add_gold(${int(s.amount, 0)})`);
        break;
      case 'health':
        out.push(`${rtName}.add_health(${int(s.amount, 0)})`);
        break;
      case 'armor':
        out.push(`${rtName}.add_armor(${int(s.amount, 0)})`);
        break;
      case 'xp':
        out.push(`${rtName}.add_xp(${int(s.amount, 0)})`);
        break;
      case 'ammo': {
        const gun = Math.max(0, Math.min(9, parseInt(s.gun, 10) || 1));
        out.push(`if ga_exists("xar.player.gun${gun}.ammo") then ga_set_i("xar.player.gun${gun}.ammo", math.max(0, ga_get_i("xar.player.gun${gun}.ammo") + ${int(s.amount, 10)})) end`);
        break;
      }
      case 'open_window':
        if (s.windowId) {
          const wName = s.windowId.startsWith('win_') ? s.windowId : `win_${sanitizeId(s.windowId)}`;
          out.push(`ga_window_push(${luaStr(wName)})`);
        }
        break;
      case 'command':
        if (s.command) out.push(`${rtName}.run_cmd(${luaStr(s.command)})`);
        break;
      case 'set_block':
        if (s.blockType) {
          const dx = int(s.dx, 0), dy = int(s.dy, 0), dz = int(s.dz, 0);
          if (hasPos) {
            out.push(`ga_block_change_perm(level, std.vec_add(bp, std.bp(${dx}, ${dy}, ${dz})), ${luaStr(s.blockType)})`);
          } else {
            out.push(`do local _lv = ga_get_viewer_level(); local _p = ga_get_viewer_offset(); ga_block_change_perm(_lv, std.bp(math.floor(_p.x) + ${dx}, math.floor(_p.y) + ${dy}, math.floor(_p.z) + ${dz}), ${luaStr(s.blockType)}) end`);
          }
        }
        break;
      case 'add_bent':
        if (s.bentType) {
          const dx = int(s.dx, 0), dy = int(s.dy, 0), dz = int(s.dz, 0);
          if (hasPos) {
            out.push(`ga_bent_add(level, std.vec_add(bp, std.bp(${dx}, ${dy}, ${dz})), ${luaStr(s.bentType)}, 60.0 * 60.0 * 24.0 * 365.0)`);
          } else {
            out.push(`do local _lv = ga_get_viewer_level(); local _p = ga_get_viewer_offset(); ga_bent_add(_lv, std.bp(math.floor(_p.x) + ${dx}, math.floor(_p.y) + ${dy}, math.floor(_p.z) + ${dz}), ${luaStr(s.bentType)}, 60.0 * 60.0 * 24.0 * 365.0) end`);
          }
        }
        break;
      case 'spawn_ment':
        if (s.mentType) {
          out.push(`${rtName}.spawn_ment_in_front(${luaStr(s.mentType)}, ${num(s.dist ?? 4.0, 4.0)})`);
        }
        break;
      case 'set_global': {
        const gKey = `game.globals.${modId}.${sanitizeId(s.varName, 'var')}`;
        const t = s.varType || 'i';
        if (t === 'i') {
          if (s.mode === 'add') {
            out.push(`if not ga_exists(${luaStr(gKey)}) then ga_init_i(${luaStr(gKey)}, 0) end; ga_set_i(${luaStr(gKey)}, ga_get_i(${luaStr(gKey)}) + ${int(s.value, 1)})`);
          } else {
            out.push(`if not ga_exists(${luaStr(gKey)}) then ga_init_i(${luaStr(gKey)}, 0) end; ga_set_i(${luaStr(gKey)}, ${int(s.value, 0)})`);
          }
        } else if (t === 'f') {
          if (s.mode === 'add') {
            out.push(`if not ga_exists(${luaStr(gKey)}) then ga_init_f(${luaStr(gKey)}, 0.0) end; ga_set_f(${luaStr(gKey)}, ga_get_f(${luaStr(gKey)}) + ${num(s.value, 1.0)})`);
          } else {
            out.push(`if not ga_exists(${luaStr(gKey)}) then ga_init_f(${luaStr(gKey)}, 0.0) end; ga_set_f(${luaStr(gKey)}, ${num(s.value, 0.0)})`);
          }
        } else if (t === 'b') {
          const bv = String(s.value).toLowerCase() === 'true' || s.value === '1';
          out.push(`if not ga_exists(${luaStr(gKey)}) then ga_init_b(${luaStr(gKey)}, false) end; ga_set_b(${luaStr(gKey)}, ${bv ? 'true' : 'false'})`);
        } else {
          out.push(`if not ga_exists(${luaStr(gKey)}) then ga_init_s(${luaStr(gKey)}, "") end; ga_set_s(${luaStr(gKey)}, ${luaStr(s.value)})`);
        }
        break;
      }
      case 'if_gold': {
        const cost = Math.max(0, parseInt(s.minGold, 10) || 0);
        out.push(`if ${rtName}.get_gold() < ${cost} then`);
        if (s.failMsg) out.push(`    ga_hud_msg(${rtName}.safe_txt(${luaStr(s.failMsg)}), 2.5)`);
        out.push(`    ${rtName}.play_sound("error")`);
        out.push(`    return`);
        out.push(`end`);
        if (s.deduct && cost > 0) {
          out.push(`${rtName}.add_gold(-${cost})`);
        }
        break;
      }
      case 'if_chance': {
        const pct = Math.max(0, Math.min(100, Number(s.percent) || 50)) / 100;
        out.push(`if ga_randf() > ${pct.toFixed(4)} then return end`);
        break;
      }
      case 'kill_player':
        out.push(`ga_kill_player()`);
        break;
      case 'lua':
        if (s.code && s.code.trim()) {
          out.push(`-- Custom Lua`);
          out.push(s.code.trim());
        }
        break;
    }
  }
  return out.join('\n');
}

function generateBlockLua(b, rtName, modId, cubePrefix) {
  const lines = [
    `-- FBW Creator Block: ${b.name} (block_${b.id})`,
    '',
  ];

  const isCustomRender = b.category === 'custom_render';
  const isGlass = b.category === 'glass';
  const isOneWay = b.category === 'one_way';
  const isWalkthrough = b.category === 'walkthrough';
  const isLadder = b.category === 'ladder';

  if (isWalkthrough || isLadder) {
    lines.push('function p.__get_is_solid() return false end');
  } else if (isGlass) {
    lines.push('function p.__get_is_solid() return true end');
    lines.push('function p.__get_is_solid_physically() return true end');
    lines.push('function p.__get_is_solid_move_body() return true end');
    lines.push('function p.__get_is_solid_visibly() return false end');
    lines.push('function p.__get_is_solid_visibly_glass() return true end');
  } else if (isOneWay) {
    lines.push('function p.__get_is_solid() return true end');
    lines.push('function p.__get_is_solid_physically() return false end');
    lines.push('function p.__get_is_solid_move_body() return false end');
    lines.push('function p.__get_is_solid_visibly() return false end');
    lines.push('function p.__get_is_solid_visibly_glass() return true end');
  } else if (isCustomRender) {
    lines.push('function p.__get_is_solid() return true end');
    lines.push('function p.__get_is_solid_physically() return true end');
    lines.push('function p.__get_is_solid_move_body() return true end');
    lines.push('function p.__get_is_solid_visibly() return false end');
    lines.push('function p.__get_is_solid_visibly_glass() return false end');
  } else {
    lines.push('function p.__get_is_solid() return true end');
  }

  // Textures
  if (isCustomRender || isLadder) {
    lines.push('function p.__get_tex() return "" end');
    if (isLadder) {
      lines.push(`function p.__get_inv_tex_${b.ladderDir || 'x_pos'}() return ${luaStr(b.tex || 'block_side_ladder')} end`);
    }
  } else {
    lines.push(`function p.__get_tex() return ${luaStr(b.tex || 'block_default')} end`);
    if (b.texXPos) lines.push(`function p.__get_tex_x_pos() return ${luaStr(b.texXPos)} end`);
    if (b.texXNeg) lines.push(`function p.__get_tex_x_neg() return ${luaStr(b.texXNeg)} end`);
    if (b.texYPos) lines.push(`function p.__get_tex_y_pos() return ${luaStr(b.texYPos)} end`);
    if (b.texYNeg) lines.push(`function p.__get_tex_y_neg() return ${luaStr(b.texYNeg)} end`);
    if (b.texZPos) lines.push(`function p.__get_tex_z_pos() return ${luaStr(b.texZPos)} end`);
    if (b.texZNeg) lines.push(`function p.__get_tex_z_neg() return ${luaStr(b.texZNeg)} end`);
  }

  // __type_init
  const typeInitLines = [];
  if (isOneWay) {
    typeInitLines.push(`ia_block_set_builtin_var_s(id, "__special_collision_type", ${luaStr('ONE_WAY_' + (b.oneWayDir || 'X_POS'))})`);
  }
  if (isCustomRender) {
    typeInitLines.push(`ia_block_set_builtin_var_i(id, "__render_max_vcp_length", ${int(b.renderMaxVcp ?? 3, 3)})`);
  }
  if (b.vars && b.vars.length > 0) {
    for (const v of b.vars) {
      const vn = sanitizeId(v.name, 'var');
      if (v.type === 'i') typeInitLines.push(`ia_block_new_var_i(id, ${luaStr(vn)}, ${int(v.defaultVal, 0)})`);
      else if (v.type === 'f') typeInitLines.push(`ia_block_new_var_f(id, ${luaStr(vn)}, ${num(v.defaultVal, 0)})`);
      else if (v.type === 'b') typeInitLines.push(`ia_block_new_var_b(id, ${luaStr(vn)}, ${v.defaultVal === 'true' ? 'true' : 'false'})`);
      else typeInitLines.push(`ia_block_new_var_s(id, ${luaStr(vn)}, ${luaStr(v.defaultVal || '')})`);
    }
  }
  if (typeInitLines.length > 0) {
    lines.push('');
    lines.push('function p.__type_init(id)');
    lines.push(indent(typeInitLines.join('\n')));
    lines.push('end');
  }

  // Fractal interior __main()
  lines.push('');
  lines.push('function p.__main()');
  const defSub = b.defaultSubBlock || 'block_e';
  const wallSub = b.wallSubBlock || 'block_s';
  if (b.interiorMode === 'custom_lua' && b.interiorLua?.trim()) {
    lines.push(indent(b.interiorLua.trim()));
  } else if (b.interiorMode === 'empty_room') {
    lines.push(`    set_default_block(${luaStr(wallSub)})`);
    lines.push(`    create_rect(${luaStr(defSub)}, 1,1,1, 14,14,14)`);
  } else if (b.interiorMode === 'edges') {
    lines.push(`    set_default_block(${luaStr(defSub)})`);
    lines.push(`    std.create_edges(${luaStr(wallSub)})`);
  } else if (b.interiorMode === 'pedestal') {
    lines.push(`    set_default_block(${luaStr(wallSub)})`);
    lines.push(`    create_rect(${luaStr(defSub)}, 1,1,1, 14,14,14)`);
    lines.push(`    create_rect(${luaStr(wallSub)}, 7,7,1, 8,8,5)`);
    if (b.interiorCenterBlock) {
      lines.push(`    set_pos(7, 7, 6, ${luaStr(b.interiorCenterBlock)})`);
    }
    if (b.interiorBent) {
      lines.push(`    add_bent(7, 7, 7, ${luaStr(b.interiorBent)})`);
    }
    if (b.interiorText) {
      lines.push(`    add_bent_s(7, 3, 2, "bent_base_txt", ${luaStr(b.interiorText)})`);
    }
  } else if (b.interiorMode === 'cross_hall') {
    lines.push(`    set_default_block(${luaStr(wallSub)})`);
    lines.push(`    create_rect(${luaStr(defSub)}, 0,5,5, 15,10,10)`);
    lines.push(`    create_rect(${luaStr(defSub)}, 5,0,5, 10,15,10)`);
    lines.push(`    create_rect(${luaStr(defSub)}, 5,5,0, 10,10,15)`);
  } else if (b.interiorMode === 'pillars') {
    lines.push(`    set_default_block(${luaStr(wallSub)})`);
    lines.push(`    create_rect(${luaStr(defSub)}, 1,1,1, 14,14,14)`);
    lines.push(`    for _, px in ipairs({3, 12}) do`);
    lines.push(`        for _, py in ipairs({3, 12}) do`);
    lines.push(`            create_rect(${luaStr(wallSub)}, px, py, 1, px, py, 14)`);
    lines.push(`        end`);
    lines.push(`    end`);
  } else {
    lines.push(`    set_default_block(${luaStr(defSub)})`);
  }
  lines.push('end');

  // Custom 3D render
  if (isCustomRender) {
    const meshName = b.mesh || `${cubePrefix}_cube`;
    const texName = b.tex || '';
    const tint = (b.tint || '#ffffff').toLowerCase();
    lines.push('');
    lines.push('function p.__on_render(level, bp)');
    lines.push('    if level ~= ga_get_viewer_level() then return end');
    lines.push(`    ${rtName}.draw_custom({`);
    lines.push(`        mesh = ${luaStr(meshName)},`);
    lines.push(`        is_cube = ${b.mesh ? 'false' : 'true'},`);
    lines.push(`        tex = ${luaStr(texName)},`);
    lines.push(`        tint = ${tint !== '#ffffff' ? hexToRgbVec(tint) : 'nil'},`);
    lines.push(`        size = ${num(b.size ?? 1.0, 1.0)},`);
    lines.push(`        alpha = ${num(b.alpha ?? 1.0, 1.0)},`);
    lines.push(`        glow = ${b.glow ? 'true' : 'false'},`);
    lines.push(`        pulse = ${b.pulse ? 'true' : 'false'},`);
    lines.push(`        spin = ${num(b.spin ?? 0.0, 0.0)},`);
    lines.push(`    })`);
    lines.push('end');
  }

  // Ladder climbing support
  if (isLadder) {
    const dir = b.ladderDir || 'x_pos';
    lines.push('');
    lines.push('function p.__on_close(level, bp)');
    lines.push('    local radius = ga_get_sys_f("game.player.move.ground.radius")');
    lines.push('    local eye = ga_get_sys_v("game.player.camera.offset")');
    lines.push('    if math.abs(eye.x - (bp.x + 0.5)) <= 0.75 + radius and math.abs(eye.y - (bp.y + 0.5)) <= 0.75 + radius and math.abs(eye.z - (bp.z + 0.5)) <= 1.2 then');
    lines.push(`        if ga_exists("xar.inf2.movement.mod") then ga_set_s("xar.inf2.movement.mod", ${luaStr('ladder_' + dir)}) end`);
    lines.push('    end');
    if (b.onClose && b.onClose.length > 0) {
      lines.push(indent(compileActions(b.onClose, rtName, modId, 'block')));
    }
    lines.push('end');
  } else if (b.onClose && b.onClose.length > 0) {
    lines.push('');
    lines.push('function p.__on_close(level, bp)');
    lines.push(indent(compileActions(b.onClose, rtName, modId, 'block')));
    lines.push('end');
  }

  // Use hooks
  const hasUse = Boolean(b.useLabel?.trim()) || (b.onUse && b.onUse.length > 0) || b.useBreak;
  if (hasUse) {
    const label = b.useLabel?.trim() || b.name;
    lines.push('');
    lines.push('function p.__get_can_use(level, bp) return true end');
    lines.push(`function p.__get_use_msg(level, bp) return ${rtName}.safe_txt(${luaStr(label)}) end`);
    lines.push('function p.__on_use(level, bp)');
    const body = compileActions(b.onUse, rtName, modId, 'block');
    if (body) lines.push(indent(body));
    if (b.useBreak) lines.push('    ga_block_change_perm(level, bp, "block_e")');
    lines.push('end');
  }

  if (b.onSecondaryUse && b.onSecondaryUse.length > 0) {
    lines.push('');
    lines.push('function p.__on_use_secondary(level, bp)');
    lines.push(indent(compileActions(b.onSecondaryUse, rtName, modId, 'block')));
    lines.push('end');
  }

  // Periodic block update
  if (b.updateEnabled && b.onUpdate && b.onUpdate.length > 0) {
    const skip = Math.max(1, parseInt(b.updateSkip, 10) || 1);
    lines.push('');
    lines.push('function p.__on_block_update(level, bp)');
    if (skip > 1) {
      lines.push(`    if ga_get_sys_i("game.time.which_discrete_update") % ${skip} ~= 0 then return end`);
    }
    lines.push(indent(compileActions(b.onUpdate, rtName, modId, 'block')));
    lines.push('end');
  }

  return lines.join('\n') + '\n';
}

function generateBentLua(e, rtName, modId, cubePrefix) {
  const lines = [
    `-- FBW Creator Basic Entity (BENT): ${e.name} (bent_${e.id})`,
    'local _last_touch = -9999',
    '',
  ];

  // After trigger helper
  const afterLines = [];
  if (e.afterAction === 'gone') {
    afterLines.push('ga_bent_remove_perm(level, bp)');
  } else if (e.afterAction === 'respawns') {
    afterLines.push(`ga_bent_remove_temp(level, bp, ${num(e.respawnSec ?? 60, 60)})`);
  }

  // Touch distance
  lines.push('function p.__get_touch_dist()');
  if (e.touchDistMode === 'custom') {
    lines.push(`    return ${num(e.touchDist ?? 1.2, 1.2)}`);
  } else {
    lines.push('    if ga_exists("xar.normal_bent_touch_dist") then return ga_get_f("xar.normal_bent_touch_dist") end');
    lines.push('    return 1.2');
  }
  lines.push('end');

  // Touch handler
  if (e.touchEnabled && e.onTouch && e.onTouch.length > 0) {
    lines.push('');
    lines.push('function p.__on_touch(level, bp)');
    lines.push('    local t = ga_get_game_time()');
    lines.push(`    if t - _last_touch < ${num(e.touchCooldown ?? 1.0, 1.0)} then return end`);
    lines.push('    _last_touch = t');
    lines.push(indent(compileActions(e.onTouch, rtName, modId, 'bent')));
    if (afterLines.length) lines.push(indent(afterLines.join('\n')));
    lines.push('end');
    if (e.telekinesis) {
      lines.push('');
      lines.push('function p.on_telekinesis(level, bp)');
      lines.push('    p.__on_touch(level, bp)');
      lines.push('end');
    }
  }

  // Use handler
  const useSteps = e.useCopiesTouch ? e.onTouch : e.onUse;
  const hasUse = Boolean(e.useLabel?.trim()) || (useSteps && useSteps.length > 0);
  if (hasUse) {
    const label = e.useLabel?.trim() || e.name;
    lines.push('');
    lines.push('function p.__get_can_use(level, bp) return true end');
    lines.push(`function p.__get_use_msg(level, bp) return ${rtName}.safe_txt(${luaStr(label)}) end`);
    lines.push('function p.__on_use(level, bp)');
    if (e.useCopiesTouch && e.touchEnabled && e.onTouch && e.onTouch.length > 0) {
      lines.push('    p.__on_touch(level, bp)');
    } else {
      const body = compileActions(useSteps, rtName, modId, 'bent');
      if (body) lines.push(indent(body));
      if (afterLines.length) lines.push(indent(afterLines.join('\n')));
    }
    lines.push('end');
  }

  // Render
  const meshName = e.mesh || `${cubePrefix}_cube`;
  const tint = (e.tint || '#ffffff').toLowerCase();
  lines.push('');
  lines.push('function p.__on_render(level, bp)');
  lines.push('    if level ~= ga_get_viewer_level() then return end');
  lines.push(`    ${rtName}.draw_custom({`);
  lines.push(`        mesh = ${luaStr(meshName)},`);
  lines.push(`        is_cube = ${e.mesh ? 'false' : 'true'},`);
  lines.push(`        tex = ${luaStr(e.tex || '')},`);
  lines.push(`        tint = ${tint !== '#ffffff' ? hexToRgbVec(tint) : 'nil'},`);
  lines.push(`        size = ${num(e.size ?? 0.5, 0.5)},`);
  lines.push(`        alpha = ${num(e.alpha ?? 1.0, 1.0)},`);
  lines.push(`        glow = ${e.glow ? 'true' : 'false'},`);
  lines.push(`        pulse = ${e.pulse ? 'true' : 'false'},`);
  lines.push(`        spin = ${num(e.spin ?? 45.0, 45.0)},`);
  lines.push(`    })`);
  lines.push('end');

  return lines.join('\n') + '\n';
}

function generateMentLua(m, rtName, modId, cubePrefix, isXar) {
  const lines = [
    `-- FBW Creator Moving Entity (MENT): ${m.name} (ment_${m.id}) [${m.archetype}]`,
    '',
  ];
  const meshName = m.mesh || `${cubePrefix}_cube`;
  const isProj = m.archetype === 'monster_proj' || m.archetype === 'player_proj';
  const isNpc = m.archetype === 'npc';
  const isMonster = m.archetype === 'monster';
  const BIG_HP = 2000000000;
  const hp = (m.invulnerable || isNpc) ? BIG_HP : Math.max(1, parseInt(m.health, 10) || 100);

  // __type_init
  lines.push('function p.__type_init(id)');
  if (isXar) {
    if (isMonster || isNpc) {
      lines.push('    game_ment_type_init.monster(id)');
    } else if (m.archetype === 'monster_proj') {
      lines.push('    game_ment_type_init.monster_proj(id)');
    } else if (m.archetype === 'player_proj') {
      lines.push('    game_ment_type_init.player_proj(id)');
    } else {
      lines.push('    game_ment_type_init.monster_drop(id)');
    }
  }

  lines.push(`    ia_ment_set_builtin_var_f(id, "__radius", ${num(m.radius ?? 1.0, 1.0)})`);
  lines.push(`    ia_ment_set_builtin_var_s(id, "__mesh", ${luaStr(meshName)})`);
  if (m.tex) {
    lines.push(`    ia_ment_set_builtin_var_s(id, "__tex_override", ${luaStr(m.tex)})`);
  }
  if (Number(m.alpha ?? 1.0) < 0.99) {
    lines.push('    ia_ment_set_builtin_var_b(id, "__has_custom_alpha", true)');
    lines.push(`    ia_ment_set_builtin_var_f(id, "__alpha", ${num(m.alpha, 1.0)})`);
  }
  if (m.glow) {
    lines.push('    ia_ment_set_builtin_var_b(id, "__force_no_lighting", true)');
  }
  if (m.disableSaving) {
    lines.push('    ia_ment_set_builtin_var_b(id, "__disable_saving", true)');
  }

  if (isProj) {
    lines.push(`    ia_ment_set_builtin_var_f(id, "__ttl", ${num(m.projTtl ?? 20.0, 20.0)})`);
    lines.push(`    ia_ment_set_builtin_var_b(id, "__homing", ${m.projHoming ? 'true' : 'false'})`);
    if (m.projHoming) {
      lines.push(`    ia_ment_set_builtin_var_f(id, "__homing_speed", ${num(m.projSpeed ?? 15.0, 15.0)})`);
    }
    lines.push(`    ia_ment_set_var_i(id, "damage", ${int(m.projDamage, 50)}, 3600.0)`);
    if (m.archetype === 'monster_proj') {
      lines.push(`    ia_ment_new_static_var_b(id, "counts_for_pacifist", ${m.countsForPacifist ? 'true' : 'false'})`);
    }
  } else {
    lines.push(`    ia_ment_set_builtin_var_f(id, "__ttl", ${num(m.ttl ?? -1.0, -1.0)})`);
    lines.push(`    ia_ment_set_builtin_var_f(id, "__respawn_length", ${num(m.respawnSec ?? 3600, 3600)})`);
    lines.push(`    ia_ment_set_builtin_var_b(id, "__solid_wrt_player", ${m.solid ? 'true' : 'false'})`);
    lines.push(`    ia_ment_set_builtin_var_b(id, "__homing", ${m.homing ? 'true' : 'false'})`);
    lines.push(`    ia_ment_set_builtin_var_f(id, "__homing_speed", ${num(m.speed ?? 4.0, 4.0)})`);
    lines.push(`    ia_ment_set_builtin_var_f(id, "__homing_min_dist", ${num(m.keepDist ?? 3.0, 3.0)})`);
    lines.push(`    ia_ment_set_builtin_var_b(id, "__turn_towards_player", ${m.turns ? 'true' : 'false'})`);
    lines.push(`    ia_ment_set_builtin_var_f(id, "__turn_speed", ${num(m.turnSpeed ?? 0.5, 0.5)})`);
    lines.push(`    ia_ment_set_builtin_var_b(id, "__point_block_correct", ${m.pointBlockCorrect ? 'true' : 'false'})`);
    lines.push(`    ia_ment_set_builtin_var_b(id, "__ment_correct", ${m.mentCorrect ? 'true' : 'false'})`);
    lines.push(`    ia_ment_set_builtin_var_i(id, "__extra_max_levels", ${int(m.extraMaxLevels ?? 3, 3)})`);
    if (isNpc) {
      lines.push('    ia_ment_set_builtin_var_i(id, "__team_id_source", 0)');
      lines.push('    ia_ment_set_builtin_var_i(id, "__team_id_target", 0)');
    }
    if (isMonster || isNpc) {
      lines.push(`    ia_ment_set_var_i(id, "health", ${hp}, 60.0)`);
      lines.push(`    ia_ment_new_static_var_s(id, "identity_str", ${luaStr(m.name)})`);
      const dpsTouch = (Number(m.touchDamage) || 0) / Math.max(0.1, Number(m.touchEvery) || 1);
      const dpsShoot = m.shootEnabled ? ((Number(m.shootDamage) || 0) / Math.max(0.1, Number(m.shootEvery) || 2)) : 0;
      lines.push(`    ia_ment_new_static_var_f(id, "dps", ${num(Math.max(dpsTouch, dpsShoot), 1.0)})`);
      if (m.hurtSound) {
        lines.push(`    ia_ment_new_static_var_s(id, "sound_hurt", ${luaStr(m.hurtSound)})`);
        lines.push('    ia_ment_new_static_var_f(id, "sound_hurt_period", 0.7)');
      }
      if (m.deathSound) {
        lines.push(`    ia_ment_new_static_var_s(id, "sound_death", ${luaStr(m.deathSound)})`);
      }
      if (m.dieDropBent) {
        lines.push(`    ia_ment_new_static_var_s(id, "die_drop_bent", ${luaStr(m.dieDropBent)})`);
      }
    }
  }
  lines.push('end');

  // Projectile hit hook
  if (isProj) {
    lines.push('');
    lines.push('function p.__on_alarm(inst_id, alarm_name)');
    if (isXar && m.archetype === 'monster_proj') {
      lines.push('    game_ment_alarms.monster_proj(inst_id, alarm_name)');
    }
    lines.push('end');
    lines.push('');
    lines.push('function p.__on_ment_hit(source_inst_id, target_inst_id, level, lp, normal)');
    const onHitBody = compileActions(m.onHit, rtName, modId, 'ment');
    if (onHitBody) lines.push(indent(onHitBody));
    if (isXar) {
      lines.push('    local args = { source_inst_id = source_inst_id, target_inst_id = target_inst_id, level = level, lp = lp, normal = normal }');
      lines.push('    local ret = game_ment_hit.process_hit_and_got_hit(args)');
      lines.push('    return ret.terminal_hit');
    } else {
      lines.push('    return true');
    }
    lines.push('end');
    return lines.join('\n') + '\n';
  }

  // State & tick alarm for Monster / NPC / Ambient
  const needsTick =
    (isMonster && (Number(m.touchDamage) > 0 || (m.shootEnabled && m.shootProj))) ||
    m.invulnerable ||
    isNpc ||
    (m.onTick && m.onTick.length > 0);

  if (needsTick) {
    lines.push('');
    lines.push('local _st = {}');
  }

  lines.push('');
  lines.push('function p.__on_add_to_live_world(inst_id)');
  if (isXar && (isMonster || isNpc)) {
    lines.push('    game_ment_add_to_live.monster(inst_id)');
  }
  if (m.tex) {
    lines.push(`    if ga_ment_get_s(inst_id, "__tex_override") == "" then ga_ment_set_s(inst_id, "__tex_override", ${luaStr(m.tex)}) end`);
  }
  if (m.onAddToLiveLua && m.onAddToLiveLua.trim()) {
    lines.push(indent(m.onAddToLiveLua.trim()));
  }
  if (needsTick) {
    lines.push('    _st[inst_id] = nil');
    lines.push(`    ga_ment_set_alarm(inst_id, ga_get_game_time() + 0.1 * (0.5 + ga_randf()), "${modId}_tick")`);
  }
  lines.push('end');

  lines.push('');
  lines.push('function p.__on_alarm(inst_id, alarm_name)');
  if (needsTick) {
    lines.push(`    if alarm_name == "${modId}_tick" then`);
    lines.push(`        ga_ment_set_alarm(inst_id, ga_get_game_time() + 0.1, "${modId}_tick")`);
    lines.push('        local t = ga_get_game_time()');
    lines.push(`        local st = _st[inst_id]; if st == nil then st = { hit = t, shot = t + ${num(m.shootEvery ?? 2.0, 2.0)} * ga_randf() }; _st[inst_id] = st end`);
    if (m.invulnerable || isNpc) {
      lines.push(`        if ga_ment_get_i(inst_id, "health") < ${BIG_HP / 2} then ga_ment_set_i(inst_id, "health", ${BIG_HP}) end`);
      lines.push(`        if ga_ment_var_exists(inst_id, "health_curved") and ga_ment_get_i(inst_id, "health_curved") < ${BIG_HP / 2} then ga_ment_set_i(inst_id, "health_curved", ${BIG_HP}) end`);
    }
    if (isMonster && (Number(m.touchDamage) > 0 || (m.shootEnabled && m.shootProj))) {
      lines.push('        local stunned = ga_ment_b_exists_and_true(inst_id, "frozen") or ga_ment_b_exists_and_true(inst_id, "emp_stunned")');
      lines.push('        if not stunned then');
      lines.push('            local dist = ga_ment_get_var_special_dist_to_viewer(inst_id)');
      lines.push('            local v = ga_ment_get_var_special_vec_to_viewer(inst_id)');
      if (Number(m.touchDamage) > 0) {
        lines.push(`            if t >= st.hit and ga_ment_get_level(inst_id) == ga_get_viewer_level() and dist <= ${num((Number(m.touchRange) || 2.0) + (Number(m.radius) || 1.0), 3.0)} then`);
        lines.push(`                st.hit = t + ${num(Math.max(0.1, Number(m.touchEvery) || 1.0), 1.0)}`);
        lines.push(`                if type(game_top2) == "table" then game_top2.damage_player_from_dir(false, ${int(m.touchDamage, 10)}, std.vec(-v.x, -v.y, -v.z)) end`);
        lines.push('            end');
      }
      if (m.shootEnabled && m.shootProj) {
        lines.push(`            if t >= st.shot and dist <= ${num(m.shootRange ?? 60.0, 60.0)} then`);
        lines.push(`                st.shot = t + ${num(Math.max(0.1, Number(m.shootEvery) || 2.0), 2.0)}`);
        lines.push('                local len = math.sqrt(v.x*v.x + v.y*v.y + v.z*v.z)');
        lines.push('                if len > 1e-6 then');
        lines.push(`                    local spd = ${num(m.shootSpeed ?? 15.0, 15.0)}`);
        lines.push('                    local vel = std.vec(v.x / len * spd, v.y / len * spd, v.z / len * spd)');
        lines.push(`                    ga_ment_start(ga_ment_get_i(inst_id, "__start_level"), ga_ment_get_sllp(inst_id), ${luaStr(m.shootProj)})`);
        lines.push('                    ga_ment_init_set_v("__vel", vel)');
        lines.push(`                    ga_ment_init_set_f("__ttl", ${num(m.shootTtl ?? 15.0, 15.0)})`);
        lines.push(`                    ga_ment_init_set_i("damage", ${int(m.shootDamage, 40)})`);
        lines.push('                    ga_ment_init_set_i("parent_inst_id", inst_id)');
        lines.push('                    ga_ment_end()');
        lines.push('                end');
        lines.push('            end');
      }
      lines.push('        end');
    }
    if (m.onTick && m.onTick.length > 0) {
      lines.push(indent(compileActions(m.onTick, rtName, modId, 'ment'), 8));
    }
    lines.push('        return');
    lines.push('    end');
  }
  if (isXar && (isMonster || isNpc)) {
    lines.push('    game_ment_alarms.monster(inst_id, alarm_name)');
  }
  lines.push('end');

  // Use hooks
  const hasUse = Boolean(m.useLabel?.trim()) || (m.onUse && m.onUse.length > 0);
  if (hasUse) {
    const label = m.useLabel?.trim() || `Talk to ${m.name}`;
    lines.push('');
    lines.push('function p.__get_can_use(inst_id) return true end');
    lines.push(`function p.__get_use_msg(inst_id) return ${rtName}.safe_txt(${luaStr(label)}) end`);
    lines.push('function p.__on_use(inst_id)');
    const useBody = compileActions(m.onUse, rtName, modId, 'ment');
    if (useBody) lines.push(indent(useBody));
    lines.push('end');
  }

  // Death hook (invoked by runtime game_ment_die.main wrapper)
  if (m.onDeath && m.onDeath.length > 0) {
    lines.push('');
    lines.push('function p.mod_on_death(inst_id)');
    if (needsTick) lines.push('    _st[inst_id] = nil');
    lines.push(indent(compileActions(m.onDeath, rtName, modId, 'ment')));
    lines.push('end');
  }

  return lines.join('\n') + '\n';
}

function generateEnvRectLua(er, rtName, modId) {
  const lines = [
    `-- FBW Creator EnvRect Trigger Zone: ${er.name} (env_rect_${er.id})`,
    'local _last_enter = -9999',
    '',
    'function p.payload()',
    '    local t = ga_get_game_time()',
    `    if t - _last_enter < ${num(er.cooldown ?? 1.5, 1.5)} then return end`,
    '    _last_enter = t',
    indent(compileActions(er.onEnter, rtName, modId, 'envrect') || '-- No actions configured'),
    'end',
  ];
  if (er.triggerOnTouch) {
    lines.push('', 'function p.__on_touch()', '    p.payload()', 'end');
  }
  if (er.triggerOnLineSeg) {
    lines.push('', 'function p.__on_line_seg_hits()', '    p.payload()', 'end');
  }
  return lines.join('\n') + '\n';
}

function generateWindowLua(w, rtName, modId) {
  const btns = w.buttons || [];
  const lines = [
    `-- FBW Creator Window: ${w.name} (win_${w.id})`,
    '',
    'function p.__start(wid)',
  ];

  const startY = 0.56;
  const stepY = 0.085;
  btns.forEach((btn, i) => {
    const y = Math.max(0.16, startY - i * stepY);
    lines.push(`    ga_win_widget_button_start(wid, ${i + 1}, 0.0, ${y.toFixed(3)}, 0.018, 0.036, ${rtName}.safe_txt(${luaStr(btn.label || `Button ${i + 1}`)}))`);
    lines.push(`    ga_win_widget_button_center_x_at(wid, ${i + 1}, 0.5)`);
  });

  lines.push(`    ga_win_widget_go_back_button_start(wid, 0.06, 0.018, 0.036, ${luaStr(`Return To Game (ESC or ${w.closeKey || 'F'})`)})`);
  lines.push('end');
  lines.push('');
  lines.push('function p.__render(wid)');
  lines.push('    ga_win_set_background_default(wid)');
  lines.push(`    ga_win_txt_center(wid, 0.90, ${rtName}.safe_txt(${luaStr(w.title || w.name)}))`);

  let yCursor = 0.82;
  const statParts = [];
  if (w.showGold) statParts.push('"Gold: " .. tostring(' + rtName + '.get_gold())');
  if (w.showHealth) statParts.push('"HP: " .. tostring(ga_exists("xar.player.health.amount") and ga_get_i("xar.player.health.amount") or 0)');
  if (w.showArmor) statParts.push('"Armor: " .. tostring(ga_exists("xar.player.armor.amount") and ga_get_i("xar.player.armor.amount") or 0)');
  if (statParts.length > 0) {
    lines.push(`    ga_win_txt_center(wid, ${yCursor.toFixed(3)}, ${statParts.join(' .. "   |   " .. ')})`);
    yCursor -= 0.06;
  }

  for (const line of (w.subtitleLines || [])) {
    if (!line) continue;
    lines.push(`    ga_win_txt_center(wid, ${yCursor.toFixed(3)}, ${rtName}.safe_txt(${luaStr(line)}))`);
    yCursor -= 0.05;
  }
  lines.push('end');
  lines.push('');
  lines.push('function p.__process_input(wid)');
  lines.push(`    if ga_win_widget_go_back_button_process_input(wid) or ga_win_key_pressed(wid, ${luaStr(w.closeKey || 'F')}) then`);
  lines.push(`        ${rtName}.play_sound("menu_back")`);
  lines.push('        ga_window_pop()');
  lines.push('        return');
  lines.push('    end');
  if (btns.length > 0) {
    lines.push('    local clicked = ga_win_widget_button_process_input(wid)');
    btns.forEach((btn, i) => {
      const cond = btn.hotkey
        ? `clicked == ${i + 1} or ga_win_key_pressed(wid, ${luaStr(btn.hotkey)})`
        : `clicked == ${i + 1}`;
      lines.push(`    if ${cond} then`);
      const body = compileActions(btn.actions, rtName, modId, 'window');
      if (body) lines.push(indent(body, 8));
      lines.push('    end');
    });
  }
  lines.push('end');
  return lines.join('\n') + '\n';
}

function generateRuntimeLua(project, rtName, modId) {
  const mentTexMap = project.ments
    .filter((m) => m.tex)
    .map((m) => `    ["ment_${m.id}"] = ${luaStr(m.tex)},`)
    .join('\n');

  const mentDeathMap = project.ments
    .filter((m) => m.onDeath && m.onDeath.length > 0)
    .map((m) => `    ["ment_${m.id}"] = function(id) if type(ment_${m.id}) == "table" and type(ment_${m.id}.mod_on_death) == "function" then ment_${m.id}.mod_on_death(id) end end,`)
    .join('\n');

  const loadScripts = project.scripts
    .filter((s) => s.kind === 'load_hook')
    .map((s) => compileActions(s.actions, rtName, modId, 'command'))
    .filter(Boolean)
    .join('\n');

  const tickScripts = project.scripts
    .filter((s) => s.kind === 'tick_hook')
    .map((s) => compileActions(s.actions, rtName, modId, 'command'))
    .filter(Boolean)
    .join('\n');

  const cmdRegistrations = project.scripts
    .filter((s) => s.kind === 'command' || s.kind === 'keybind')
    .map((s) => {
      const cmd = sanitizeId(s.commandName || `${modId}_${s.id}`, 'cmd');
      const body = compileActions(s.actions, rtName, modId, 'command');
      return `    gcs.add_command(${luaStr(cmd)}, function(args)\n${indent(body || '-- no-op', 8)}\n        return ""\n    end)\n    gcs.add_help(${luaStr(cmd)}, ${luaStr(s.helpText || s.name)})`;
    })
    .join('\n');

  return `-- FBW Creator Shared Mod Runtime for "${project.meta.name}" (${modId})
${rtName} = ${rtName} or {}
local R = ${rtName}
local _inv_radius = {}
local _WHITE = nil

-- Protect FBW engine from crashing on malformed ^x color sequences
function R.safe_txt(s)
    s = tostring(s or "")
    if not string.find(s, "^x", 1, true) then return s end
    local out, i = {}, 1
    while true do
        local j = string.find(s, "^x", i, true)
        if j == nil then out[#out + 1] = string.sub(s, i) break end
        local six = string.sub(s, j + 2, j + 7)
        if #six == 6 and not string.match(six, "^%x%x%x%x%x%x$") then
            out[#out + 1] = string.sub(s, i, j) .. " "
            i = j + 1
        else
            out[#out + 1] = string.sub(s, i, j + 1)
            i = j + 2
        end
    end
    return table.concat(out)
end

function R.draw_custom(cfg)
    local t = ga_get_game_time()
    local s = cfg.size or 1.0
    if not cfg.is_cube then
        local ir = _inv_radius[cfg.mesh]
        if ir == nil then
            local ok, v = pcall(ga_mesh_get_inv_radius, cfg.mesh)
            ir = (ok and type(v) == "number" and v > 0) and v or 1.0
            _inv_radius[cfg.mesh] = ir
        end
        s = s * 0.5 * ir
    end
    if cfg.pulse then s = s * (1.0 + math.cos(6.0 * t) * 0.1) end
    if cfg.spin and cfg.spin ~= 0 then ga_render_matrix_rotated((t * cfg.spin) % 360, std.vec(0, 0, 1)) end
    if s ~= 1.0 then ga_render_matrix_scaled(s, s, s) end
    if cfg.tint ~= nil then ga_render_color(cfg.tint) end
    local tex = cfg.tex
    if tex == nil or tex == "" then tex = ga_mesh_get_tex(cfg.mesh) end
    local alpha = cfg.alpha or 1.0
    if alpha < 0.99 then
        if cfg.glow then ga_render_mesh_with_tex_alpha_no_lighting(cfg.mesh, tex, alpha)
        else ga_render_mesh_with_tex_alpha(cfg.mesh, tex, alpha) end
    else
        if cfg.glow then ga_render_mesh_with_tex_no_lighting(cfg.mesh, tex)
        else ga_render_mesh_with_tex(cfg.mesh, tex) end
    end
    if cfg.tint ~= nil then
        _WHITE = _WHITE or std.vec(1, 1, 1)
        ga_render_color(_WHITE)
    end
end

function R.play_sound(snd)
    if snd == nil or snd == "" then return end
    if type(game_sound) == "table" and type(game_sound.play_sound) == "function" then
        pcall(game_sound.play_sound, snd)
    else
        pcall(ga_play_sound, snd)
    end
end

function R.get_gold()
    if type(game_gold) == "table" and type(game_gold.get) == "function" then return game_gold.get() end
    return 0
end

function R.add_gold(n)
    if type(game_gold) == "table" and type(game_gold.add) == "function" then game_gold.add(n) end
end

function R.add_health(n)
    if n < 0 then
        if type(game_top2) == "table" then game_top2.damage_player_from_dir(false, -n, std.vec(0, 0, -1)) end
        return
    end
    if ga_exists("xar.player.health.amount") and ga_exists("xar.player.health.max") then
        local cap = 2 * ga_get_i("xar.player.health.max")
        local cur = ga_get_i("xar.player.health.amount")
        local nxt = math.min(cap, cur + n)
        if nxt > cur then ga_set_i("xar.player.health.amount", nxt) end
    end
end

function R.add_armor(n)
    if ga_exists("xar.player.armor.amount") and ga_exists("xar.player.health.max") then
        local cap = ga_get_i("xar.player.health.max")
        local cur = ga_get_i("xar.player.armor.amount")
        local nxt = cur + n
        if n > 0 and nxt > cap then nxt = math.max(cur, cap) end
        if nxt < 0 then nxt = 0 end
        ga_set_i("xar.player.armor.amount", nxt)
    end
end

function R.add_xp(n)
    if type(game_xp) == "table" and type(game_xp.add) == "function" then game_xp.add(n, false) end
end

function R.show_text(txt)
    local var = "temp.base.textbox_text"
    if not ga_exists(var) then ga_init_s(var, "") end
    ga_set_s(var, R.safe_txt(txt))
    ga_window_push("win_base_txt")
end

function R.run_cmd(line)
    for part in string.gmatch(line or "", "[^;]+") do
        part = string.gsub(string.gsub(part, "^%s+", ""), "%s+$", "")
        local head, tail = string.match(part, "^(%S+)%s*(.*)$")
        if head ~= nil then
            if type(game_command_system) == "table" and game_command_system.command_exists(head) then
                game_command_system.run_command(head, tail)
            else
                ga_command(part)
            end
        end
    end
end

function R.spawn_ment_in_front(ment_type, dist)
    local lvl = ga_get_viewer_level()
    local eye = ga_get_viewer_offset()
    local look = ga_get_sys_v("game.player.camera.look")
    local len = math.sqrt(look.x*look.x + look.y*look.y + look.z*look.z)
    if len < 1e-6 then look = std.vec(0, 1, 0) else look = std.vec(look.x/len, look.y/len, look.z/len) end
    local pos = std.vec(eye.x + look.x * (dist or 4.0), eye.y + look.y * (dist or 4.0), eye.z + look.z * (dist or 4.0))
    ga_ment_start(lvl, pos, ment_type)
    ga_ment_end()
end

-- Xar Monster Hooks (custom death actions + persistent __tex_override)
local MENT_TEX = {
${mentTexMap}
}
local MENT_DEATH = {
${mentDeathMap}
}
local HOOK_KEY = "${modId}_rt_hooked"

local function install_hooks()
    if type(game_ment_die) == "table" and type(game_ment_die.main) == "function" and not game_ment_die[HOOK_KEY] then
        game_ment_die[HOOK_KEY] = true
        local orig = game_ment_die.main
        game_ment_die.main = function(id, ...)
            local ok, t = pcall(ga_ment_get_type, id)
            if ok and MENT_DEATH[t] then pcall(MENT_DEATH[t], id) end
            return orig(id, ...)
        end
    end
    if type(game_ment_tex_override) == "table" and type(game_ment_tex_override.refresh) == "function" and not game_ment_tex_override[HOOK_KEY] then
        game_ment_tex_override[HOOK_KEY] = true
        local orig = game_ment_tex_override.refresh
        game_ment_tex_override.refresh = function(id, ...)
            local r = orig(id, ...)
            local ok, t = pcall(ga_ment_get_type, id)
            if ok and MENT_TEX[t] and ga_ment_get_s(id, "__tex_override") == "" then
                ga_ment_set_s(id, "__tex_override", MENT_TEX[t])
            end
            return r
        end
    end
end

function p.__load_game()
    pcall(install_hooks)
    if type(game_command_system) == "table" then
        local gcs = game_command_system
${cmdRegistrations}
    end
${indent(loadScripts, 4)}
end
${tickScripts ? `\nfunction p.__update_discrete_post()\n${indent(tickScripts, 4)}\nend\n` : ''}
`;
}

/**
 * Compile the entire project into a flat list of package files + diagnostics warnings.
 * Each file: { path, content (string | Uint8Array), isBinary, category }
 */
export function generateModPackage(project) {
  const modId = sanitizeId(project.meta.modId, 'my_fbw_mod');
  const rtName = `${modId}_rt`;
  const cubePrefix = `${modId}_unit`;
  const isXar = project.meta.targetPackage !== 'base';
  const files = [];
  const warnings = [];

  const allTexNames = new Set([
    ...VANILLA_CATALOG.textures,
    ...project.textures.map((t) => sanitizeId(t.name, 'tex')),
  ]);
  const allMeshNames = new Set([
    ...VANILLA_CATALOG.meshes,
    ...project.meshes.map((m) => sanitizeId(m.name, 'mesh')),
    `${cubePrefix}_cube`,
    `${cubePrefix}_sides`,
    `${cubePrefix}_top`,
    `${cubePrefix}_bottom`,
  ]);
  const allSoundNames = new Set([
    ...VANILLA_CATALOG.sounds,
    ...project.sounds.map((s) => sanitizeId(s.name, 'snd')),
  ]);

  // Helper to check references
  const checkTex = (name, where) => {
    if (name && !allTexNames.has(name)) {
      warnings.push(`${where}: Texture "${name}" is not in vanilla FBW or your custom Textures.`);
    }
  };
  const checkMesh = (name, where) => {
    if (name && !allMeshNames.has(name)) {
      warnings.push(`${where}: Mesh "${name}" is not in vanilla FBW or your custom Meshes.`);
    }
  };
  const checkSound = (name, where) => {
    if (name && !allSoundNames.has(name)) {
      warnings.push(`${where}: Sound "${name}" is not in vanilla FBW or your custom Sounds.`);
    }
  };

  // Check if we need unit cube helper meshes
  const needsUnitCube =
    project.blocks.some((b) => b.category === 'custom_render' && !b.mesh) ||
    project.bents.some((e) => !e.mesh) ||
    project.ments.some((m) => !m.mesh);

  // 1. About + dependencies + Steam metadata
  files.push({
    path: `${modId}/About/about.txt`,
    content: `${project.meta.name}\n${project.meta.description || 'Created with FBW Creator.'}\nVersion: ${project.meta.modVersion || '1.0.0'} | Author: ${project.meta.author || 'ModAuthor'}\n`,
    category: 'meta',
  });
  files.push({
    path: `${modId}/About/mod_for.txt`,
    content: `${project.meta.targetPackage || 'xar'}\n`,
    category: 'meta',
  });
  files.push({
    path: `${modId}/About/install_dir.txt`,
    content: 'Input/Packages\n',
    category: 'meta',
  });
  files.push({
    path: `${modId}/dependencies.txt`,
    content: `wf ${project.meta.targetPackage || 'xar'}\n`,
    category: 'meta',
  });
  files.push({
    path: `${modId}/Steam/title.txt`,
    content: `${project.meta.name}\n`,
    category: 'meta',
  });
  files.push({
    path: `${modId}/Steam/description.txt`,
    content: `${project.meta.description || project.meta.name}\n\nCreated with FBW Creator.\n`,
    category: 'meta',
  });
  files.push({
    path: `${modId}/Steam/disclosure.txt`,
    content: 'Created with FBW Creator.\n',
    category: 'meta',
  });

  // 2. Binds
  const bindLines = ['#action_name    default_input_event    nickname    primary_cmd    secondary_cmd'];
  for (const s of project.scripts) {
    if (s.kind === 'keybind') {
      const cmd = sanitizeId(s.commandName || `${modId}_${s.id}`, 'cmd');
      bindLines.push(`PACKAGE_${modId.toUpperCase()}_${s.id.toUpperCase()}   ${s.key || 'G.downup'}   "" "${cmd}" ""`);
    }
  }
  if (bindLines.length > 1) {
    files.push({
      path: `${modId}/binds.txt`,
      content: bindLines.join('\n') + '\n',
      category: 'meta',
    });
  }

  // 3. Globals
  if (project.globals.length > 0) {
    const gLines = ['# FBW Creator Global Variables (accessed via game.globals.<modId>.<name>)'];
    for (const g of project.globals) {
      const gn = sanitizeId(g.name, 'var');
      if (g.comment) gLines.push(`# ${g.comment}`);
      const val = g.type === 's' ? luaStr(g.defaultValue || '') : (g.defaultValue || (g.type === 'b' ? 'false' : '0'));
      gLines.push(`${g.type || 'i'} ${modId}.${gn} ${val}`);
    }
    files.push({
      path: `${modId}/globals.txt`,
      content: gLines.join('\n') + '\n',
      category: 'meta',
    });
  }

  // 4. Blocks (WorldNodes/Nodes/block_*.lua)
  for (const b of project.blocks) {
    const bid = sanitizeId(b.id, 'block');
    checkTex(b.tex, `Block "${b.name}"`);
    checkTex(b.texXPos, `Block "${b.name}" (+X)`);
    checkTex(b.texZPos, `Block "${b.name}" (+Z)`);
    checkMesh(b.mesh, `Block "${b.name}"`);
    const lua = generateBlockLua({ ...b, id: bid }, rtName, modId, cubePrefix);
    files.push({
      path: `${modId}/WorldNodes/Nodes/block_${bid}.lua`,
      content: lua,
      category: 'block',
    });
  }

  // 5. BasicEnts (BasicEnts/bent_*.lua + BasicEnts/cached_lua_scripts.dat)
  const bentLuaFiles = [];
  for (const e of project.bents) {
    const eid = sanitizeId(e.id, 'bent');
    checkTex(e.tex, `Bent "${e.name}"`);
    checkMesh(e.mesh, `Bent "${e.name}"`);
    const lua = generateBentLua({ ...e, id: eid }, rtName, modId, cubePrefix);
    const fname = `bent_${eid}.lua`;
    bentLuaFiles.push({ name: fname, content: lua });
    files.push({
      path: `${modId}/BasicEnts/${fname}`,
      content: lua,
      category: 'bent',
    });
  }
  if (bentLuaFiles.length > 0) {
    files.push({
      path: `${modId}/BasicEnts/cached_lua_scripts.dat`,
      content: buildCachedDat(modId, 'BasicEnts', bentLuaFiles),
      category: 'bent',
    });
  }

  // 6. MovingEnts (MovingEnts/ment_*.lua + MovingEnts/cached_lua_scripts.dat)
  const mentLuaFiles = [];
  for (const m of project.ments) {
    const mid = sanitizeId(m.id, 'ment');
    checkTex(m.tex, `Ment "${m.name}"`);
    checkMesh(m.mesh, `Ment "${m.name}"`);
    checkSound(m.hurtSound, `Ment "${m.name}" hurt sound`);
    checkSound(m.deathSound, `Ment "${m.name}" death sound`);
    const lua = generateMentLua({ ...m, id: mid }, rtName, modId, cubePrefix, isXar);
    const fname = `ment_${mid}.lua`;
    mentLuaFiles.push({ name: fname, content: lua });
    files.push({
      path: `${modId}/MovingEnts/${fname}`,
      content: lua,
      category: 'ment',
    });
  }
  if (mentLuaFiles.length > 0) {
    files.push({
      path: `${modId}/MovingEnts/cached_lua_scripts.dat`,
      content: buildCachedDat(modId, 'MovingEnts', mentLuaFiles),
      category: 'ment',
    });
  }

  // 7. EnvRects (EnvRects/env_rect_*.lua + EnvRects/cached_lua_scripts.dat)
  const erLuaFiles = [];
  for (const er of project.envrects) {
    const erid = sanitizeId(er.id, 'zone');
    const lua = generateEnvRectLua({ ...er, id: erid }, rtName, modId);
    const fname = `env_rect_${erid}.lua`;
    erLuaFiles.push({ name: fname, content: lua });
    files.push({
      path: `${modId}/EnvRects/${fname}`,
      content: lua,
      category: 'envrect',
    });
  }
  if (erLuaFiles.length > 0) {
    files.push({
      path: `${modId}/EnvRects/cached_lua_scripts.dat`,
      content: buildCachedDat(modId, 'EnvRects', erLuaFiles),
      category: 'envrect',
    });
  }

  // 8. Windows (Windows/win_*.lua)
  for (const w of project.windows) {
    const wid = sanitizeId(w.id, 'menu');
    files.push({
      path: `${modId}/Windows/win_${wid}.lua`,
      content: generateWindowLua({ ...w, id: wid }, rtName, modId),
      category: 'window',
    });
  }

  // 9. Game runtime + raw Lua scripts
  files.push({
    path: `${modId}/Game/game_${modId}_rt.lua`,
    content: generateRuntimeLua(project, rtName, modId),
    category: 'game',
  });
  for (const s of project.scripts) {
    if (s.kind === 'raw_lua' && s.rawLua?.trim()) {
      const sid = sanitizeId(s.id, 'script');
      files.push({
        path: `${modId}/Game/game_${modId}_${sid}.lua`,
        content: `-- FBW Creator Custom Game Script: ${s.name}\n${s.rawLua.trim()}\n`,
        category: 'game',
      });
    }
  }

  // 10. Textures (Textures/*.png + Textures/texture_names.txt)
  if (project.textures.length > 0) {
    const tLines = ['#Format: name   flags   file', ''];
    for (const t of project.textures) {
      const tname = sanitizeId(t.name, 'tex');
      const fname = `${tname}.png`;
      tLines.push(`${tname.padEnd(28)} ${t.alpha ? 'a' : '_'} ${fname}`);
      if (t.dataUrl) {
        files.push({
          path: `${modId}/Textures/${fname}`,
          content: dataUrlToBytes(t.dataUrl),
          isBinary: true,
          category: 'texture',
        });
      }
    }
    files.push({
      path: `${modId}/Textures/texture_names.txt`,
      content: tLines.join('\n') + '\n',
      category: 'texture',
    });
  }

  // 11. Meshes (Meshes/*.obj + Meshes/mesh_names.txt)
  const meshEntries = [];
  if (needsUnitCube) {
    const cubeParts = [
      { name: `${cubePrefix}_cube`, obj: UNIT_CUBE_OBJ },
      { name: `${cubePrefix}_sides`, obj: UNIT_SIDES_OBJ },
      { name: `${cubePrefix}_top`, obj: UNIT_TOP_OBJ },
      { name: `${cubePrefix}_bottom`, obj: UNIT_BOTTOM_OBJ },
    ];
    for (const cp of cubeParts) {
      meshEntries.push({ name: cp.name, tex: 'block_black', file: `${cp.name}.obj` });
      files.push({
        path: `${modId}/Meshes/${cp.name}.obj`,
        content: cp.obj,
        category: 'mesh',
      });
    }
  }
  for (const m of project.meshes) {
    const mname = sanitizeId(m.name, 'mesh');
    const fname = `${mname}.obj`;
    meshEntries.push({ name: mname, tex: m.defaultTex || 'block_default', file: fname });
    files.push({
      path: `${modId}/Meshes/${fname}`,
      content: m.objText || UNIT_CUBE_OBJ,
      category: 'mesh',
    });
  }
  if (meshEntries.length > 0) {
    const mLines = ['#Format: mesh_name    texture_name    wavefront_file.obj', ''];
    for (const me of meshEntries) {
      mLines.push(`${me.name.padEnd(24)} ${me.tex.padEnd(24)} ${me.file}`);
    }
    files.push({
      path: `${modId}/Meshes/mesh_names.txt`,
      content: mLines.join('\n') + '\n',
      category: 'mesh',
    });
  }

  // 12. Sounds (Sounds/*.ogg + Sounds/sound_names.txt)
  if (project.sounds.length > 0) {
    const sLines = ['#Format: sound_name    sound_file.ogg', ''];
    for (const s of project.sounds) {
      const sname = sanitizeId(s.name, 'snd');
      const ext = (s.filename || '.ogg').toLowerCase().endsWith('.ogg') ? '.ogg' : '.ogg';
      if (s.filename && !s.filename.toLowerCase().endsWith('.ogg')) {
        warnings.push(`Sound "${s.name}": FBW requires Ogg Vorbis (.ogg) audio files.`);
      }
      const fname = `${sname}${ext}`;
      sLines.push(`${sname.padEnd(28)} ${fname}`);
      if (s.dataUrl) {
        files.push({
          path: `${modId}/Sounds/${fname}`,
          content: dataUrlToBytes(s.dataUrl),
          isBinary: true,
          category: 'sound',
        });
      }
    }
    files.push({
      path: `${modId}/Sounds/sound_names.txt`,
      content: sLines.join('\n') + '\n',
      category: 'sound',
    });
  }

  // 13. Install README
  files.push({
    path: `${modId}/README.txt`,
    content: `${project.meta.name} (${modId})
===========================================
Generated by FBW Creator.

HOW TO INSTALL IN FRACTAL BLOCK WORLD:
1. Extract the "${modId}" folder into:
   <Fractal Block World>/Input/Packages/${modId}/
2. Launch Fractal Block World -> Select your package (${project.meta.targetPackage || 'xar'}) -> Mods -> Enable "${project.meta.name}".

Note: BasicEnts/cached_lua_scripts.dat, MovingEnts/cached_lua_scripts.dat, and EnvRects/cached_lua_scripts.dat are already pre-generated for FBW user packages!
`,
    category: 'meta',
  });

  return { modId, files, warnings };
}
