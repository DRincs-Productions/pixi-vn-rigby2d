# Rigby2D integration for Pixi’VN

<p align="left">
  <a href="https://www.npmjs.com/package/@drincs/pixi-vn-rigby2d" rel="noopener noreferrer nofollow"><img src="https://img.shields.io/npm/v/@drincs/pixi-vn-rigby2d?label=version" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/@drincs/pixi-vn-rigby2d" rel="noopener noreferrer nofollow"><img src="https://img.shields.io/npm/dm/@drincs/pixi-vn-rigby2d" alt="npm downloads per month"></a>
  <a target="_blank" href="https://www.jsdelivr.com/package/npm/@drincs/pixi-vn-rigby2d" rel="noopener noreferrer nofollow"><img alt="jsDelivr hits (npm)" src="https://img.shields.io/jsdelivr/npm/hm/@drincs/pixi-vn-rigby2d?logo=jsdeliver"></a>
  <a href="https://www.npmjs.com/package/@drincs/pixi-vn-rigby2d" rel="noopener noreferrer nofollow"><img alt="NPM License" src="https://img.shields.io/npm/l/@drincs/pixi-vn-rigby2d"></a>
  <a target="_blank" href="https://discord.gg/E95FZWakzp" rel="noopener noreferrer nofollow"><img alt="Discord" src="https://img.shields.io/discord/1263071210011496501?color=7289da&label=discord"></a>
</p>

`@drincs/pixi-vn-rigby2d` is a lightweight wrapper around [`@rigby2d/pixi-js`](https://www.npmjs.com/package/@rigby2d/pixi-js), designed to integrate **Rigby2D** skeletal animations into **Pixi’VN** projects.

It provides the `Rigby` canvas component: a Rigby2D skeleton that behaves like any other Pixi’VN canvas element (positioning with `anchor`, `align` and `percentagePosition`, listeners, `canvas.add`), and that is saved and restored together with the game state.

## Installation

```bash
npm install @drincs/pixi-vn-rigby2d @rigby2d/pixi-js
```

`@drincs/pixi-vn` and `@rigby2d/pixi-js` are peer dependencies: your project installs and controls their versions.

## Example

Export your character from Rigby2D (*File ▸ Export*): the `.skel` or `.json`, the `.atlas` and its `.png` pages, in one folder.

```ts
import { canvas } from "@drincs/pixi-vn";
import { Assets, type AssetsManifest } from "@drincs/pixi-vn/pixi.js";
import { Rigby } from "@drincs/pixi-vn-rigby2d";

export const manifest: AssetsManifest = {
    bundles: [
        {
            name: "start",
            assets: [
                { alias: "hero-skeleton", src: "assets/hero.skel" },
                { alias: "hero-atlas", src: "assets/hero.atlas" },
            ],
        },
    ],
};

await Assets.init({ manifest });
await Assets.loadBundle("start"); // loads the skeleton, the atlas and its page images

const hero = new Rigby({
    skeleton: "hero-skeleton",
    atlas: "hero-atlas",
    animation: "idle",
});
hero.x = canvas.width / 2;
hero.y = canvas.height;

canvas.add("hero", hero);
```

`skeleton` and `atlas` are asset aliases (or URLs). Loading them with `Assets.load` / `Assets.loadBundle` is enough: the `.skel` and `.atlas` files have their own loaders, and the atlas also loads its page images. A `Rigby` can only be created after both are loaded, otherwise the constructor throws. `await Rigby.load(skeleton, atlas)` is an optional shortcut for `await Assets.load([skeleton, atlas])`.

## Animations

Animations play on numbered tracks, so several can run at once (for example a body animation and a blink).

```ts
// Replace what is playing on track 0, crossfading over 0.2 seconds.
hero.setAnimation("walk", { loop: true, mix: 0.2 });

// Play "wave" on track 1, on top of track 0.
hero.setAnimation("wave", { trackIndex: 1 });

// Queue an animation after the current one on track 0.
hero.addAnimation("idle", { loop: true });

// Play a sequence, one animation after another.
hero.playSequence(["walk", ["wave", { duration: 1 }], ["idle", { loop: true }]]);

hero.clearTrack(1); // stop one track
hero.clearTracks(); // stop everything and go back to the setup pose

hero.setSkin("armor");
```

By default an animation is stopped when the player continues to the next step (`completeOnContinue: true`). Pass `completeOnContinue: false` to keep it playing.

`Rigby` extends `RigbySkeleton` from `@rigby2d/pixi-js`, so everything it offers is available too: `state`, `timeScale`, `boneTransform`, `attachToBone`, the `start`/`end`/`complete`/`event` events, and so on.

## Saving and loading

The component’s state is part of the Pixi’VN game state: position, skin, playback options, the animation on each track (with how far it has played and what is queued) and running sequences. After loading a save, the skeleton continues from where it was.

### Important: register the component in your main file

When this package is imported, it registers `Rigby` with Pixi’VN’s `RegisteredCanvasComponents`, which is what allows the canvas to restore a `Rigby` from a save. The registration is a side effect that runs the first time the module is evaluated, not when `Rigby` is used.

With lazy loading (code-split routes, dynamically imported labels, a save loaded before any scene using `Rigby` has been imported) the registration might not have happened yet, and restoring the save would fail. To avoid this, import the package once, for its side effect, in your app’s entry file:

```ts
import "@drincs/pixi-vn-rigby2d";
```

## Agent Skills

Pixi’VN Rigby2D includes [Agent Skills](https://www.skills.sh/) for AI coding assistants,
covering the TypeScript integration and Ink commands.

**Codex**:

```bash
npx skills@latest add DRincs-Productions/pixi-vn-rigby2d@latest --skill '*' --agent codex -g -y
```

**Claude Code**:

```bash
npx skills@latest add DRincs-Productions/pixi-vn-rigby2d@latest --skill '*' --agent claude-code -g -y
```

**Other agents (Universal)**:

```bash
npx skills@latest add DRincs-Productions/pixi-vn-rigby2d@latest --skill '*' --agent universal -g -y
```

Available skills:

- [pixi-vn-rigby2d](skills/getting-started/SKILL.md) — installation, the required `main.ts` import,
  loading skeletons, skins, animations on tracks, sequences and saved state.
- [pixi-vn-rigby2d-ink](skills/ink/SKILL.md) — registering and using the Rigby2D Ink commands,
  including entrance/exit transitions.
