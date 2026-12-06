# FBW Creator - Visual Mod Maker for Fractal Block World

An MCreator-style visual mod studio for **Fractal Block World (FBW)** that runs 100% client-side in your browser — zero build step, zero external dependencies, and ready to host directly on **GitHub Pages**.

## Features

- **Blocks (`WorldNodes/Nodes/block_*.lua`)**: Solid, Walk-Through, Glass, One-Way, Climbable Ladders, and Custom 3D Rendered blocks with 6-sided textures, per-block variables, interactive use/update triggers, and a **Fractal Interior (`__main()`)** builder (Hollow Room, Edges, Pedestal Sanctuary, Cross Hall, Pillars, or custom Lua).
- **Basic Entities / Bents (`BasicEnts/bent_*.lua`)**: Pickups, signs, buttons, shrines, and decorations with custom 3D meshes/cubes, tint, glow, pulse, spin, touch + telekinesis, F-key use, and stays/respawns/gone behavior.
- **Moving Entities / Ments (`MovingEnts/ment_*.lua`)**: Monsters/Bosses, Friendly NPCs, Enemy & Player Projectiles, and Ambient entities with full Xar monster hooks (HP, homing, melee touch damage, ranged projectile attacks, hurt/death sounds, death drop bent, custom death/use/tick actions).
- **EnvRect Trigger Zones (`EnvRects/env_rect_*.lua`)**: Area triggers on touch and movement crossing.
- **Custom GUI Windows (`Windows/win_*.lua`)**: Live FBW window mockup with `^xRRGGBB` color preview, live stats bar, and clickable action buttons.
- **Scripts, Keybinds & Console Commands (`binds.txt`, `Game/*.lua`)** + **Global Variables (`globals.txt`)**.
- **Pixel Texture Studio**: 8×8–64×64 pixel editor with mirror, flood fill, alpha eraser, procedural generators, image import, tiled preview, and spinning 3D cube preview.
- **3D Mesh Studio**: Procedural `.OBJ` generator (Cube, Crystal, Pyramid, Octahedron, Sphere, Cylinder, Torus, Pillar, Pedestal, Star, Spiked Orb, Hex Prism), `.OBJ` uploader, and live drag-to-orbit 3D viewport.
- **Complete Vanilla FBW Asset Catalog**: Searchable pickers for 972 vanilla textures, 381 vanilla meshes, 182 vanilla sounds, 33 projectiles, and 219 bents from `base` + `xar`.
- **One-Click `.ZIP` Mod Export**: Automatically generates valid `BasicEnts/cached_lua_scripts.dat`, `MovingEnts/cached_lua_scripts.dat`, and `EnvRects/cached_lua_scripts.dat` required by FBW user packages!

## Install an Exported Mod in Fractal Block World

1. Click **Export .ZIP** in FBW Creator.
2. Extract the ZIP folder into `<Fractal Block World>/Input/Packages/`.
3. Launch Fractal Block World → select `xar` → **Mods** → enable your mod.
