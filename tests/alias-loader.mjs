import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const srcRoot = path.resolve(process.cwd(), "src");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const candidateBase = path.join(srcRoot, specifier.slice(2));
      for (const ext of [".ts", ".tsx", ".js", ".mjs", ""]) {
        const full = candidateBase + ext;
        if (existsSync(full)) {
          return nextResolve(pathToFileURL(full).href, context);
        }
      }
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
      const candidateBase = path.resolve(parentDir, specifier);
      if (!existsSync(candidateBase)) {
        for (const ext of [".ts", ".tsx"]) {
          const full = candidateBase + ext;
          if (existsSync(full)) {
            return nextResolve(pathToFileURL(full).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
