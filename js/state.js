// Project State, Element Factories, and Presets for FBW Creator
import { generatePrimitiveObj } from './mesh-gen.js';

export const STORAGE_KEY = 'fbw_creator_project_v4';

export function sanitizeId(raw, fallback = 'item') {
  let s = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!s) s = fallback;
  if (/^[0-9]/.test(s)) s = 'm_' + s;
  return s.slice(0, 48);
}

export function uniqueId(base, existingIds) {
  const clean = sanitizeId(base);
  if (!existingIds.includes(clean)) return clean;
  let n = 2;
  while (existingIds.includes(`${clean}_${n}`)) n++;
  return `${clean}_${n}`;
}

export function createActionStep(type = 'msg', overrides = {}) {
  const defaults = {
    msg: { type: 'msg', text: 'Hello from my FBW mod!' },
    hud: { type: 'hud', text: 'Activated!', duration: 3.0 },
    textbox: { type: 'textbox', text: '^x00ffaaWelcome!^!\nThis is a custom text box.' },
    sound: { type: 'sound', sound: 'gold' },
    gold: { type: 'gold', amount: 100 },
    health: { type: 'health', amount: 50 },
    armor: { type: 'armor', amount: 25 },
    xp: { type: 'xp', amount: 500 },
    ammo: { type: 'ammo', gun: 1, amount: 20 },
    open_window: { type: 'open_window', windowId: '' },
    command: { type: 'command', command: '' },
    set_block: { type: 'set_block', blockType: 'block_e', dx: 0, dy: 0, dz: 0 },
    add_bent: { type: 'add_bent', bentType: 'bent_gold_1', dx: 0, dy: 0, dz: 1 },
    spawn_ment: { type: 'spawn_ment', mentType: '', dist: 4.0 },
    set_global: { type: 'set_global', varType: 'i', varName: 'my_counter', mode: 'add', value: '1' },
    if_gold: { type: 'if_gold', minGold: 100, deduct: true, failMsg: 'Not enough gold!' },
    if_chance: { type: 'if_chance', percent: 50 },
    kill_player: { type: 'kill_player' },
    lua: { type: 'lua', code: '-- Custom Lua code\nga_hud_msg("Custom Lua ran!", 2.0)' },
  };
  return { ...(defaults[type] || defaults.msg), ...overrides };
}

export function createBlock(id = 'custom_block', overrides = {}) {
  return {
    id,
    name: 'Custom Block',
    category: 'solid', // solid | walkthrough | glass | one_way | ladder | custom_render
    oneWayDir: 'X_POS', // X_POS | X_NEG | Y_POS | Y_NEG | Z_POS | Z_NEG
    ladderDir: 'x_pos', // x_pos | x_neg | y_pos | y_neg
    tex: 'block_concrete_white_border',
    texXPos: '',
    texXNeg: '',
    texYPos: '',
    texYNeg: '',
    texZPos: '',
    texZNeg: '',
    // Custom 3D render options
    mesh: '',
    tint: '#ffffff',
    size: 1.0,
    alpha: 1.0,
    glow: false,
    pulse: false,
    spin: 0.0,
    renderMaxVcp: 3,
    // Fractal Interior (__main)
    interiorMode: 'default', // default | empty_room | edges | pedestal | cross_hall | pillars | custom_lua
    defaultSubBlock: 'block_e',
    wallSubBlock: 'block_s',
    interiorCenterBlock: 'block_r_white',
    interiorBent: '',
    interiorText: '',
    interiorLua: '',
    // Interactions
    useLabel: '',
    useBreak: false,
    onUse: [],
    onSecondaryUse: [],
    updateEnabled: false,
    updateSkip: 4,
    onUpdate: [],
    onClose: [],
    // Custom block vars
    vars: [],
    ...overrides,
  };
}

export function createBent(id = 'custom_bent', overrides = {}) {
  return {
    id,
    name: 'Custom Pickup',
    preset: 'pickup', // pickup | sign | button | shrine | decoration
    mesh: '',
    tex: 'block_concrete_yellow_x',
    tint: '#ffffff',
    size: 0.5,
    alpha: 1.0,
    glow: false,
    pulse: true,
    spin: 45.0,
    touchEnabled: true,
    touchDistMode: 'normal', // normal | custom
    touchDist: 1.2,
    touchCooldown: 1.5,
    telekinesis: true,
    onTouch: [
      createActionStep('gold', { amount: 50 }),
      createActionStep('sound', { sound: 'pickup_gold_small' }),
      createActionStep('msg', { text: 'Picked up Custom Pickup (+50 gold)!' }),
    ],
    useLabel: 'Pick up',
    onUse: [],
    useCopiesTouch: true,
    afterAction: 'respawns', // stays | respawns | gone
    respawnSec: 60,
    ...overrides,
  };
}

export function createMent(id = 'custom_monster', overrides = {}) {
  return {
    id,
    name: 'Custom Monster',
    archetype: 'monster', // monster | npc | monster_proj | player_proj | ambient
    mesh: 'MonsterGoblin',
    tex: '',
    radius: 1.5,
    alpha: 1.0,
    glow: false,
    health: 1500,
    invulnerable: false,
    solid: true,
    respawnSec: 3600,
    ttl: -1,
    teamSource: 0,
    teamTarget: 2,
    extraMaxLevels: 3,
    pointBlockCorrect: true,
    mentCorrect: true,
    disableSaving: false,
    // Movement
    homing: true,
    speed: 5.0,
    keepDist: 3.5,
    turns: true,
    turnSpeed: 0.5,
    // Combat (monster)
    touchDamage: 25,
    touchRange: 2.0,
    touchEvery: 1.0,
    shootEnabled: true,
    shootProj: 'ment_monster_goblin_proj',
    shootDamage: 40,
    shootEvery: 2.5,
    shootSpeed: 16.0,
    shootRange: 60.0,
    shootTtl: 12.0,
    hurtSound: 'hurt_goon',
    deathSound: 'die_goon',
    dieDropBent: 'bent_gold_1',
    // Projectile (monster_proj / player_proj)
    projDamage: 50,
    projSpeed: 20.0,
    projTtl: 20.0,
    projHoming: false,
    countsForPacifist: false,
    onHit: [],
    // Hooks
    useLabel: '',
    onUse: [],
    onDeath: [
      createActionStep('xp', { amount: 250 }),
      createActionStep('msg', { text: 'Defeated Custom Monster!' }),
    ],
    onTick: [],
    onAddToLiveLua: '',
    ...overrides,
  };
}

export function createEnvRect(id = 'custom_zone', overrides = {}) {
  return {
    id,
    name: 'Custom Trigger Zone',
    triggerOnTouch: true,
    triggerOnLineSeg: true,
    cooldown: 1.5,
    onEnter: [
      createActionStep('hud', { text: 'Entered Custom Zone!', duration: 2.5 }),
    ],
    ...overrides,
  };
}

export function createWindow(id = 'custom_menu', overrides = {}) {
  return {
    id,
    name: 'Custom Menu',
    title: 'CUSTOM SHOP',
    showGold: true,
    showHealth: false,
    showArmor: false,
    closeKey: 'F',
    subtitleLines: [
      '^x66e0ffWelcome to the Custom Menu!^!',
      'Pick an option below or press ESC / F to close.',
    ],
    buttons: [
      {
        label: 'Heal +100 HP (50 Gold)',
        hotkey: 'ENTER',
        actions: [
          createActionStep('if_gold', { minGold: 50, deduct: true, failMsg: 'Need 50 gold!' }),
          createActionStep('health', { amount: 100 }),
          createActionStep('sound', { sound: 'buy' }),
          createActionStep('hud', { text: 'Healed +100 HP!', duration: 2.0 }),
        ],
      },
    ],
    ...overrides,
  };
}

export function createScript(id = 'custom_cmd', overrides = {}) {
  return {
    id,
    name: 'Custom Command',
    kind: 'command', // command | keybind | load_hook | tick_hook | raw_lua
    key: 'G.downup',
    commandName: 'my_cmd',
    helpText: 'Runs a custom mod action.',
    actions: [
      createActionStep('hud', { text: 'Custom command executed!', duration: 2.5 }),
    ],
    rawLua: '',
    ...overrides,
  };
}

export function createGlobalVar(name = 'score', overrides = {}) {
  return {
    type: 'i', // i | f | b | s
    name,
    defaultValue: '0',
    comment: 'Custom mod global variable',
    ...overrides,
  };
}

// Generate a grounded FBW-style concrete border starter texture
function makeSampleTextureDataUrl() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#363b42';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 4) {
    for (let x = 0; x < 64; x += 4) {
      const n = ((x * 23 + y * 13) % 15) - 7;
      ctx.fillStyle = `rgb(${54 + n},${59 + n},${66 + n})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  ctx.strokeStyle = '#9aa3ad';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 60, 60);
  ctx.strokeStyle = '#202428';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, 48, 48);
  return c.toDataURL('image/png');
}

export function createEmptyProject() {
  return {
    version: 1,
    meta: {
      modId: 'my_fbw_mod',
      name: 'My FBW Mod',
      author: 'Author',
      modVersion: '1.0.0',
      description: 'Custom Fractal Block World package.',
      targetPackage: 'xar',
    },
    blocks: [],
    bents: [],
    ments: [],
    envrects: [],
    windows: [],
    scripts: [],
    globals: [],
    textures: [],
    meshes: [],
    sounds: [],
  };
}

export function createStarterProject() {
  const proj = createEmptyProject();
  proj.meta.modId = 'example_xar_pack';
  proj.meta.name = 'Example Xar Pack';
  proj.meta.description = 'Example package showing custom blocks, bents, ments, projectiles, trigger zones, and windows.';

  proj.textures.push({
    id: 'steel_panel',
    name: 'steel_panel',
    alpha: false,
    width: 64,
    height: 64,
    dataUrl: makeSampleTextureDataUrl(),
    source: 'pixel',
  });

  proj.meshes.push({
    id: 'gem_pickup',
    name: 'gem_pickup',
    defaultTex: 'steel_panel',
    primitiveType: 'crystal',
    objText: generatePrimitiveObj('crystal', { scaleX: 1, scaleY: 1, scaleZ: 1.2 }),
    source: 'primitive',
  });

  proj.blocks.push(
    createBlock('steel_vault', {
      name: 'Steel Vault Block',
      category: 'solid',
      tex: 'steel_panel',
      interiorMode: 'pedestal',
      defaultSubBlock: 'block_e',
      wallSubBlock: 'block_r_black',
      interiorCenterBlock: 'block_steel_vault',
      interiorBent: 'bent_supply_gem',
      interiorText: '^x90ee90Steel Vault Chamber^!\nShrink inside the pedestal block to go deeper.',
      useLabel: 'Open Supply Terminal',
      onUse: [
        createActionStep('sound', { sound: 'menu_select' }),
        createActionStep('open_window', { windowId: 'supply_terminal' }),
      ],
    }),
    createBlock('floating_gem_block', {
      name: 'Floating Gem Block',
      category: 'custom_render',
      mesh: 'gem_pickup',
      tex: 'steel_panel',
      tint: '#88c8ff',
      size: 0.8,
      alpha: 0.85,
      glow: true,
      pulse: true,
      spin: 45,
      useLabel: 'Collect Gem Block',
      useBreak: true,
      onUse: [
        createActionStep('armor', { amount: 50 }),
        createActionStep('xp', { amount: 250 }),
        createActionStep('msg', { text: 'Collected Gem Block (+50 Armor, +250 XP)' }),
      ],
    })
  );

  proj.bents.push(
    createBent('supply_gem', {
      name: 'Supply Gem',
      preset: 'pickup',
      mesh: 'gem_pickup',
      tex: 'steel_panel',
      tint: '#d9a441',
      size: 0.6,
      glow: false,
      pulse: true,
      spin: 50,
      touchEnabled: true,
      onTouch: [
        createActionStep('health', { amount: 100 }),
        createActionStep('gold', { amount: 75 }),
        createActionStep('sound', { sound: 'pickup_gold_medium' }),
        createActionStep('msg', { text: 'Picked up Supply Gem (+100 HP, +75 Gold)' }),
      ],
      useLabel: 'Open Supply Terminal',
      useCopiesTouch: false,
      onUse: [
        createActionStep('open_window', { windowId: 'supply_terminal' }),
      ],
      afterAction: 'respawns',
      respawnSec: 45,
    })
  );

  proj.ments.push(
    createMent('iron_goblin', {
      name: 'Iron Goblin',
      archetype: 'monster',
      mesh: 'MonsterGoblin',
      tex: 'steel_panel',
      radius: 1.5,
      glow: false,
      health: 2000,
      speed: 6.0,
      keepDist: 4.0,
      touchDamage: 30,
      shootEnabled: true,
      shootProj: 'ment_iron_bolt',
      shootDamage: 50,
      shootEvery: 2.2,
      shootSpeed: 18.0,
      dieDropBent: 'bent_supply_gem',
      onDeath: [
        createActionStep('xp', { amount: 500 }),
        createActionStep('gold', { amount: 100 }),
        createActionStep('hud', { text: 'Defeated Iron Goblin (+100 Gold)', duration: 2.5 }),
      ],
    }),
    createMent('iron_bolt', {
      name: 'Iron Bolt',
      archetype: 'monster_proj',
      mesh: 'gem_pickup',
      tex: 'steel_panel',
      radius: 0.65,
      glow: true,
      projDamage: 50,
      projSpeed: 18.0,
      projTtl: 15.0,
      projHoming: true,
    })
  );

  proj.envrects.push(
    createEnvRect('repair_zone', {
      name: 'Repair Zone',
      cooldown: 2.0,
      onEnter: [
        createActionStep('armor', { amount: 25 }),
        createActionStep('hud', { text: 'Repair Zone: +25 Armor', duration: 2.0 }),
      ],
    })
  );

  proj.windows.push(
    createWindow('supply_terminal', {
      name: 'Supply Terminal',
      title: 'SUPPLY TERMINAL',
      showGold: true,
      showHealth: true,
      showArmor: true,
      subtitleLines: [
        'Spend gold to heal or spawn a test monster.',
      ],
      buttons: [
        {
          label: 'Restore +150 Health (50 Gold)',
          hotkey: 'ENTER',
          actions: [
            createActionStep('if_gold', { minGold: 50, deduct: true, failMsg: 'Need 50 gold' }),
            createActionStep('health', { amount: 150 }),
            createActionStep('sound', { sound: 'buy' }),
            createActionStep('hud', { text: 'Restored +150 HP', duration: 2.0 }),
          ],
        },
        {
          label: 'Spawn Iron Goblin',
          hotkey: '',
          actions: [
            createActionStep('spawn_ment', { mentType: 'ment_iron_goblin', dist: 8.0 }),
            createActionStep('hud', { text: 'Spawned Iron Goblin', duration: 2.0 }),
          ],
        },
      ],
    })
  );

  proj.globals.push(
    createGlobalVar('vaults_opened', { type: 'i', defaultValue: '0', comment: 'Counter example' })
  );

  proj.scripts.push(
    createScript('supply_drop', {
      name: 'Supply Drop Command',
      kind: 'command',
      commandName: 'supply_drop',
      helpText: 'Gives 250 gold and 100 armor.',
      actions: [
        createActionStep('gold', { amount: 250 }),
        createActionStep('armor', { amount: 100 }),
        createActionStep('hud', { text: 'Supply drop granted', duration: 2.0 }),
      ],
    })
  );

  return proj;
}

export function loadSavedProject() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProject();
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.meta) return createEmptyProject();
    return {
      ...createEmptyProject(),
      ...parsed,
      meta: { ...createEmptyProject().meta, ...(parsed.meta || {}) },
    };
  } catch {
    return createEmptyProject();
  }
}

export function saveProject(project) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}
