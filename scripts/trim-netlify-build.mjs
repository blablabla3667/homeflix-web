import { rm } from "node:fs/promises";
import { resolve } from "node:path";

const projectRoot = resolve(process.cwd());
const buildRoot = resolve(projectRoot, ".next");

// These directories are local compiler/dev artifacts. Netlify's Next runtime
// only needs the production server, static assets, manifests and traces.
for (const relativePath of [".next/cache", ".next/dev", ".next/diagnostics"]) {
  await rm(resolve(projectRoot, relativePath), { recursive: true, force: true });
}

console.log(`Trimmed Netlify build at ${buildRoot}`);
