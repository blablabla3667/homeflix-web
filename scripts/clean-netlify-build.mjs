import { rm } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(process.cwd());
const generatedPaths = [
  ".next",
  ".next-netlify",
  ".netlify/functions-internal",
  ".netlify/edge-functions",
  ".netlify/static",
  ".netlify/cache",
];

for (const relativePath of generatedPaths) {
  await rm(resolve(projectRoot, relativePath), { recursive: true, force: true });
}

console.log("Cleaned Netlify-generated build output");
