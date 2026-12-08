# Pixi'VN Rigby2D: setup

Part of the `pixi-vn-rigby2d` skill — read `SKILL.md` (the index) first.

## Installation

```npm
npm install @drincs/pixi-vn-rigby2d @rigby2d/pixi-js
```

Peer dependencies: `@drincs/pixi-vn` (>= 1.10.0) and `@rigby2d/pixi-js` (^0.6.2).
`@drincs/pixi-vn-ink` and `zod` are only needed for the ink integration.

### Required: import the package in the entry file

Importing `@drincs/pixi-vn-rigby2d` registers `Rigby` in Pixi'VN's `RegisteredCanvasComponents` and
installs a `Game.addOnPreContinue` hook. Both are side effects of evaluating the module. If the
package is only imported inside lazily loaded code, a save that contains a `Rigby` element can be
loaded **before** registration happens and restoring it fails because `"Rigby"` is unknown. Add a
side-effect import at the top of `main.ts`, before `Game.init`:

```ts title="main.ts"
import "@drincs/pixi-vn-rigby2d";
import { Game } from "@drincs/pixi-vn";

Game.init(body, {
    // ...
});
```

## Related

- `SKILL.md` — using the component.
- `pixi-vn` (core skill set, its `setup.md`) — `Game.init` and the rest of the boot sequence.
