import { Rigby } from "@/components";
import { canvas, RegisteredCanvasComponents } from "@drincs/pixi-vn";
import { Assets, Rectangle, Texture } from "@drincs/pixi-vn/pixi.js";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { rigbyTestData } from "./fixtures/tiny";

beforeAll(async () => {
    await rigbyTestData();
});

const options = { skeleton: "tiny.json", atlas: "tiny.atlas" } as const;

describe("Rigby", () => {
    test("requires the assets to be loaded before construction", () => {
        expect(() => new Rigby({ skeleton: "missing.json", atlas: "missing.atlas" })).toThrow(
            /not loaded/,
        );
    });

    test("works with Assets.load and manifest aliases, without Rigby.load", async () => {
        Assets.addBundle("hero", [
            { alias: "heroSkeleton", src: "assets/hero.json" },
            { alias: "heroAtlas", src: "assets/hero.atlas" },
        ]);
        await Assets.loadBundle("hero");
        const rigby = new Rigby({ skeleton: "heroSkeleton", atlas: "heroAtlas", autoUpdate: false });
        expect(rigby.animationNames).toEqual(["idle", "wave"]);
    });

    test("plays the initial animation and reports its length", () => {
        const rigby = new Rigby({ ...options, animation: "idle", autoUpdate: false });
        expect(rigby.animationNames).toEqual(["idle", "wave"]);
        expect(rigby.animationDuration("wave")).toBe(2);
        expect(rigby.animationDuration("nope")).toBeNull();
        expect(rigby.state.tracks[0]?.name).toBe("idle");
    });

    test("setAnimation warns and returns null for an unknown animation", () => {
        const rigby = new Rigby({ ...options, autoUpdate: false });
        expect(rigby.setAnimation("nope")).toBeNull();
        expect(rigby.addAnimation("nope")).toBeNull();
    });

    test("clearTrack and clearTracks stop animations", () => {
        const rigby = new Rigby({ ...options, autoUpdate: false });
        rigby.setAnimation("idle", { trackIndex: 0, loop: true });
        rigby.setAnimation("wave", { trackIndex: 1 });
        rigby.clearTrack(1);
        expect(rigby.state.tracks[1]).toBeUndefined();
        rigby.clearTracks();
        expect(rigby.state.tracks.every((t) => !t)).toBe(true);
    });

    test("memory round-trips tracks, queue, time and position", async () => {
        const rigby = new Rigby({ ...options, autoUpdate: false, x: 30, y: 40 });
        rigby.setAnimation("idle", { loop: true });
        rigby.addAnimation("wave", { loop: false });
        rigby.update(0.5);
        const memory = rigby.memory;
        expect(memory.tracks[0]).toMatchObject({
            name: "idle",
            looping: true,
            queue: [{ name: "wave" }],
        });
        expect(memory.tracks[0]?.time).toBeCloseTo(0.5);

        const copy = new Rigby({ ...options, autoUpdate: false });
        await copy.setMemory(JSON.parse(JSON.stringify(memory)));
        expect(copy.x).toBe(30);
        expect(copy.y).toBe(40);
        expect(copy.state.tracks[0]?.name).toBe("idle");
        expect(copy.state.tracks[0]?.queue[0]?.name).toBe("wave");
        expect(copy.state.tracks[0]?.time).toBeCloseTo(0.5);
    });

    test("is registered so the canvas can restore it from a save", () => {
        expect(RegisteredCanvasComponents.get("Rigby")).toBe(Rigby);
    });

    test("playSequence is exported in memory and stopped by clearTrack", () => {
        const rigby = new Rigby({ ...options, autoUpdate: false });
        const timeline = rigby.playSequence(
            [["idle", { duration: 0.5 }], ["wave", { delay: 0.25 }]],
            { trackIndex: 2 },
        );
        timeline.pause();
        expect(timeline.duration).toBe(2750);
        timeline.seek(100);
        expect(rigby.state.tracks[2]?.name).toBe("idle");
        timeline.seek(600);
        expect(rigby.state.tracks[2]?.name).toBe("idle");
        timeline.seek(800);
        expect(rigby.state.tracks[2]?.name).toBe("wave");
        expect(rigby.memory.sequenceTimelines[2]?.sequence).toHaveLength(2);
        rigby.clearTrack(2);
        expect(rigby.memory.sequenceTimelines[2]).toBeUndefined();
    });
});

test("fixture textures are PixiJS textures", () => {
    expect(Texture.WHITE).toBeDefined();
});

describe("Rigby align", () => {
    beforeEach(() => {
        vi.spyOn(canvas, "screen", "get").mockReturnValue(new Rectangle(0, 0, 1000, 800));
    });
    afterEach(() => {
        vi.restoreAllMocks();
    });

    test.each([
        ["no anchor, positive scale", undefined, 1],
        ["no anchor, negative scale", undefined, -1],
        ["anchor 0.5, positive scale", 0.5, 1],
        ["anchor 0.5, negative scale", 0.5, -1],
    ])("xAlign and yAlign read back what was set (%s)", (_name, anchor, scaleX) => {
        const rigby = new Rigby({ ...options, autoUpdate: false });
        expect(rigby.width).toBeGreaterThan(0);
        if (anchor !== undefined) rigby.anchor = anchor;
        rigby.scale.x = scaleX;
        rigby.xAlign = 0.3;
        rigby.yAlign = 0.8;
        expect(rigby.xAlign).toBeCloseTo(0.3);
        expect(rigby.yAlign).toBeCloseTo(0.8);
        expect(rigby.align.x).toBeCloseTo(0.3);
        expect(rigby.align.y).toBeCloseTo(0.8);
    });
});
