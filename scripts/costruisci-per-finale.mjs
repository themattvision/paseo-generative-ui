#!/usr/bin/env node
// Impacchetta il disegnatore dei blocchi per l'app Paseo Finale, che lo tiene dentro di sé invece di prenderlo dal
// plugin installato sul computer. La sorgente resta una sola: questo repo. Uso, dopo ogni modifica a client/ o shared/:
//   node scripts/costruisci-per-finale.mjs [cartella di paseo-finale]
import { build } from "esbuild";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = path.resolve(process.argv[2] ?? path.join(root, "..", "paseo-finale"));
const folder = path.join(app, "packages/app/src/finale/intelligent-ui");
if (!existsSync(folder)) {
  console.error(`costruisci-per-finale: cartella non trovata: ${folder}`);
  process.exit(1);
}

// Moduli che l'app ha già. I due dell'SDK che dipendono dall'app passano dai suoi.
const EXTERNAL = {
  "@getpaseo/plugin": "@getpaseo/plugin",
  "@getpaseo/plugin/client": "./ospite",
  "@getpaseo/plugin/client/ui": "@/plugins/react-native/ui",
  "@tanstack/react-query": "@tanstack/react-query",
  react: "react",
  "react/jsx-runtime": "react/jsx-runtime",
  "react-native": "react-native",
  zod: "zod",
};

// Due file: il disegnatore, e la lettura dei messaggi dei pulsanti (senza React, la usa chi prepara la chat).
const ENTRIES = { "motore.generated.js": "client/finale-native.tsx", "azione.generated.js": "shared/action.ts" };

for (const [name, source] of Object.entries(ENTRIES)) {
  const result = await build({
    entryPoints: [path.join(root, source)],
    bundle: true,
    format: "esm",
    jsx: "automatic",
    platform: "neutral",
    mainFields: ["module", "main"],
    target: "es2020",
    treeShaking: true,
    legalComments: "none",
    minifySyntax: true,
    minifyWhitespace: true,
    write: false,
    plugins: [{
      name: "moduli-dell-app",
      setup(pack) {
        pack.onResolve({ filter: /^[^./]/ }, ({ path: name }) => (EXTERNAL[name] ? { path: EXTERNAL[name], external: true } : undefined));
      },
    }],
  });
  const header = "/* eslint-disable */\n// GENERATO da paseo-generative-ui/scripts/costruisci-per-finale.mjs: non modificare a mano.\n";
  const output = header + result.outputFiles[0].text;
  const target = path.join(folder, name);
  const same = existsSync(target) && readFileSync(target, "utf8") === output;
  if (!same) writeFileSync(target, output);
  console.log(`costruisci-per-finale: ${same ? "già aggiornato" : "scritto"}, ${(output.length / 1024).toFixed(0)} KB, ${target}`);
}
