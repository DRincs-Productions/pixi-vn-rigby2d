import { createRigbyHandler, parseShowRigbyTail } from "@/ink";
import { logger } from "@/utils/log-utility";
import { canvas } from "@drincs/pixi-vn";
import { transitions } from "@drincs/pixi-vn/canvas";
import { HashtagCommands } from "@drincs/pixi-vn-ink";
import { executeEntranceTransition } from "@drincs/pixi-vn-json/actions";
import type { PixiVNJsonLabelStep } from "@drincs/pixi-vn-json/schema";
import { Rigby } from "@drincs/pixi-vn-rigby2d";
import { Assets } from "@drincs/pixi-vn/pixi.js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("@drincs/pixi-vn-rigby2d", () => {
    const Rigby = vi.fn(function (this: Record<string, unknown>, options: Record<string, unknown>) {
        Object.assign(this, options);
    });
    return { Rigby };
});

vi.mock("@drincs/pixi-vn/pixi.js", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@drincs/pixi-vn/pixi.js")>()),
    Assets: { load: vi.fn(async () => undefined) },
}));

vi.mock("@drincs/pixi-vn-json/actions", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@drincs/pixi-vn-json/actions")>();
    return {
        ...actual,
        executeEntranceTransition: vi.fn(async () => ["ticker-id"]),
    };
});

vi.mock("@drincs/pixi-vn/canvas", () => ({
    transitions: {
        removeWithDissolve: vi.fn(() => ["ticker-dissolve"]),
        removeWithFade: vi.fn(() => ["ticker-fade"]),
        moveOut: vi.fn(() => ["ticker-moveout"]),
        zoomOut: vi.fn(() => ["ticker-zoomout"]),
        pushOut: vi.fn(() => ["ticker-pushout"]),
    },
}));

const { moveOut, pushOut, removeWithDissolve, removeWithFade, zoomOut } = transitions;

const step = {} as unknown as PixiVNJsonLabelStep;

afterEach(() => {
    HashtagCommands.clear();
    vi.restoreAllMocks();
});

beforeEach(() => {
    vi.clearAllMocks();
});

describe("parseShowRigbyTail", () => {
    test("no transition: the whole tail is props", () => {
        expect(parseShowRigbyTail(["atlas", "heroAtlas"])).toEqual({
            propsList: ["atlas", "heroAtlas"],
            transitionType: undefined,
            transitionPropsList: [],
        });
    });

    test("recognizes an entrance transition and its own props", () => {
        expect(parseShowRigbyTail(["atlas", "heroAtlas", "with", "dissolve", "duration", "1"])).toEqual({
            propsList: ["atlas", "heroAtlas"],
            transitionType: "dissolve",
            transitionPropsList: ["duration", "1"],
        });
    });

    test("drops the 'with' tail but ignores an unsupported (exit-only) transition type", () => {
        expect(
            parseShowRigbyTail(["atlas", "heroAtlas", "with", "moveout", "duration", "1"]),
        ).toEqual({
            propsList: ["atlas", "heroAtlas"],
            transitionType: undefined,
            transitionPropsList: [],
        });
    });
});

describe("createRigbyHandler", () => {
    test("registers 'Show rigby'", () => {
        createRigbyHandler();
        const names = HashtagCommands.info().map((o) => o.name);
        expect(names).toContain("Show rigby");
    });

    test("validation accepts an alias with skeleton/atlas props", () => {
        createRigbyHandler();
        const opts = HashtagCommands.info().find((o) => o.name === "Show rigby");
        const validation = opts?.validation as { safeParse: (v: unknown) => { success: boolean } };
        expect(
            validation.safeParse([
                "show",
                "rigby",
                "hero",
                "skeleton",
                "heroSkeleton",
                "atlas",
                "heroAtlas",
            ]).success,
        ).toBe(true);
    });

    test("registers a keySchemas section for the props position and each entrance transition", () => {
        createRigbyHandler();
        const opts = HashtagCommands.info().find((o) => o.name === "Show rigby");
        expect(Object.keys(opts?.keySchemas ?? {})).toEqual(
            expect.arrayContaining(["with", "dissolve", "fade", "movein", "zoomin", "pushin", "3"]),
        );
        const propsSchema = (opts?.keySchemas as Record<string, { required?: string[] }>)?.[3];
        expect(propsSchema?.required).toContain("atlas");
        expect(propsSchema?.required).toContain("skeleton");
    });

    test("the props position schema also describes the optional 'animation' prop", () => {
        createRigbyHandler();
        const opts = HashtagCommands.info().find((o) => o.name === "Show rigby");
        const propsSchema = (
            opts?.keySchemas as Record<string, { properties?: Record<string, unknown> }>
        )?.[3];
        expect(propsSchema?.properties?.animation).toEqual({ type: "string" });
    });
});

describe("createRigbyHandler: running '# show rigby' through HashtagCommands.run", () => {
    beforeEach(() => {
        createRigbyHandler();
        
        vi.spyOn(canvas, "add").mockImplementation(() => undefined as never);
    });

    test("alias is just the canvas key; skeleton/atlas come from props, no transition -> canvas.add", async () => {
        await HashtagCommands.run(
            "show rigby hero skeleton heroSkeleton atlas heroAtlas",
            step,
            {} as never,
        );

        expect(Assets.load).toHaveBeenCalledWith(["heroSkeleton", "heroAtlas"]);
        expect(Rigby).toHaveBeenCalledWith({ skeleton: "heroSkeleton", atlas: "heroAtlas" });

        expect(canvas.add).toHaveBeenCalledTimes(1);
        const [aliasArg, rigbyArg] = vi.mocked(canvas.add).mock.calls[0];
        expect(aliasArg).toBe("hero");
        expect(rigbyArg).toMatchObject({ skeleton: "heroSkeleton", atlas: "heroAtlas" });
        expect(executeEntranceTransition).not.toHaveBeenCalled();
    });

    test("forwards extra key/value props to the Rigby constructor", async () => {
        await HashtagCommands.run(
            "show rigby hero skeleton heroSkeleton atlas heroAtlas xAlign 0.5 yAlign 1 skin alt animation walk",
            step,
            {} as never,
        );

        expect(Rigby).toHaveBeenCalledWith({
            skeleton: "heroSkeleton",
            atlas: "heroAtlas",
            xAlign: 0.5,
            yAlign: 1,
            skin: "alt",
            animation: "walk",
        });
    });

    test("with a supported entrance transition: executeEntranceTransition runs instead of canvas.add", async () => {
        await HashtagCommands.run(
            "show rigby hero skeleton heroSkeleton atlas heroAtlas with dissolve duration 1",
            step,
            {} as never,
        );

        expect(executeEntranceTransition).toHaveBeenCalledTimes(1);
        const [alias, rigbyArg, type, transitionProps] = vi.mocked(executeEntranceTransition).mock
            .calls[0];
        expect(alias).toBe("hero");
        expect(rigbyArg).toMatchObject({ skeleton: "heroSkeleton", atlas: "heroAtlas" });
        expect(type).toBe("dissolve");
        expect(transitionProps).toEqual({ duration: 1 });
        expect(canvas.add).not.toHaveBeenCalled();
    });

    test("an unsupported (exit-only) transition type falls back to a plain canvas.add", async () => {
        await HashtagCommands.run(
            "show rigby hero skeleton heroSkeleton atlas heroAtlas with moveout duration 1",
            step,
            {} as never,
        );

        expect(executeEntranceTransition).not.toHaveBeenCalled();
        expect(canvas.add).toHaveBeenCalledTimes(1);
    });

    test("missing atlas prop: logs an error and never loads assets or constructs a Rigby", async () => {
        const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

        await HashtagCommands.run(
            "show rigby hero skeleton heroSkeleton xAlign 0.5",
            step,
            {} as never,
        );

        expect(errorSpy).toHaveBeenCalled();
        expect(Assets.load).not.toHaveBeenCalled();
        expect(Rigby).not.toHaveBeenCalled();
        expect(canvas.add).not.toHaveBeenCalled();
    });

    test("missing skeleton prop: logs an error and never loads assets or constructs a Rigby", async () => {
        const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

        await HashtagCommands.run("show rigby hero atlas heroAtlas", step, {} as never);

        expect(errorSpy).toHaveBeenCalled();
        expect(Assets.load).not.toHaveBeenCalled();
        expect(Rigby).not.toHaveBeenCalled();
        expect(canvas.add).not.toHaveBeenCalled();
    });

    test("a malformed command (missing alias) is left unhandled", async () => {
        const result = await HashtagCommands.run("show rigby", step, {} as never);

        expect(result).toBeUndefined();
        expect(Rigby).not.toHaveBeenCalled();
        expect(Assets.load).not.toHaveBeenCalled();
    });
});

describe("createRigbyHandler: 'Edit rigby'", () => {
    test("registers 'Edit rigby' with a keySchemas section for the props position", () => {
        createRigbyHandler();
        const opts = HashtagCommands.info().find((o) => o.name === "Edit rigby");
        expect(opts).toBeDefined();
        expect((opts?.keySchemas as Record<string, unknown> | undefined)?.[3]).toBeDefined();
    });

    describe("running '# edit rigby' through HashtagCommands.run", () => {
        let fakeRigby: Record<string, unknown>;

        beforeEach(() => {
            createRigbyHandler();
            fakeRigby = { alpha: 1, x: 0 };
            vi.spyOn(canvas, "find").mockImplementation(() => fakeRigby as never);
        });

        test("applies key/value props onto the found canvas element", async () => {
            await HashtagCommands.run("edit rigby hero alpha 0.5 x 100", step, {} as never);

            expect(canvas.find).toHaveBeenCalledWith("hero");
            expect(fakeRigby).toMatchObject({ alpha: 0.5, x: 100 });
        });

        test("no props: leaves the element untouched", async () => {
            await HashtagCommands.run("edit rigby hero", step, {} as never);

            expect(fakeRigby).toEqual({ alpha: 1, x: 0 });
        });

        test("alias not found: logs an error instead of throwing", async () => {
            vi.mocked(canvas.find).mockReturnValue(undefined);
            const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

            await expect(
                HashtagCommands.run("edit rigby missing alpha 0.5", step, {} as never),
            ).resolves.toBeUndefined();

            expect(errorSpy).toHaveBeenCalled();
        });
    });
});

describe("createRigbyHandler: 'Remove rigby'", () => {
    test("registers 'Remove rigby' with keySchemas for 'with' and each exit transition", () => {
        createRigbyHandler();
        const opts = HashtagCommands.info().find((o) => o.name === "Remove rigby");
        expect(Object.keys(opts?.keySchemas ?? {})).toEqual(
            expect.arrayContaining(["with", "dissolve", "fade", "moveout", "zoomout", "pushout"]),
        );
    });

    describe("running '# remove rigby' through HashtagCommands.run", () => {
        let fakeRigby: Record<string, unknown>;

        beforeEach(() => {
            createRigbyHandler();
            fakeRigby = {};
            vi.spyOn(canvas, "find").mockImplementation(() => fakeRigby as never);
            vi.spyOn(canvas, "remove").mockImplementation(() => undefined as never);
        });

        test("no transition: canvas.remove is called with the alias", async () => {
            await HashtagCommands.run("remove rigby hero", step, {} as never);

            expect(canvas.remove).toHaveBeenCalledWith("hero");
            expect(removeWithDissolve).not.toHaveBeenCalled();
        });

        test("with 'dissolve': removeWithDissolve runs instead of canvas.remove", async () => {
            await HashtagCommands.run("remove rigby hero with dissolve duration 1", step, {} as never);

            expect(removeWithDissolve).toHaveBeenCalledWith("hero", { duration: 1 });
            expect(canvas.remove).not.toHaveBeenCalled();
        });

        test.each([
            ["moveout", () => moveOut],
            ["zoomout", () => zoomOut],
            ["pushout", () => pushOut],
        ] as const)("with '%s': the matching exit transition runs", async (type, getFn) => {
            await HashtagCommands.run(`remove rigby hero with ${type} duration 1`, step, {} as never);

            expect(getFn()).toHaveBeenCalledWith("hero", { duration: 1 });
            expect(canvas.remove).not.toHaveBeenCalled();
        });

        test("with an unsupported (entrance-only) transition type: falls back to canvas.remove", async () => {
            await HashtagCommands.run("remove rigby hero with movein duration 1", step, {} as never);

            expect(canvas.remove).toHaveBeenCalledWith("hero");
            expect(removeWithDissolve).not.toHaveBeenCalled();
            expect(moveOut).not.toHaveBeenCalled();
        });

        test("alias not found: logs an error and never calls canvas.remove", async () => {
            vi.mocked(canvas.find).mockReturnValue(undefined);
            const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

            await HashtagCommands.run("remove rigby missing", step, {} as never);

            expect(errorSpy).toHaveBeenCalled();
            expect(canvas.remove).not.toHaveBeenCalled();
        });
    });
});

function createFakeRigby() {
    return {
        setSkin: vi.fn(),
        clearTrack: vi.fn(),
        clearTracks: vi.fn(),
        addAnimation: vi.fn(),
        setAnimation: vi.fn(),
    };
}

describe("createRigbyHandler: 'Change skin on rigby'", () => {
    let fakeRigby: ReturnType<typeof createFakeRigby>;

    beforeEach(() => {
        createRigbyHandler();
        fakeRigby = createFakeRigby();
        vi.spyOn(canvas, "find").mockImplementation(() => fakeRigby as never);
    });

    test("registers 'Change skin on rigby'", () => {
        const names = HashtagCommands.info().map((o) => o.name);
        expect(names).toContain("Change skin on rigby");
    });

    test("calls rigby.setSkin with the given skin name", async () => {
        await HashtagCommands.run("change skin goblin on rigby hero", step, {} as never);

        expect(canvas.find).toHaveBeenCalledWith("hero");
        expect(fakeRigby.setSkin).toHaveBeenCalledWith("goblin");
    });

    test("alias not found: logs an error instead of throwing", async () => {
        vi.mocked(canvas.find).mockReturnValue(undefined);
        const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

        await expect(
            HashtagCommands.run("change skin goblin on rigby missing", step, {} as never),
        ).resolves.toBeUndefined();

        expect(errorSpy).toHaveBeenCalled();
    });
});

describe("createRigbyHandler: 'Clear tracks on rigby'", () => {
    let fakeRigby: ReturnType<typeof createFakeRigby>;

    beforeEach(() => {
        createRigbyHandler();
        fakeRigby = createFakeRigby();
        vi.spyOn(canvas, "find").mockImplementation(() => fakeRigby as never);
    });

    test("registers 'Clear tracks on rigby'", () => {
        const names = HashtagCommands.info().map((o) => o.name);
        expect(names).toContain("Clear tracks on rigby");
    });

    test("calls rigby.clearTracks", async () => {
        await HashtagCommands.run("clear tracks on rigby hero", step, {} as never);

        expect(fakeRigby.clearTracks).toHaveBeenCalled();
    });

    test("alias not found: logs an error instead of throwing", async () => {
        vi.mocked(canvas.find).mockReturnValue(undefined);
        const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

        await HashtagCommands.run("clear tracks on rigby missing", step, {} as never);

        expect(errorSpy).toHaveBeenCalled();
        expect(fakeRigby.clearTracks).not.toHaveBeenCalled();
    });
});

describe("createRigbyHandler: 'Play animation on rigby'", () => {
    let fakeRigby: ReturnType<typeof createFakeRigby>;

    beforeEach(() => {
        createRigbyHandler();
        fakeRigby = createFakeRigby();
        vi.spyOn(canvas, "find").mockImplementation(() => fakeRigby as never);
    });

    test("registers 'Play animation on rigby' with a keySchemas section for the options position", () => {
        const opts = HashtagCommands.info().find((o) => o.name === "Play animation on rigby");
        expect((opts?.keySchemas as Record<string, unknown> | undefined)?.[5]).toBeDefined();
    });

    test("calls rigby.addAnimation with no options when none are given", async () => {
        await HashtagCommands.run("play walk on rigby hero", step, {} as never);

        expect(fakeRigby.addAnimation).toHaveBeenCalledWith("walk", {});
    });

    test("forwards key/value options to rigby.addAnimation", async () => {
        await HashtagCommands.run(
            "play walk on rigby hero loop true trackIndex 1 delay 0.5",
            step,
            {} as never,
        );

        expect(fakeRigby.addAnimation).toHaveBeenCalledWith("walk", {
            loop: true,
            trackIndex: 1,
            delay: 0.5,
        });
    });

    test("set animation forwards options to rigby.setAnimation", async () => {
        await HashtagCommands.run("set animation walk on rigby hero loop true mix 0.2", step, {} as never);

        expect(fakeRigby.setAnimation).toHaveBeenCalledWith("walk", { loop: true, mix: 0.2 });
    });

    test("clear track calls rigby.clearTrack with the index", async () => {
        await HashtagCommands.run("clear track 2 on rigby hero", step, {} as never);

        expect(fakeRigby.clearTrack).toHaveBeenCalledWith(2);
    });

    test("alias not found: logs an error instead of throwing", async () => {
        vi.mocked(canvas.find).mockReturnValue(undefined);
        const errorSpy = vi.spyOn(logger, "error").mockImplementation(() => {});

        await HashtagCommands.run("play walk on rigby missing", step, {} as never);

        expect(errorSpy).toHaveBeenCalled();
        expect(fakeRigby.addAnimation).not.toHaveBeenCalled();
    });
});

