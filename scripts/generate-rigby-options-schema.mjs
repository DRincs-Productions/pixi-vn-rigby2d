#!/usr/bin/env node
/**
 * Generates the JSON Schema used by `createRigbyHandler`'s `# show rigby` `keySchemas` (its
 * numeric position key, see `src/ink/rigbyHandler.ts`) from `RigbyOptions`
 * (src/interfaces/RigbyOptions.ts), via `@drincs/pixi-vn-json`'s own generic
 * TypeScript-interface-to-JSON-Schema generator (`schema-generator.mjs`) — the same generator
 * `@drincs/pixi-vn-json` itself uses to produce `entranceTransitionKeySchemas`.
 *
 * `RigbyOptions` is generated via the depth-capped "external" path (no `interfaceDir` passed):
 * since it `extends Omit<RigbyFromOptions, ...>, Omit<ContainerOptions, ...>`, the generator's
 * AST-only "local" path can't resolve `Omit<>` (it's a recognized builtin that collapses straight
 * to `{}`, so an `extends Omit<...>` clause would contribute nothing) — but the type checker's
 * fully-resolved `ts.Type`, used by the "external" path, already flattens `extends`/`Omit`/
 * intersections correctly, so every inherited property (`skeleton`, `atlas`, the `ContainerOptions`
 * fields, ...) comes through.
 *
 * Run via `npm run generate-rigby-options-schema`; re-run whenever `RigbyOptions` (or the
 * `@drincs/pixi-vn`/`@esotericsoftware/rigby-pixi-v8` types it derives from) changes.
 */

import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateJsonSchema } from "@drincs/pixi-vn-json/schema-generator";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

const rigbyOptionsFile = join(rootDir, "src", "interfaces", "RigbyOptions.ts");

const { schemas, definitions } = generateJsonSchema({
    rootFiles: [rigbyOptionsFile],
    rootTypeNames: ["RigbyOptions"],
    tsconfigPath: join(rootDir, "tsconfig.json"),
});

/** Must be self-contained (it's used standalone as one JSON Schema by any validator). */
function toStandaloneSchema(rootSchema) {
    if (rootSchema.$ref) {
        const key = rootSchema.$ref.replace("#/definitions/", "");
        const { [key]: own, ...rest } = definitions;
        const usedRefs = JSON.stringify(own).match(/#\/definitions\/[A-Za-z0-9_]+/g) ?? [];
        if (usedRefs.length === 0) return own;
        const neededDefinitions = Object.fromEntries(
            usedRefs
                .map((ref) => ref.replace("#/definitions/", ""))
                .filter((k) => k in rest)
                .map((k) => [k, rest[k]]),
        );
        return Object.keys(neededDefinitions).length > 0
            ? { ...own, definitions: neededDefinitions }
            : own;
    }
    return rootSchema;
}

const rigbyOptionsSchema = toStandaloneSchema(schemas.RigbyOptions);

const outPath = join(rootDir, "src", "ink", "rigby-options-schema.generated.ts");
const banner = `/**
 * GENERATED FILE — do not edit by hand.
 * Produced by \`scripts/generate-rigby-options-schema.mjs\` from \`RigbyOptions\`
 * (src/interfaces/RigbyOptions.ts). Re-run that script (see its header comment) to refresh this
 * file after that interface (or the types it derives from) changes.
 */

/**
 * JSON Schema (usable as \`@drincs/pixi-vn-ink\`'s \`HashtagHandlerOptions.keySchemas\` values, or
 * with any other JSON Schema validator) for \`RigbyOptions\`.
 */
export const rigbyOptionsSchema: object = `;

writeFileSync(outPath, `${banner}${JSON.stringify(rigbyOptionsSchema, null, 4)};\n`);

console.log(`Generated: ${outPath}`);
