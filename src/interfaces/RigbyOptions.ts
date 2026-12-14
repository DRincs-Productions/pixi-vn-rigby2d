import type { ContainerOptions } from "@drincs/pixi-vn";
import type { RigbySkeletonOptions } from "@drincs/pixi-vn-rigby2d/core";

export default interface RigbyOptions
    extends Omit<RigbySkeletonOptions, "ticker" | "label" | "skin">,
        Omit<ContainerOptions, "scale" | "label"> {
    /**
     * Asset alias (or URL) of the skeleton file (`.skel` or `.json`). It must have been loaded with
     * `Assets.load` (or {@link Rigby.load}, a shortcut for it), together with `atlas`, before the
     * component is created.
     */
    skeleton: string;
    /** Asset alias (or URL) of the `.atlas` file. Its pages are loaded from the atlas's folder. */
    atlas: string;
    /** The skin to use (`null`: the default skin). */
    skin?: string | null;
    /** The container's label. */
    label?: string;
    /** Scale of the skeleton (a number applies to both axes). */
    scale?: ContainerOptions["scale"];
}
