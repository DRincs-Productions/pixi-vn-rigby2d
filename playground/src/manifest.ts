import type { AssetsManifest } from "@drincs/pixi-vn/pixi.js";

/** One bundle per example: the skeleton and the atlas, loaded with `Assets.loadBundle`. */
export const manifest: AssetsManifest = {
    bundles: [
        {
            name: "mecha",
            assets: [
                { alias: "mecha-skeleton", src: "/mecha/mecha.json" },
                { alias: "mecha-atlas", src: "/mecha/mecha.atlas" },
            ],
        },
        {
            name: "nila",
            assets: [
                { alias: "nila-skeleton", src: "/nila/nila.skel" },
                { alias: "nila-atlas", src: "/nila/nila.atlas" },
            ],
        },
    ],
};
