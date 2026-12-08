import fs from "node:fs";
import path from "node:path";

/**
 * Materialize a published generation using the exact graph serialization
 * covered by its manifest checksum.
 */
export function writeRemoteGenerationSnapshot(dataDir, generation) {
  const generationDir = path.join(dataDir, "generations", generation.manifest.generationId);
  fs.mkdirSync(generationDir, { recursive: true });
  fs.writeFileSync(
    path.join(generationDir, "knowledge-graph.json"),
    JSON.stringify(generation.graph, null, 2) + "\n",
    "utf8",
  );
  fs.writeFileSync(
    path.join(generationDir, "manifest.json"),
    JSON.stringify(generation.manifest, null, 2),
    "utf8",
  );
}
