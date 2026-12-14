import {
    Assets,
    DOMAdapter,
    ExtensionType,
    extensions,
    type LoaderParser,
    LoaderParserPriority,
    type Texture,
} from "@drincs/pixi-vn/pixi.js";

/** What `Assets.load` returns for a `.atlas` file: its text plus the already loaded page textures. */
export interface RigbyAtlasAsset {
    text: string;
    pages: Map<string, Texture>;
}

const isAtlasAsset = (v: unknown): v is RigbyAtlasAsset =>
    !!v && typeof v === "object" && "text" in v && "pages" in v;

/** Reads the page names (and their sampling options) from an atlas text. */
function atlasPages(text: string) {
    const lines = text.split(/\r?\n/);
    const pages: { name: string; nearest: boolean; pma: boolean }[] = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim() || /^\s/.test(line) || line.includes(":")) continue;
        if (!/^\s*size\s*:/.test(lines[i + 1] ?? "")) continue;
        let nearest = false;
        let pma = false;
        for (let j = i + 1; j < lines.length && lines[j].includes(":"); j++) {
            const [key, value = ""] = lines[j].split(":").map((s) => s.trim());
            if (key === "filter")
                nearest = (value.split(",").pop() ?? "").trim().toLowerCase().startsWith("nearest");
            if (key === "pma") pma = value === "true";
        }
        pages.push({ name: line.trim(), nearest, pma });
    }
    return pages;
}

const folderOf = (url: string) => url.slice(0, url.lastIndexOf("/") + 1);

/** Loads `.skel` files as raw bytes (`.json` skeletons are already handled by PixiJS). */
const skeletonLoader: LoaderParser<Uint8Array> = {
    extension: {
        type: ExtensionType.LoadParser,
        priority: LoaderParserPriority.Normal,
        name: "rigby-skeleton",
    },
    name: "rigby-skeleton",
    id: "rigby-skeleton",
    test: (url) => url.split(/[?#]/)[0].toLowerCase().endsWith(".skel"),
    async load(url) {
        const res = await DOMAdapter.get().fetch(url);
        if (!res.ok) throw new Error(`Rigby2D: could not load ${url} (${res.status})`);
        return new Uint8Array(await res.arrayBuffer());
    },
};

/** Loads `.atlas` files together with their page images (resolved relative to the atlas file). */
const atlasLoader: LoaderParser<RigbyAtlasAsset> = {
    extension: {
        type: ExtensionType.LoadParser,
        priority: LoaderParserPriority.Normal,
        name: "rigby-atlas",
    },
    name: "rigby-atlas",
    id: "rigby-atlas",
    test: (url) => url.split(/[?#]/)[0].toLowerCase().endsWith(".atlas"),
    async load(url) {
        const res = await DOMAdapter.get().fetch(url);
        if (!res.ok) throw new Error(`Rigby2D: could not load ${url} (${res.status})`);
        const text = await res.text();
        const base = new URL(
            folderOf(url) || "./",
            globalThis.location?.href ?? "http://localhost/",
        );
        const pages = new Map<string, Texture>();
        await Promise.all(
            atlasPages(text).map(async (page) => {
                const tex = await Assets.load<Texture>({
                    src: new URL(page.name, base).href,
                    data: {
                        alphaMode: page.pma ? "premultiplied-alpha" : "premultiply-alpha-on-upload",
                        scaleMode: page.nearest ? "nearest" : "linear",
                    },
                });
                pages.set(page.name, tex);
            }),
        );
        return { text, pages };
    },
};

let registered = false;
/** Registers the `.skel` / `.atlas` loaders with PixiJS `Assets` (idempotent, runs on import). */
export function registerRigbyLoaders() {
    if (registered) return;
    registered = true;
    extensions.add(skeletonLoader, atlasLoader);
}

/** The atlas asset for an alias or URL, if it was loaded with `Assets.load`. */
export function getAtlasAsset(key: string): RigbyAtlasAsset | undefined {
    const v = Assets.get(key);
    return isAtlasAsset(v) ? v : undefined;
}
