import { rigbyOptionsSchema } from "@/ink/rigby-options-schema.generated";
import { logger } from "@/utils/log-utility";
import { canvas } from "@drincs/pixi-vn";
import { HashtagCommands } from "@drincs/pixi-vn-ink";
import {
    containerMemorySchema,
    ENTRANCE_TRANSITION_TYPES,
    entranceTransitionKeySchemas,
    type EntranceTransitionType,
    executeEntranceTransition,
} from "@drincs/pixi-vn-json/actions";
import { Rigby } from "@drincs/pixi-vn-rigby2d";
import type { RigbyOptions } from "@drincs/pixi-vn-rigby2d";
import { transitions } from "@drincs/pixi-vn/canvas";
import { Assets } from "@drincs/pixi-vn/pixi.js";
import { z } from "zod";

/**
 * The transition types used to remove a canvas element **out** (as opposed to
 * `dissolve`/`fade`/`movein`/`zoomin`/`pushin`, used only to bring one in). Mirrors
 * `@drincs/pixi-vn-json/actions`' own `ENTRANCE_TRANSITION_TYPES`, but for `# remove rigby`.
 */
const EXIT_TRANSITION_TYPES = ["dissolve", "fade", "moveout", "zoomout", "pushout"] as const;
type ExitTransitionType = (typeof EXIT_TRANSITION_TYPES)[number];

/**
 * Runs an exit transition on a canvas element, mirroring `@drincs/pixi-vn-json/actions`'
 * `executeEntranceTransition` but for removal — `@drincs/pixi-vn-json` doesn't (yet) expose an
 * equivalent helper for the exit direction, so this dispatches straight to `@drincs/pixi-vn/canvas`.
 */
function executeExitTransition(
    alias: string,
    transitionType: ExitTransitionType,
    props?: object,
): string[] | undefined {
    switch (transitionType) {
        case "dissolve":
            return transitions.removeWithDissolve(alias, props);
        case "fade":
            return transitions.removeWithFade(alias, props);
        case "moveout":
            return transitions.moveOut(alias, props);
        case "zoomout":
            return transitions.zoomOut(alias, props);
        case "pushout":
            return transitions.pushOut(alias, props);
    }
}

/** Mirrors {@link Rigby.addAnimation}'s own inline options type. */
const addAnimationOptionsSchema = {
    type: "object",
    properties: {
        loop: { type: "boolean" },
        mix: { type: "number" },
        delay: { type: "number" },
        trackIndex: { type: "number" },
        completeOnContinue: { type: "boolean" },
    },
    additionalProperties: false,
};

const setAnimationOptionsSchema = {
    type: "object",
    properties: {
        loop: { type: "boolean" },
        mix: { type: "number" },
        trackIndex: { type: "number" },
        completeOnContinue: { type: "boolean" },
    },
    additionalProperties: false,
};

type SetAnimationOptions = Parameters<Rigby["setAnimation"]>[1];
type AddAnimationOptions = Parameters<Rigby["addAnimation"]>[1];

/**
 * Splits the tail (everything after `<alias>`) of a `# show rigby` command into its free-form
 * construction props and an optional entrance transition.
 */
export function parseShowRigbyTail(tail: string[]): {
    propsList: string[];
    transitionType?: EntranceTransitionType;
    transitionPropsList: string[];
} {
    let propsList = tail;
    let transitionType: EntranceTransitionType | undefined;
    let transitionPropsList: string[] = [];
    const withIndex = propsList.indexOf("with");
    if (withIndex !== -1 && propsList.length > withIndex + 1) {
        const rawType = propsList[withIndex + 1];
        if ((ENTRANCE_TRANSITION_TYPES as readonly string[]).includes(rawType)) {
            transitionType = rawType as EntranceTransitionType;
            transitionPropsList = propsList.slice(withIndex + 2);
        }
        propsList = propsList.slice(0, withIndex);
    }

    return { propsList, transitionType, transitionPropsList };
}

/**
 * Registers the `# show rigby` Ink hashtag command, letting Ink scripts show a {@link Rigby}
 * canvas element the same way `@drincs/pixi-vn-ink`'s built-in `# show image` shows an
 * `ImageSprite`: `<alias>` is just the canvas key (like every other `# show ...` command), and
 * `skeleton`/`atlas` are required among the free-form `<key> <value>` construction props
 * (forwarded to {@link RigbyOptions}). An optional entrance transition can run the element in.
 *
 * Call this once, near the start of your app (alongside e.g. `addBaseHashtagCommands`), before any
 * Ink content is parsed.
 *
 * @example
 * ```ink
 * # show rigby hero skeleton heroSkeleton atlas heroAtlas xAlign 0.5 yAlign 1 with dissolve duration 1
 * ```
 */
export function createRigbyHandler(): void {
    HashtagCommands.add(
        async (list, _props, convertListStringToObj) => {
            const alias = list[2];
            const { propsList, transitionType, transitionPropsList } = parseShowRigbyTail(
                list.slice(3),
            );

            let props: Record<string, unknown> = {};
            if (propsList.length > 0) {
                try {
                    props = convertListStringToObj(propsList) as Record<string, unknown>;
                } catch (e) {
                    logger.error(`Failed to parse props for "show rigby ${alias}"`, e);
                    return true;
                }
            }
            const { skeleton, atlas, ...rest } = props;
            if (typeof skeleton !== "string" || typeof atlas !== "string") {
                logger.error(
                    `"show rigby ${alias}" requires "skeleton" and "atlas" props with the skeleton/atlas asset aliases, e.g. "skeleton heroSkeleton atlas heroAtlas"`,
                );
                return true;
            }

            await Assets.load([skeleton, atlas]);
            const rigby = new Rigby({
                ...(rest as Partial<RigbyOptions>),
                skeleton,
                atlas,
            });

            if (transitionType) {
                let transitionProps: object | undefined;
                if (transitionPropsList.length > 0) {
                    try {
                        transitionProps = convertListStringToObj(transitionPropsList);
                    } catch (e) {
                        logger.error(
                            `Failed to parse transition props for "show rigby ${alias}"`,
                            e,
                        );
                    }
                }
                await executeEntranceTransition(alias, rigby, transitionType, transitionProps);
            } else {
                canvas.add(alias, rigby);
            }
            return true;
        },
        {
            name: "Show rigby",
            description: `Shows a Rigby canvas element with key/value construction properties (forwarded to \`RigbyOptions\`) and an optional entrance transition. \`<alias>\` is just the canvas key; \`skeleton\` and \`atlas\` (asset aliases) are both required among the key/value properties, e.g. "skeleton heroSkeleton atlas heroAtlas".

\`\`\`ink
# show rigby <alias> [<key> <value> …] [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout [<key> <value> …]]
\`\`\``,
            validation: z
                .tuple([z.literal("show"), z.literal("rigby"), z.string()])
                .rest(z.string()),
            keySchemas: {
                with: {},
                ...entranceTransitionKeySchemas,
                3: rigbyOptionsSchema,
            },
        },
    );

    function runEditRigby(
        alias: string,
        tail: string[],
        convertListStringToObj: (listParm: string[]) => object,
    ): boolean {
        const rigby = canvas.find<Rigby>(alias);
        if (!rigby) {
            logger.error(`"edit rigby ${alias}": no Rigby canvas element found with this alias`);
            return true;
        }
        if (tail.length === 0) {
            return true;
        }
        try {
            const props = convertListStringToObj(tail);
            Object.assign(rigby, props);
        } catch (e) {
            logger.error(`Failed to parse props for "edit rigby ${alias}"`, e);
        }
        return true;
    }

    HashtagCommands.add(
        (list, _props, convertListStringToObj) =>
            runEditRigby(list[2], list.slice(3), convertListStringToObj),
        {
            name: "Edit rigby",
            description: `Edits the properties of a Rigby canvas element identified by its alias, using key/value properties (e.g. alpha, tint, x, y, visible, xAlign, ...).

\`\`\`ink
# edit rigby <alias> [<key> <value> …]
\`\`\``,
            validation: z
                .tuple([z.literal("edit"), z.literal("rigby"), z.string()])
                .rest(z.string()),
            keySchemas: {
                3: containerMemorySchema,
            },
        },
    );

    function runRemoveRigby(
        alias: string,
        tail: string[],
        convertListStringToObj: (listParm: string[]) => object,
    ): boolean {
        const rigby = canvas.find<Rigby>(alias);
        if (!rigby) {
            logger.error(`"remove rigby ${alias}": no Rigby canvas element found with this alias`);
            return true;
        }

        let transitionType: ExitTransitionType | undefined;
        let transitionPropsList: string[] = [];
        const withIndex = tail.indexOf("with");
        if (withIndex !== -1 && tail.length > withIndex + 1) {
            const rawType = tail[withIndex + 1];
            if ((EXIT_TRANSITION_TYPES as readonly string[]).includes(rawType)) {
                transitionType = rawType as ExitTransitionType;
                transitionPropsList = tail.slice(withIndex + 2);
            }
        }

        if (transitionType) {
            let transitionProps: object | undefined;
            if (transitionPropsList.length > 0) {
                try {
                    transitionProps = convertListStringToObj(transitionPropsList);
                } catch (e) {
                    logger.error(`Failed to parse transition props for "remove rigby ${alias}"`, e);
                }
            }
            executeExitTransition(alias, transitionType, transitionProps);
        } else {
            canvas.remove(alias);
        }
        return true;
    }

    HashtagCommands.add(
        (list, _props, convertListStringToObj) =>
            runRemoveRigby(list[2], list.slice(3), convertListStringToObj),
        {
            name: "Remove rigby",
            description: `Removes a Rigby canvas element with an optional exit transition.

\`\`\`ink
# remove rigby <alias> [with dissolve|fade|movein|moveout|zoomin|zoomout|pushin|pushout [<key> <value> …]]
\`\`\``,
            validation: z
                .tuple([z.literal("remove"), z.literal("rigby"), z.string()])
                .rest(z.string()),
            keySchemas: {
                with: {},
                dissolve: entranceTransitionKeySchemas.dissolve,
                fade: entranceTransitionKeySchemas.fade,
                moveout: entranceTransitionKeySchemas.movein,
                zoomout: entranceTransitionKeySchemas.zoomin,
                pushout: entranceTransitionKeySchemas.pushin,
            },
        },
    );

    function findRigbyOrLogError(commandLabel: string, alias: string): Rigby | undefined {
        const rigby = canvas.find<Rigby>(alias);
        if (!rigby) {
            logger.error(`"${commandLabel}": no Rigby canvas element found with alias "${alias}"`);
        }
        return rigby;
    }

    HashtagCommands.add(
        (list) => {
            const skinName = list[2];
            const alias = list[5];
            const rigby = findRigbyOrLogError(`change skin ${skinName} on rigby ${alias}`, alias);
            rigby?.setSkin(skinName);
            return true;
        },
        {
            name: "Change skin on rigby",
            description: `Sets the active skin on a Rigby canvas element identified by its alias.

\`\`\`ink
# change skin <skinName> on rigby <alias>
\`\`\``,
            validation: z.tuple([
                z.literal("change"),
                z.literal("skin"),
                z.string(),
                z.literal("on"),
                z.literal("rigby"),
                z.string(),
            ]),
        },
    );

    HashtagCommands.add(
        (list) => {
            const alias = list[4];
            const rigby = findRigbyOrLogError(`clear tracks on rigby ${alias}`, alias);
            rigby?.clearTracks();
            return true;
        },
        {
            name: "Clear tracks on rigby",
            description: `Clears every animation track on a Rigby canvas element identified by its alias, stopping any running sequences and leaving the skeleton in its current pose.

\`\`\`ink
# clear tracks on rigby <alias>
\`\`\``,
            validation: z.tuple([
                z.literal("clear"),
                z.literal("tracks"),
                z.literal("on"),
                z.literal("rigby"),
                z.string(),
            ]),
        },
    );

    HashtagCommands.add(
        (list, _props, convertListStringToObj) => {
            const animationName = list[1];
            const alias = list[4];
            const rigby = findRigbyOrLogError(`play ${animationName} on rigby ${alias}`, alias);
            if (!rigby) {
                return true;
            }
            const tail = list.slice(5);
            let options: AddAnimationOptions = {};
            if (tail.length > 0) {
                try {
                    options = convertListStringToObj(tail) as AddAnimationOptions;
                } catch (e) {
                    logger.error(
                        `Failed to parse options for "play ${animationName} on rigby ${alias}"`,
                        e,
                    );
                    return true;
                }
            }
            rigby.addAnimation(animationName, options);
            return true;
        },
        {
            name: "Play animation on rigby",
            description: `Queues an animation to play after the current one on a track, on a Rigby canvas element identified by its alias. Optional key/value properties: loop, mix, delay, trackIndex, completeOnContinue.

\`\`\`ink
# play <animationName> on rigby <alias> [<key> <value> …]
# play walk on rigby hero trackIndex 0 loop true
\`\`\``,
            validation: z
                .tuple([
                    z.literal("play"),
                    z.string(),
                    z.literal("on"),
                    z.literal("rigby"),
                    z.string(),
                ])
                .rest(z.string()),
            keySchemas: {
                5: addAnimationOptionsSchema,
            },
        },
    );

    HashtagCommands.add(
        (list, _props, convertListStringToObj) => {
            const animationName = list[2];
            const alias = list[5];
            const rigby = findRigbyOrLogError(
                `set animation ${animationName} on rigby ${alias}`,
                alias,
            );
            if (!rigby) {
                return true;
            }
            const tail = list.slice(6);
            let options: SetAnimationOptions = {};
            if (tail.length > 0) {
                try {
                    options = convertListStringToObj(tail) as SetAnimationOptions;
                } catch (e) {
                    logger.error(
                        `Failed to parse options for "set animation ${animationName} on rigby ${alias}"`,
                        e,
                    );
                    return true;
                }
            }
            rigby.setAnimation(animationName, options);
            return true;
        },
        {
            name: "Set animation on rigby",
            description: `Replaces the animation playing on a track of a Rigby canvas element immediately (use \`# play\` to queue it after the current one). Optional key/value properties: loop, mix, trackIndex, completeOnContinue.

\`\`\`ink
# set animation <animationName> on rigby <alias> [<key> <value> …]
\`\`\``,
            validation: z
                .tuple([
                    z.literal("set"),
                    z.literal("animation"),
                    z.string(),
                    z.literal("on"),
                    z.literal("rigby"),
                    z.string(),
                ])
                .rest(z.string()),
            keySchemas: {
                6: setAnimationOptionsSchema,
            },
        },
    );

    HashtagCommands.add(
        (list) => {
            const trackIndex = Number(list[2]);
            const alias = list[5];
            const rigby = findRigbyOrLogError(`clear track ${list[2]} on rigby ${alias}`, alias);
            if (rigby && Number.isInteger(trackIndex)) {
                rigby.clearTrack(trackIndex);
            } else if (rigby) {
                logger.error(
                    `"clear track ${list[2]} on rigby ${alias}": the track must be an integer`,
                );
            }
            return true;
        },
        {
            name: "Clear track on rigby",
            description: `Clears a single animation track of a Rigby canvas element, stopping its running sequence.

\`\`\`ink
# clear track <trackIndex> on rigby <alias>
\`\`\``,
            validation: z.tuple([
                z.literal("clear"),
                z.literal("track"),
                z.string(),
                z.literal("on"),
                z.literal("rigby"),
                z.string(),
            ]),
        },
    );
}
