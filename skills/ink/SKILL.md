---
name: pixi-vn-rigby2d-ink
description: Use when a Pixi'VN ink project needs to show, edit, animate or remove Rigby2D models from .ink scripts. Covers registering the handlers with createRigbyHandler from @drincs/pixi-vn-rigby2d/ink and the full syntax of `# show rigby`, `# edit rigby`, `# remove rigby`, `# change skin ... on rigby`, `# play ... on rigby`, `# set animation ... on rigby`, `# clear track ... on rigby` and `# clear tracks on rigby`, including entrance/exit transitions. Part of the pixi-vn-rigby2d skill set — load pixi-vn-rigby2d for installation and the TypeScript API.
---

# Rigby2D in ink

`@drincs/pixi-vn-rigby2d/ink` adds ink hashtag commands that control the `Rigby` canvas component
from `.ink` files, using the same command system as `@drincs/pixi-vn-ink`'s built-in commands. Each
command calls the TypeScript API described in `pixi-vn-rigby2d`. For ink in general use the
`pixi-vn-ink` skill set.

## Setup

1. Install and register the package as described in `pixi-vn-rigby2d` (including the side-effect
   import in `main.ts`).
2. Install `@drincs/pixi-vn-ink` and `zod` (optional peers, needed only for this entry point).
3. Call `createRigbyHandler()` **once**, next to `addBaseHashtagCommands`, before any ink is parsed:

```ts title="content/ink/hashtag-commands.ts"
import { addBaseHashtagCommands } from "@drincs/pixi-vn-ink";
import { createRigbyHandler } from "@drincs/pixi-vn-rigby2d/ink";

addBaseHashtagCommands({ bundleIds, assetAliasIds });
createRigbyHandler();
```

Calling it twice registers the commands twice.

## Command reference

`<alias>` is the **canvas key** (as in `canvas.add(alias, ...)`). Free-form properties are
`<key> <value>` pairs; numbers and booleans are converted (`xAlign 0.5`, `loop true`).

### Show

```ink
# show rigby <alias> skeleton <skeletonAlias> atlas <atlasAlias> [<key> <value> …] [with <transition> [<key> <value> …]]
```

- `skeleton` and `atlas` are **required** and are the **asset aliases** from the manifest (URLs also work). Without
  them an error is logged and nothing is shown. The command loads them itself (`Rigby.load`, which also works next to Spine's runtime), so a
  bundle load beforehand is optional.
- Other properties go to `RigbyOptions`: `xAlign`, `yAlign`, `x`, `y`, `alpha`, `scale`, `skin`,
  `animation`, `loop`, ...
- Entrance transitions: `dissolve`, `fade`, `movein`, `zoomin`, `pushin`.

```ink
# show rigby hero skeleton assets/hero.skel atlas assets/hero.atlas xAlign 0.5 yAlign 1 animation idle loop true with dissolve duration 1
```

`xAlign`/`yAlign` are 0..1 screen fractions; `x`/`y` are pixels.

### Edit

```ink
# edit rigby <alias> [<key> <value> …]
```

Assigns properties on the existing element (`alpha`, `x`, `xAlign`, `visible`, ...).

### Remove

```ink
# remove rigby <alias> [with <transition> [<key> <value> …]]
```

Exit transitions: `dissolve`, `fade`, `moveout`, `zoomout`, `pushout`.

### Change skin

```ink
# change skin <skinName> on rigby <alias>
```

### Play (queue) an animation

```ink
# play <animationName> on rigby <alias> [loop <bool>] [mix <seconds>] [trackIndex <n>] [delay <seconds>] [completeOnContinue <bool>]
```

Calls `addAnimation`: queued after the current animation on the track (default track 0).

### Set (replace) an animation

```ink
# set animation <animationName> on rigby <alias> [loop <bool>] [mix <seconds>] [trackIndex <n>] [completeOnContinue <bool>]
```

Calls `setAnimation`: replaces the track's animation immediately, optionally crossfading with `mix`.

### Clear tracks

```ink
# clear track <trackIndex> on rigby <alias>
# clear tracks on rigby <alias>
```

`clearTrack` stops one track and its sequence; `clearTracks` stops everything and returns to the
setup pose.

`playSequence` has no ink command: write a custom hashtag command (see `pixi-vn-ink-hashtag-commands`).

## Full example

```ink
=== start ===
# show rigby hero skeleton assets/hero.skel atlas assets/hero.atlas xAlign 0.5 yAlign 1 animation idle loop true with fade duration 0.5
Hero: Hi!
# set animation run on rigby hero loop true mix 0.2
# edit rigby hero xAlign 0.8
Hero: Let's go.
# play wave on rigby hero trackIndex 1
# clear track 1 on rigby hero
# change skin armor on rigby hero
# remove rigby hero with dissolve
-> DONE
```

## Exported helpers

- `createRigbyHandler(): void` registers all the commands above, each with zod validation and
  `keySchemas` so the `@drincs/pixi-vn-ink` dev server can lint them.
- `parseShowRigbyTail(tail)` splits the tokens after `<alias>` into
  `{ propsList, transitionType?, transitionPropsList }`.

## Gotchas

- `createRigbyHandler` not called: `# show rigby ...` is an unknown hashtag command.
- `skeleton`/`atlas` missing: an error is logged and nothing appears. They are asset aliases from the manifest (or URLs).
- Unlike `# play`, `# set animation` replaces rather than queues.
