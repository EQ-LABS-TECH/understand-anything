import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDashboardLifecycle } from "../lib/dashboard-lifecycle.mjs";

function makeChild() {
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.exitCode = null;
  child.killed = false;
  child.kill = vi.fn(() => {
    child.killed = true;
    child.exitCode = 0;
    queueMicrotask(() => child.emit("close", 0, null));
    return true;
  });
  return child;
}

describe("MCP dashboard lifecycle", () => {
  const lifecycles = [];
  afterEach(async () => {
    await Promise.all(lifecycles.splice(0).map((lifecycle) => lifecycle.closeAll()));
  });

  it("deduplicates concurrent starts for the same root and port", async () => {
    const child = makeChild();
    const spawn = vi.fn(() => child);
    const lifecycle = createDashboardLifecycle({ spawn });
    lifecycles.push(lifecycle);

    const first = lifecycle.startDashboard("/project", undefined, "/viewer.mjs");
    const second = lifecycle.startDashboard("/project", undefined, "/viewer.mjs");
    expect(spawn).toHaveBeenCalledTimes(1);
    child.stdout.write("Dashboard URL: http://127.0.0.1:4000/?token=abc\n");
    await expect(Promise.all([first, second])).resolves.toEqual([
      "http://127.0.0.1:4000/?token=abc",
      "http://127.0.0.1:4000/?token=abc",
    ]);
  });

  it("releases a child after spawn failure and rejects the startup", async () => {
    const child = makeChild();
    const lifecycle = createDashboardLifecycle({ spawn: () => child });
    lifecycles.push(lifecycle);
    const startup = lifecycle.startDashboard("/project", undefined, "/missing-viewer.mjs");
    const failure = new Error("spawn failed");
    child.emit("error", failure);
    child.emit("close", -2, null);
    await expect(startup).rejects.toBe(failure);
    expect(lifecycle.viewerCount).toBe(0);
    expect(lifecycle.dashboardCount).toBe(0);
  });

  it("removes a running session when its process closes", async () => {
    const child = makeChild();
    const lifecycle = createDashboardLifecycle({ spawn: () => child });
    lifecycles.push(lifecycle);
    const startup = lifecycle.startDashboard("/project", undefined, "/viewer.mjs");
    child.stdout.write("Dashboard URL: http://127.0.0.1:4000/\n");
    await startup;
    child.exitCode = 0;
    child.emit("close", 0, null);
    expect(lifecycle.viewerCount).toBe(0);
    expect(lifecycle.dashboardCount).toBe(0);
  });

  it("bounds dashboard sessions and evicts the least recently used process", async () => {
    const children = [];
    const lifecycle = createDashboardLifecycle({
      spawn: () => { const child = makeChild(); children.push(child); return child; },
      maxDashboards: 2,
    });
    lifecycles.push(lifecycle);
    for (const root of ["/one", "/two", "/three"]) {
      const pending = lifecycle.startDashboard(root, undefined, "/viewer.mjs");
      children.at(-1).stdout.write(`Dashboard URL: http://127.0.0.1/${root.slice(1)}\n`);
      await pending;
    }
    expect(lifecycle.dashboardCount).toBe(2);
    expect(children[0].kill).toHaveBeenCalledOnce();
    expect(lifecycle.viewerCount).toBe(2);
  });

  it("bounds remote snapshots and removes evicted directories", async () => {
    const fsApi = { rmSync: vi.fn() };
    const lifecycle = createDashboardLifecycle({ fsApi, maxRemoteRoots: 2 });
    lifecycles.push(lifecycle);
    lifecycle.registerRemoteRoot("one", "/tmp/one");
    lifecycle.registerRemoteRoot("two", "/tmp/two");
    lifecycle.registerRemoteRoot("three", "/tmp/three");
    expect(lifecycle.remoteRootCount).toBe(2);
    expect(fsApi.rmSync).toHaveBeenCalledWith("/tmp/one", { recursive: true, force: true });
  });

  it("shares concurrent remote-root initialization", async () => {
    const lifecycle = createDashboardLifecycle();
    lifecycles.push(lifecycle);
    let calls = 0;
    const createRoot = async () => { calls += 1; await Promise.resolve(); return "/tmp/shared"; };
    const roots = await Promise.all([
      lifecycle.getOrCreateRemoteRoot("repo::main::gen", createRoot),
      lifecycle.getOrCreateRemoteRoot("repo::main::gen", createRoot),
    ]);
    expect(calls).toBe(1);
    expect(roots).toEqual(["/tmp/shared", "/tmp/shared"]);
    expect(lifecycle.remoteRootCount).toBe(1);
  });

  it("cleans all tracked resources during shutdown", async () => {
    const child = makeChild();
    const fsApi = { rmSync: vi.fn() };
    const lifecycle = createDashboardLifecycle({ spawn: () => child, fsApi });
    lifecycles.push(lifecycle);
    const pending = lifecycle.startDashboard("/project", undefined, "/viewer.mjs");
    child.stdout.write("Dashboard URL: http://127.0.0.1:4000/\n");
    await pending;
    lifecycle.registerRemoteRoot("remote", "/tmp/remote");
    await lifecycle.closeAll();
    expect(child.kill).toHaveBeenCalledOnce();
    expect(fsApi.rmSync).toHaveBeenCalledWith("/tmp/remote", { recursive: true, force: true });
    expect(lifecycle.viewerCount).toBe(0);
    expect(lifecycle.dashboardCount).toBe(0);
    expect(lifecycle.remoteRootCount).toBe(0);
  });
});
