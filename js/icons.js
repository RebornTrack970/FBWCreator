// Minimal crisp 16x16 SVG icons (Codicon / desktop IDE style, zero emojis)

const svg = (paths, size = 15) =>
  `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  // Element types
  block: svg('<path d="M8 1.5L14 4.75v6.5L8 14.5 2 11.25v-6.5L8 1.5z"/><path d="M2 4.75L8 8l6-3.25M8 8v6.5"/>'),
  bent: svg('<path d="M8 1.5l5.5 6.5L8 14.5 2.5 8 8 1.5z"/><path d="M2.5 8h11"/>'),
  ment: svg('<circle cx="8" cy="6" r="3.5"/><path d="M3 14c.6-2.6 2.5-4 5-4s4.4 1.4 5 4"/>'),
  envrect: svg('<rect x="2" y="2" width="12" height="12" stroke-dasharray="2.5 2"/><path d="M5.5 8h5M8 5.5v5"/>'),
  window: svg('<rect x="1.5" y="2.5" width="13" height="11" rx="1"/><path d="M1.5 5.5h13M4 4h.01M6.5 4h.01"/>'),
  script: svg('<path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5M9 3l-2 10"/>'),
  texture: svg('<rect x="2" y="2" width="12" height="12" rx="1"/><path d="M2 6h12M2 10h12M6 2v12M10 2v12"/>'),
  mesh: svg('<path d="M8 1.5L14 12.5H2L8 1.5z"/><path d="M8 1.5v11M5 7h6"/>'),
  sound: svg('<path d="M3 6.5h2.5L9 3.5v9l-3.5-3H3v-3z"/><path d="M11.5 5.5a3.5 3.5 0 010 5M13.2 4a5.5 5.5 0 010 8"/>'),
  globals: svg('<path d="M2.5 4h11M2.5 8h11M2.5 12h7"/>'),
  settings: svg('<circle cx="8" cy="8" r="2.2"/><path d="M8 2v1.6M8 12.4V14M2 8h1.6M12.4 8H14M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M12.2 3.8l-1.1 1.1M4.9 11.1l-1.1 1.1"/>'),
  folder: svg('<path d="M2 3.5h4.2l1.3 1.5H14v7.5H2V3.5z"/>'),
  file: svg('<path d="M3.5 2h6l3 3v9h-9V2z"/><path d="M9.5 2v3h3"/>'),
  // Actions
  plus: svg('<path d="M8 3v10M3 8h10"/>'),
  save: svg('<path d="M3 2.5h8.5L13.5 4.5v9h-10.5v-11z"/><path d="M5.5 2.5v3.5h5V2.5M5.5 13.5v-4h5v4"/>'),
  open: svg('<path d="M2 4h4l1.5 1.5H14v7H2V4z"/>'),
  export: svg('<path d="M8 2.5v7.5M5 7l3 3 3-3M2.5 11.5v2h11v-2"/>'),
  help: svg('<circle cx="8" cy="8" r="6"/><path d="M6.2 6.2a1.8 1.8 0 013.4.8c0 1.2-1.6 1.4-1.6 2.5M8 12h.01"/>'),
  copy: svg('<rect x="5" y="5" width="8.5" height="8.5" rx="1"/><path d="M3.5 11H2.5v-8.5H11v1"/>'),
  trash: svg('<path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/>'),
  up: svg('<path d="M4 10l4-4 4 4"/>'),
  down: svg('<path d="M4 6l4 4 4-4"/>'),
  close: svg('<path d="M4 4l8 8M12 4l-8 8"/>'),
  back: svg('<path d="M10 3.5L5.5 8 10 12.5"/>'),
  // Texture tools
  pencil: svg('<path d="M11 2.5l2.5 2.5-7.5 7.5H3.5V10L11 2.5z"/>'),
  eraser: svg('<path d="M8.5 3l4.5 4.5-4.5 4.5H4.5L2 9.5 8.5 3zM6 12h7.5"/>'),
  fill: svg('<path d="M3 9l5.5-5.5L13 8l-5.5 5.5L3 9zM13.5 10.5c.8 1 .8 2.2 0 2.7s-2 .2-2-.8.7-1.9 2-1.9z"/>'),
  picker: svg('<path d="M11.5 2.5l2 2-2 2-1.5-1.5-5.5 5.5-1.5 2.5 2.5-1.5 5.5-5.5"/>'),
  rect: svg('<rect x="2.5" y="3.5" width="11" height="9"/>'),
  undo: svg('<path d="M5 4.5L2 7.5l3 3M2.5 7.5h7a3.5 3.5 0 010 7H7"/>'),
  redo: svg('<path d="M11 4.5l3 3-3 3M13.5 7.5h-7a3.5 3.5 0 000 7H9"/>'),
  upload: svg('<path d="M8 10.5V3M5 6l3-3 3 3M2.5 11.5v2h11v-2"/>'),
  warn: svg('<path d="M8 2L14 13H2L8 2zM8 6.5v3M8 11.2h.01"/>'),
  check: svg('<path d="M3 8.5l3.2 3.2L13 4.5"/>'),
  // Editor tabs
  cube: svg('<path d="M8 1.5L14 4.75v6.5L8 14.5 2 11.25v-6.5L8 1.5z"/>'),
  layers: svg('<path d="M8 2l6 3-6 3-6-3 6-3zM2 8l6 3 6-3M2 11l6 3 6-3"/>'),
  bolt: svg('<path d="M9 1.5L3.5 9h4L7 14.5 12.5 7h-4L9 1.5z"/>'),
};
