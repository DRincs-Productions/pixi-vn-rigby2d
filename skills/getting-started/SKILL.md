---
name: pixi-vn-rigby2d
description: Entry point for @drincs/pixi-vn-rigby2d, the Rigby2D skeletal animation integration for Pixi'VN. Use when a Pixi'VN project needs to install the package, register it in main.ts, load a Rigby2D skeleton/atlas with Assets.load, show a `Rigby` component on the canvas, switch skins, play/queue/sequence animations on tracks, clear tracks, combine Rigby with `canvas.animate`, or restore Rigby state from a save. For ink hashtag commands (`# show rigby`, `# play ... on rigby`), load `pixi-vn-rigby2d-ink` too. Installation and the required main.ts import are in its setup.md file.
---

# Pixi'VN Rigby2D

`@drincs/pixi-vn-rigby2d` wraps the Rigby2D runtime for PixiJS (`@rigby2d/pixi-js`) in a Pixi'VN
canvas component called `Rigby`. It behaves like any other Pixi'VN canvas element: you add it with
`canvas.add`, find it with `canvas.find`, animate it with `canvas.animate`, and it is saved and
restored with the game state.

For the base engine (canvas, assets, labels), use the `pixi-vn` skill set
(`npx skills@latest add DRincs-Productions/pixi-vn@latest --skill '*' -g -y`).

## Skill map

| Task | Skill |
| --- | --- |
| Install, register, show and animate Rigby from TypeScript | **pixi-vn-rigby2d** (this skill) |
| Use Rigby from ink scripts via hashtag commands | [pixi-vn-rigby2d-ink](../ink/SKILL.md) |

## Setup

Installation, peer dependencies and the **required side-effect import in `main.ts`** are in
**`setup.md`** (in this skill folder).

## Exports

| Entry point | Exports |
| --- | --- |
| `@drincs/pixi-vn-rigby2d` | `Rigby` (the Pixi'VN component); types `RigbyOptions`, `RigbyMemory`, `RigbyTrackOptions`, `RigbySequenceOptions`, `RigbySequencePlaybackOptions`, `TrackMemory` |
| `@drincs/pixi-vn-rigby2d/core` | Re-export of the raw `@rigby2d/pixi-js` runtime (`RigbySkeletonOptions`, `TrackSnapshot`, ...) |
| `@drincs/pixi-vn-rigby2d/ink` | `createRigbyHandler`, `parseShowRigbyTail` (see `pixi-vn-rigby2d-ink`) |

Use the `Rigby` from the root entry point in games. The one in `/core` is the raw runtime class: it
is not registered with Pixi'VN and is not saved.

## Loading assets

A Rigby2D model needs a **skeleton** (`.skel` or `.json`) and an **atlas** (`.atlas`, whose pages
are loaded from the atlas's folder). Register them in the project's asset manifest (see
`pixi-vn-assets`) and load them with the normal `Assets.load` / `Assets.loadBundle`. Importing the
package registers loaders for `.skel` and `.atlas` (the atlas loader also loads its page images):

```ts title="assets/manifest.ts"
import type { AssetsManifest } from "@drincs/pixi-vn/pixi.js";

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
```

```ts
import { Assets } from "@drincs/pixi-vn/pixi.js";

await Assets.loadBundle("start"); // or: await Assets.load(["hero-skeleton", "hero-atlas"])
```

The constructor **throws** if the skeleton or atlas is not loaded. `Rigby.load(skeleton, atlas)` is a
deprecated shortcut for loading both: do not use it in new code. When restoring a save,
the component loads `memory.skeleton`/`memory.atlas` itself, so those aliases must be in the manifest.

## Showing a Rigby component

```ts title="content/labels/start.label.ts"
import { canvas, newLabel } from "@drincs/pixi-vn";
import { Assets } from "@drincs/pixi-vn/pixi.js";
import { Rigby } from "@drincs/pixi-vn-rigby2d";

export const startLabel = newLabel("start", [
    async () => {
        await Assets.loadBundle("start"); // see "Loading assets"
        const hero = new Rigby({
            skeleton: "hero-skeleton",
            atlas: "hero-atlas",
            xAlign: 0.5,
            yAlign: 1,
            animation: "idle",
        });
        canvas.add("hero", hero);
    },
]);
```

`RigbyOptions`:

- `skeleton`, `atlas` (required): asset aliases (or URLs) already loaded with `Assets.load`.
- `skin`: initial skin (`null`: default skin). `animation` / `loop`: initial animation.
- `timeScale`, `autoUpdate`, `physicsMovement`, `roundPixels`: runtime playback options.
- `label`, `scale` (number or point), and every Pixi'VN container option, plus the positioning props
  `anchor`, `align` / `xAlign` / `yAlign`, `percentagePosition` / `percentageX` / `percentageY`.

`xAlign: 0.5, yAlign: 1` centers the model horizontally on the bottom edge. Setting `x`, `y` or
`position` switches back to pixel positioning. Retrieve it with `canvas.find<Rigby>("hero")`; remove
it with `canvas.remove` or any exit transition. Entrance transitions accept a `Rigby` instance.

## Skins

```ts
canvas.find<Rigby>("hero")?.setSkin("armor");
```

An unknown skin is logged as an error instead of throwing. The skin is saved with the game.

## Animations and tracks

Animations play on numbered **tracks**; higher tracks layer on top of lower ones.

```ts
const hero = canvas.find<Rigby>("hero");

hero?.setAnimation("run", { loop: true });             // replaces track 0 now
hero?.addAnimation("jump");                            // queued after the current one on track 0
hero?.addAnimation("idle", { loop: true, delay: 0.2 });
hero?.setAnimation("wave", { trackIndex: 1, mix: 0.2 }); // layered on track 1, crossfaded
```

- `setAnimation(name, RigbyTrackOptions)`, with `{ trackIndex = 0, loop = false, mix?, completeOnContinue = true }`: replaces
  the animation on the track. Returns the track entry, or `null` (with a warning) if it does not exist.
- `addAnimation(name, { trackIndex = 0, loop = false, mix?, delay?, completeOnContinue = true })`:
  queues after the current one. `delay` is in seconds. Both methods default to **track 0**.
- `completeOnContinue` (default `true`): the track is cleared on the next narration step
  (`Game.addOnPreContinue`). Pass `false` to keep e.g. a looping idle across steps.

### Sequences

```ts
hero.playSequence(
    [
        ["walk", { loop: true, duration: 2 }], // [animationName, RigbySequenceOptions]
        "jump",                                 // name only: the animation's own length
    ],
    { loop: true },
);
```

Entries are a name or `[name, RigbySequenceOptions]`, where `RigbySequenceOptions` is
`{ duration?, loop?, delay?, mix? }` (seconds). The second argument is
`RigbySequencePlaybackOptions`:

- `loop`: `true` to repeat forever, or a number of repetitions. `loopDelay`: pause between
  repetitions.
- `delay`, `duration`: start delay and total length of the sequence.
- `alternate`, `reversed`, `playbackRate`: play direction and speed of the sequence.
- `trackIndex`: **default: a new track**, unlike `setAnimation`.
- `completeOnContinue` (default `true`): cleared on the next narration step.

All times are in seconds. The track is cleared before the sequence starts and when it ends. Active
sequences are saved and restarted on load, so entries and options must be serializable (no
callbacks). The return value can be awaited to wait for the sequence to finish; to stop a sequence,
use `clearTrack(trackIndex)`, which stops both the schedule and the skeletal animation.

### Clearing

```ts
hero.clearTrack(1); // one track and its sequence
hero.clearTracks(); // everything; back to the setup pose
```

## Saves and memory

`Rigby` implements `CanvasBaseItem<RigbyMemory>`: the memory stores skeleton/atlas, container and
positioning props, current skin, track snapshots and running sequences. Listeners added with
`hero.on(...)` follow the Pixi'VN `ListenerExtension` rules. Restoring requires the side-effect
import described in `setup.md`.

## Gotchas

- Missing `import "@drincs/pixi-vn-rigby2d"` in `main.ts`: loading a save fails when the package is
  only imported lazily (see `setup.md`).
- Constructing `Rigby` before the skeleton and atlas are loaded (`Assets.load`/`loadBundle`) throws.
- Always load the skeleton and the atlas together; the atlas asset also contains its page textures.
- With Spine's PixiJS runtime in the same project, Spine's loader handles a plain `.atlas` (the file
  format is the same, and Pixi keeps one asset per file). For a Rigby2D atlas add `parser: "rigby-atlas"`
  to its manifest entry: `{ alias: "hero-atlas", src: "assets/hero.atlas", parser: "rigby-atlas" }`.
  Otherwise `new Rigby(...)` throws that the atlas was loaded by another `.atlas` loader.
- `playSequence` without `trackIndex` uses a new track, not track 0.
- Animation and skin names are case sensitive and come from the Rigby2D project.
