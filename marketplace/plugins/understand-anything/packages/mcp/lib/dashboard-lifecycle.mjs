import { spawn as nodeSpawn } from "node:child_process";
import fs from "node:fs";

const DEFAULT_MAX_DASHBOARDS = 5;
const DEFAULT_MAX_REMOTE_ROOTS = 5;

export function createDashboardLifecycle({
  spawn = nodeSpawn,
  fsApi = fs,
  timeoutMs = 15_000,
  maxDashboards = DEFAULT_MAX_DASHBOARDS,
  maxRemoteRoots = DEFAULT_MAX_REMOTE_ROOTS,
} = {}) {
  const dashboards = new Map();
  const starting = new Map();
  const viewers = new Set();
  const remoteRoots = new Map();
  const rootInitializations = new Map();
  let closing = false;
  let closePromise;

  function touch(map, key, value) {
    map.delete(key);
    map.set(key, value);
  }

  function removeDashboard(key, child) {
    if (!child || dashboards.get(key)?.child === child) dashboards.delete(key);
  }

  function closeChild(child) {
    if (!child || child.exitCode !== null || child.killed) return;
    try { child.kill(); } catch { /* best effort */ }
  }

  function closeDashboardsForRoot(root) {
    for (const [key, session] of dashboards) {
      if (session.root === root) {
        dashboards.delete(key);
        closeChild(session.child);
      }
    }
    for (const [key, promise] of starting) {
      if (key.startsWith(`${root}::`)) {
        starting.delete(key);
        void promise.catch(() => {});
      }
    }
  }

  function removeRemoteRoot(key) {
    const root = remoteRoots.get(key);
    if (!root) return false;
    remoteRoots.delete(key);
    closeDashboardsForRoot(root);
    try { fsApi.rmSync(root, { recursive: true, force: true }); } catch { /* best effort */ }
    return true;
  }

  function registerRemoteRoot(key, root) {
    if (closing) {
      try { fsApi.rmSync(root, { recursive: true, force: true }); } catch { /* best effort */ }
      throw new Error("MCP dashboard lifecycle is closing");
    }
    touch(remoteRoots, key, root);
    while (remoteRoots.size > maxRemoteRoots) {
      const oldestKey = remoteRoots.keys().next().value;
      removeRemoteRoot(oldestKey);
    }
  }

  async function getOrCreateRemoteRoot(key, createRoot) {
    if (closing) throw new Error("MCP dashboard lifecycle is closing");
    const existing = remoteRoots.get(key);
    if (existing) {
      touch(remoteRoots, key, existing);
      return existing;
    }
    const pending = rootInitializations.get(key);
    if (pending) return pending;
    const initialization = Promise.resolve().then(createRoot).then((root) => {
      rootInitializations.delete(key);
      registerRemoteRoot(key, root);
      return root;
    }, (error) => {
      rootInitializations.delete(key);
      throw error;
    });
    rootInitializations.set(key, initialization);
    return initialization;
  }

  function startDashboard(root, port, viewerBin) {
    if (closing) return Promise.reject(new Error("MCP dashboard lifecycle is closing"));
    const key = `${root}::${port ?? "auto"}`;
    const existing = dashboards.get(key);
    if (existing && existing.child.exitCode === null && !existing.child.killed) {
      touch(dashboards, key, existing);
      return Promise.resolve(existing.url);
    }
    const pending = starting.get(key);
    if (pending) return pending;

    const initialization = new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [viewerBin, root, "--port", String(port ?? 0), "--no-open"], {
        stdio: ["ignore", "pipe", "pipe"],
      });
      viewers.add(child);
      let stdout = "";
      let stderr = "";
      let settled = false;
      const finishError = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      };
      const timer = setTimeout(() => {
        finishError(new Error(
          `Dashboard did not report a URL within ${timeoutMs / 1000}s.` +
          (stderr.trim() ? `\nViewer stderr:\n${stderr.trim()}` : ""),
        ));
        closeChild(child);
      }, timeoutMs);

      child.stdout.on("data", (chunk) => {
        if (settled) return;
        if (closing) {
          finishError(new Error("MCP dashboard lifecycle is closing"));
          closeChild(child);
          return;
        }
        stdout += chunk.toString();
        const match = stdout.match(/Dashboard URL:\s*(\S+)/);
        if (!match) return;
        settled = true;
        clearTimeout(timer);
        const session = { url: match[1], child, root };
        touch(dashboards, key, session);
        while (dashboards.size > maxDashboards) {
          const oldestKey = dashboards.keys().next().value;
          const oldest = dashboards.get(oldestKey);
          dashboards.delete(oldestKey);
          closeChild(oldest?.child);
        }
        resolve(match[1]);
      });
      child.stderr.on("data", (chunk) => {
        if (!settled) stderr += chunk.toString();
      });
      child.on("error", (error) => {
        finishError(error);
      });
      child.on("close", (code, signal) => {
        viewers.delete(child);
        removeDashboard(key, child);
        if (!settled) {
          finishError(new Error(
            `Viewer closed (code ${code}, signal ${signal ?? "none"}) before reporting a URL.` +
            (stderr.trim() ? `\nViewer stderr:\n${stderr.trim()}` : "") +
            (stdout.trim() ? `\nViewer stdout:\n${stdout.trim()}` : ""),
          ));
        }
      });
    }).finally(() => starting.delete(key));
    starting.set(key, initialization);
    return initialization;
  }

  function closeAll() {
    if (closePromise) return closePromise;
    closing = true;
    closePromise = (async () => {
    for (const child of viewers) closeChild(child);
    dashboards.clear();
    starting.clear();
    rootInitializations.clear();
    const roots = [...remoteRoots.values()];
    remoteRoots.clear();
    for (const root of roots) {
      try { fsApi.rmSync(root, { recursive: true, force: true }); } catch { /* best effort */ }
    }
    const children = [...viewers];
    await Promise.all(children.map((child) => new Promise((resolve) => {
      if (child.exitCode !== null) { viewers.delete(child); resolve(); return; }
      const timer = setTimeout(() => { viewers.delete(child); resolve(); }, 1_000);
      child.once("close", () => { clearTimeout(timer); viewers.delete(child); resolve(); });
    })));
    })();
    return closePromise;
  }

  return {
    startDashboard,
    getOrCreateRemoteRoot,
    registerRemoteRoot,
    removeRemoteRoot,
    removeDashboardRoot: closeDashboardsForRoot,
    closeAll,
    get dashboardCount() { return dashboards.size + starting.size; },
    get remoteRootCount() { return remoteRoots.size; },
    get viewerCount() { return viewers.size; },
  };
}
