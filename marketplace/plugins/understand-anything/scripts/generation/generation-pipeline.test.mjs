import { afterEach, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(scriptDirectory, "../..");
const generatorPath = join(scriptDirectory, "generate-graph.mjs");
const publisherPath = join(scriptDirectory, "publish-graph.mjs");

let projectRoot;

function runGit(args) {
  return execFileSync("git", args, {
    cwd: projectRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function createProject() {
  projectRoot = mkdtempSync(join(tmpdir(), "ua-generation-pipeline-"));
  mkdirSync(join(projectRoot, "src"), { recursive: true });
  writeFileSync(
    join(projectRoot, "src", "index.ts"),
    'import { greet } from "./greet";\nexport function main(): string { return greet("world"); }\n',
    "utf8",
  );
  writeFileSync(
    join(projectRoot, "src", "greet.ts"),
    'export function greet(name: string): string { return `hello ${name}`; }\n',
    "utf8",
  );

  runGit(["init", "-q", "-b", "main"]);
  runGit(["config", "core.autocrlf", "false"]);
  runGit(["config", "user.name", "Understand Anything Tests"]);
  runGit(["config", "user.email", "ua-tests@example.invalid"]);
  runGit(["add", "src"]);
  runGit(["commit", "-m", "test fixture"]);
  runGit(["remote", "add", "origin", "https://github.com/example/project.git"]);
  return runGit(["rev-parse", "HEAD"]);
}

function generateGraph(commitSha) {
  const graphPath = join(projectRoot, ".ua", "knowledge-graph.json");
  execFileSync(process.execPath, [
    generatorPath,
    "--project-root", projectRoot,
    "--output", graphPath,
    "--commit", commitSha,
    "--ref", "main",
  ], {
    cwd: pluginRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, GITHUB_REPOSITORY: "" },
  });
  return JSON.parse(readFileSync(graphPath, "utf8"));
}

let externalRoot;

afterEach(() => {
  if (projectRoot) rmSync(projectRoot, { recursive: true, force: true });
  if (externalRoot) rmSync(externalRoot, { recursive: true, force: true });
  projectRoot = undefined;
  externalRoot = undefined;
});

describe("graph generation pipeline", () => {
  it("generates and validates a structural graph for an arbitrary repository checkout", () => {
    const commitSha = createProject();
    const graph = generateGraph(commitSha);

    expect(graph.project.gitCommitHash).toBe(commitSha);
    expect(graph.nodes.some((node) => node.type === "file" && node.filePath === "src/index.ts")).toBe(true);
    expect(graph.nodes.some((node) => node.type === "function")).toBe(true);
    expect(graph.layers.length).toBeGreaterThan(0);
    expect(graph.tour.length).toBeGreaterThan(0);
  });

  it("publishes with canonical GitHub identity and incremental provenance", () => {
    const commitSha = createProject();
    const graph = generateGraph(commitSha);
    const output = execFileSync(process.execPath, [publisherPath], {
      cwd: pluginRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        GITHUB_REPOSITORY: "",
        GITHUB_EVENT_NAME: "manual",
        UA_REPOSITORY_ID: "",
        UA_PROJECT_ROOT: projectRoot,
        UA_GRAPH_PATH: ".ua/knowledge-graph.json",
        UA_SOURCE_REF: "main",
        UA_SOURCE_SHA: commitSha,
        UA_ANALYZER_COMMIT_SHA: "a".repeat(40),
        UA_GENERATION_RETENTION: "1",
        UA_ANALYSIS_MODE: "incremental",
        UA_ANALYSIS_STARTED_AT: "2026-12-06T00:00:00.000Z",
      },
    });
    const result = JSON.parse(output);
    const manifestPath = join(
      projectRoot,
      ".ua",
      "generations",
      result.manifest.generationId,
      "manifest.json",
    );
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

    expect(manifest.repository).toBe("example/project");
    expect(manifest.requestedRef).toBe("main");
    expect(manifest.commitSha).toBe(commitSha);
    expect(manifest.analyzerCommitSha).toBe("a".repeat(40));
    expect(manifest.schemaVersion).toBe(graph.version);
    expect(manifest.mode).toBe("incremental");
    expect(manifest.startedAt).toBe("2026-12-06T00:00:00.000Z");
    expect(manifest.trigger).toBe("manual");
    expect(manifest.status).toBe("success");

    const firstOverlayPath = join(projectRoot, ".ua", "diff-overlay.json");
    const firstOverlay = JSON.parse(readFileSync(firstOverlayPath, "utf8"));
    expect(firstOverlay.baseCommitSha).toBeNull();
    expect(firstOverlay.commitSha).toBe(commitSha);
    expect(firstOverlay.changedNodeIds).toEqual([]);

    writeFileSync(
      join(projectRoot, "src", "index.ts"),
      'import { greet } from "./greet";\nexport function main(): string { return greet("changed"); }\n',
      "utf8",
    );
    runGit(["add", "src/index.ts"]);
    runGit(["commit", "-m", "change source for diff test"]);
    const nextCommit = runGit(["rev-parse", "HEAD"]);
    generateGraph(nextCommit);
    execFileSync(process.execPath, [publisherPath], {
      cwd: pluginRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        GITHUB_REPOSITORY: "",
        GITHUB_EVENT_NAME: "manual",
        UA_REPOSITORY_ID: "",
        UA_PROJECT_ROOT: projectRoot,
        UA_GRAPH_PATH: ".ua/knowledge-graph.json",
        UA_SOURCE_REF: "main",
        UA_SOURCE_SHA: nextCommit,
        UA_ANALYSIS_MODE: "full",
        UA_ANALYSIS_STARTED_AT: "2026-12-06T00:00:00.000Z",
      },
    });

    const secondOverlay = JSON.parse(readFileSync(firstOverlayPath, "utf8"));
    expect(secondOverlay.baseCommitSha).toBe(commitSha);
    expect(secondOverlay.commitSha).toBe(nextCommit);
    expect(secondOverlay.changedFiles).toContain("src/index.ts");
    expect(secondOverlay.changedNodeIds.length).toBeGreaterThan(0);
    expect(
      readFileSync(
        join(projectRoot, ".ua", "generations", JSON.parse(readFileSync(join(projectRoot, ".ua", "latest.json"), "utf8")).generationId, "diff-overlay.json"),
        "utf8",
      ),
    ).toContain(nextCommit);
  }, 30_000);

  it("keeps deleted file nodes in the diff and marks surviving dependents as affected", () => {
    const commitSha = createProject();
    const firstGraph = generateGraph(commitSha);
    const sourceNode = firstGraph.nodes.find((node) => node.filePath === "src/index.ts");
    const deletedNode = firstGraph.nodes.find((node) => node.filePath === "src/greet.ts");
    expect(sourceNode).toBeDefined();
    expect(deletedNode).toBeDefined();
    expect(firstGraph.edges.some((edge) =>
      (edge.source === sourceNode.id && edge.target === deletedNode.id)
      || (edge.target === sourceNode.id && edge.source === deletedNode.id),
    )).toBe(true);
    execFileSync(process.execPath, [publisherPath], {
      cwd: pluginRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, GITHUB_REPOSITORY: "", GITHUB_EVENT_NAME: "manual",
        UA_REPOSITORY_ID: "", UA_PROJECT_ROOT: projectRoot, UA_GRAPH_PATH: ".ua/knowledge-graph.json",
        UA_SOURCE_REF: "main", UA_SOURCE_SHA: commitSha, UA_ANALYSIS_MODE: "full",
        UA_ANALYSIS_STARTED_AT: "2026-12-06T00:00:00.000Z" },
    });
    runGit(["rm", "src/greet.ts"]);
    runGit(["commit", "-m", "delete imported source for diff test"]);
    const nextCommit = runGit(["rev-parse", "HEAD"]);
    const nextGraph = generateGraph(nextCommit);
    expect(nextGraph.nodes.some((node) => node.id === sourceNode.id)).toBe(true);
    expect(nextGraph.nodes.some((node) => node.id === deletedNode.id)).toBe(false);
    execFileSync(process.execPath, [publisherPath], {
      cwd: pluginRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, GITHUB_REPOSITORY: "", GITHUB_EVENT_NAME: "manual",
        UA_REPOSITORY_ID: "", UA_PROJECT_ROOT: projectRoot, UA_GRAPH_PATH: ".ua/knowledge-graph.json",
        UA_SOURCE_REF: "main", UA_SOURCE_SHA: nextCommit, UA_ANALYSIS_MODE: "full",
        UA_ANALYSIS_STARTED_AT: "2026-12-06T00:01:00.000Z" },
    });
    const overlay = JSON.parse(readFileSync(join(projectRoot, ".ua", "diff-overlay.json"), "utf8"));
    expect(overlay.changedFiles).toContain("src/greet.ts");
    expect(overlay.changedNodeIds).toContain(deletedNode.id);
    expect(overlay.affectedNodeIds).toContain(sourceNode.id);
  }, 30_000);

  it("rejects invalid generation retention before publishing a generation", () => {
    const commitSha = createProject();
    generateGraph(commitSha);

    for (const retention of ["0", "-1", "", "invalid", "50garbage", "1.5", "9007199254740992"]) {
      let failure;
      try {
        execFileSync(process.execPath, [publisherPath], {
          cwd: pluginRoot,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
          env: {
            ...process.env,
            GITHUB_REPOSITORY: "",
            GITHUB_EVENT_NAME: "manual",
            UA_REPOSITORY_ID: "",
            UA_PROJECT_ROOT: projectRoot,
            UA_GRAPH_PATH: ".ua/knowledge-graph.json",
            UA_SOURCE_REF: "main",
            UA_SOURCE_SHA: commitSha,
            UA_GENERATION_RETENTION: retention,
          },
        });
      } catch (error) {
        failure = error;
      }
      expect(failure, `retention value ${JSON.stringify(retention)} should fail`).toBeDefined();
      expect(String(failure.stderr)).toContain("UA_GENERATION_RETENTION");
    }

    expect(existsSync(join(projectRoot, ".ua", "latest.json"))).toBe(false);
    expect(existsSync(join(projectRoot, ".ua", "generations"))).toBe(false);
  }, 30_000);

  it.each([".ua", ".understand-anything"])(
    "rejects a symlinked %s output root before writing outside the project",
    (dataDirName) => {
      const commitSha = createProject();
      externalRoot = mkdtempSync(join(tmpdir(), "ua-generation-external-"));
      symlinkSync(
        externalRoot,
        join(projectRoot, dataDirName),
        process.platform === "win32" ? "junction" : "dir",
      );
      const outputPath = join(projectRoot, dataDirName, "knowledge-graph.json");

      let failure;
      try {
        execFileSync(process.execPath, [
          generatorPath,
          "--project-root", projectRoot,
          "--output", outputPath,
          "--commit", commitSha,
          "--ref", "main",
        ], {
          cwd: pluginRoot,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
          env: { ...process.env, GITHUB_REPOSITORY: "" },
        });
      } catch (error) {
        failure = error;
      }
      expect(failure).toBeDefined();
      expect(String(failure.stderr)).toContain("symbolic links are not allowed");
      expect(existsSync(join(externalRoot, "knowledge-graph.json"))).toBe(false);
    },
  );

  it.skipIf(process.platform === "win32")("rejects a symlinked graph input before reading outside the project", () => {
    const commitSha = createProject();
    generateGraph(commitSha);
    externalRoot = mkdtempSync(join(tmpdir(), "ua-generation-external-"));
    const externalGraph = join(externalRoot, "graph.json");
    writeFileSync(externalGraph, "not-json", "utf8");
    const graphPath = join(projectRoot, ".ua", "knowledge-graph.json");
    rmSync(graphPath);
    symlinkSync(externalGraph, graphPath, "file");

    let failure;
    try {
      execFileSync(process.execPath, [publisherPath], {
        cwd: pluginRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          ...process.env,
          GITHUB_REPOSITORY: "",
          UA_PROJECT_ROOT: projectRoot,
          UA_GRAPH_PATH: ".ua/knowledge-graph.json",
          UA_SOURCE_REF: "main",
          UA_SOURCE_SHA: commitSha,
        },
      });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeDefined();
    expect(String(failure.stderr)).toContain("symbolic links are not allowed");
    expect(readFileSync(externalGraph, "utf8")).toBe("not-json");
  });

  it.skipIf(process.platform === "win32")("rejects a symlinked diff overlay destination", () => {
    const commitSha = createProject();
    generateGraph(commitSha);
    externalRoot = mkdtempSync(join(tmpdir(), "ua-generation-external-"));
    const externalOverlay = join(externalRoot, "diff-overlay.json");
    writeFileSync(externalOverlay, "preserve-external-content", "utf8");
    const overlayPath = join(projectRoot, ".ua", "diff-overlay.json");
    symlinkSync(externalOverlay, overlayPath, "file");

    let failure;
    try {
      execFileSync(process.execPath, [publisherPath], {
        cwd: pluginRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          ...process.env,
          GITHUB_REPOSITORY: "",
          UA_PROJECT_ROOT: projectRoot,
          UA_GRAPH_PATH: ".ua/knowledge-graph.json",
          UA_SOURCE_REF: "main",
          UA_SOURCE_SHA: commitSha,
        },
      });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeDefined();
    expect(String(failure.stderr)).toContain("symbolic links are not allowed");
    expect(existsSync(join(projectRoot, ".ua", "latest.json"))).toBe(false);
    expect(readFileSync(externalOverlay, "utf8")).toBe("preserve-external-content");
  });

});
