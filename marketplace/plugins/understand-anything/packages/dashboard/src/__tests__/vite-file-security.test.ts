import fs from "node:fs";
import {
  createServer,
  request as httpRequest,
  type Server,
} from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDataEndpointsMiddleware } from "../../vite.config";

let server: Server | undefined;
let root: string;
let originalGraphDir: string | undefined;

function writeProjectFile(relativePath: string, contents: string): void {
  const filePath = path.join(root, ...relativePath.split("/"));
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, contents, "utf8");
}

function fixtureGraph(filePath: string) {
  return {
    version: "1.0.0",
    project: {
      name: "fixture",
      languages: ["typescript"],
      frameworks: [],
      description: "Fixture",
      analyzedAt: "2026-12-27T00:00:00.000Z",
      gitCommitHash: "a".repeat(40),
    },
    nodes: [{
      id: "file:src/a.ts",
      type: "file",
      name: "a.ts",
      filePath,
      summary: "source",
      tags: [],
      complexity: "simple",
    }],
    edges: [],
    layers: [],
    tour: [],
  };
}

async function startServer(token: string): Promise<string> {
  const middleware = createDataEndpointsMiddleware(token);
  server = createServer((req, res) => middleware(req, res, () => {
    res.statusCode = 404;
    res.end();
  }));
  await new Promise<void>((resolve, reject) => {
    server!.once("error", reject);
    server!.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Missing test server address");
  return `http://127.0.0.1:${address.port}`;
}

function requestJson(base: string, requestPath: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const request = httpRequest(`${base}${requestPath}`, { agent: false }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => resolve({
        status: response.statusCode ?? 0,
        body: Buffer.concat(chunks).toString("utf8"),
      }));
    });
    request.once("error", reject);
    request.end();
  });
}

beforeEach(() => {
  originalGraphDir = process.env.GRAPH_DIR;
  root = fs.mkdtempSync(path.join(os.tmpdir(), "ua-dashboard-file-security-"));
  process.env.GRAPH_DIR = root;
  fs.mkdirSync(path.join(root, ".ua"), { recursive: true });
  writeProjectFile("src/a.ts", "export const a = 1;\n");
  writeProjectFile(".ua/knowledge-graph.json", JSON.stringify(fixtureGraph("src/a.ts")));
});

afterEach(async () => {
  if (server) {
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = undefined;
  }
  if (originalGraphDir === undefined) delete process.env.GRAPH_DIR;
  else process.env.GRAPH_DIR = originalGraphDir;
  fs.rmSync(root, { recursive: true, force: true });
});

describe("dashboard file path security", () => {
  it("sanitises sibling-prefix absolute paths in graph JSON", async () => {
    const sibling = `${root}-backup/private/config.ts`;
    fs.writeFileSync(
      path.join(root, ".ua", "knowledge-graph.json"),
      JSON.stringify(fixtureGraph(sibling)),
    );
    const base = await startServer("test-token");
    const response = await requestJson(base, "/knowledge-graph.json?token=test-token");
    expect(response.status).toBe(200);
    expect(JSON.parse(response.body).nodes[0].filePath).toBe("config.ts");
    expect(response.body).not.toContain("-backup/private");
  });

  it("rejects a source file replaced by an external symlink", async (context) => {
    const external = path.join(path.dirname(root), `${path.basename(root)}-secret.ts`);
    fs.writeFileSync(external, "PRIVATE OUTSIDE CONTENT");
    try {
      fs.rmSync(path.join(root, "src", "a.ts"), { force: true });
      try {
        fs.symlinkSync(external, path.join(root, "src", "a.ts"), "file");
      } catch {
        context.skip();
        return;
      }
      const base = await startServer("test-token");
      const response = await requestJson(
        base,
        "/file-content.json?token=test-token&path=src%2Fa.ts",
      );
      expect(response.status).toBe(404);
      expect(response.body).not.toContain("PRIVATE OUTSIDE CONTENT");
    } finally {
      fs.rmSync(external, { force: true });
    }
  });

  it("rejects a parent directory replaced by an external symlink", async (context) => {
    const externalDir = path.join(path.dirname(root), `${path.basename(root)}-external`);
    fs.mkdirSync(externalDir, { recursive: true });
    fs.writeFileSync(path.join(externalDir, "a.ts"), "PRIVATE PARENT CONTENT");
    try {
      fs.rmSync(path.join(root, "src"), { recursive: true, force: true });
      try {
        fs.symlinkSync(externalDir, path.join(root, "src"), "dir");
      } catch {
        context.skip();
        return;
      }
      const base = await startServer("test-token");
      const response = await requestJson(
        base,
        "/file-content.json?token=test-token&path=src%2Fa.ts",
      );
      expect(response.status).toBe(404);
      expect(response.body).not.toContain("PRIVATE PARENT CONTENT");
    } finally {
      fs.rmSync(externalDir, { recursive: true, force: true });
    }
  });
});
