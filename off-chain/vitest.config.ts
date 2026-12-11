import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Run sequentially when targeting a live devnet (INDEXER_URL set) so multiple
    // integration files do not contend on the single Yaci DevKit node or spike memory.
    fileParallelism: !(process.env.INDEXER_URL ?? "").trim(),
  },
});
