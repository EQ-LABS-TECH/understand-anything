import { describe, expect, it } from "vitest";
import { createLayoutRunGuard } from "./layout-run";

describe("createLayoutRunGuard", () => {
  it("keeps the active run current until cleanup cancels it", () => {
    const run = createLayoutRunGuard();

    expect(run.isCurrent()).toBe(true);
    run.cancel();
    expect(run.isCurrent()).toBe(false);
  });

  it("prevents a stale asynchronous result from publishing after a newer run starts", async () => {
    let resolveFirst!: (value: string) => void;
    let resolveSecond!: (value: string) => void;
    const firstResult = new Promise<string>((resolve) => {
      resolveFirst = resolve;
    });
    const secondResult = new Promise<string>((resolve) => {
      resolveSecond = resolve;
    });
    const published: string[] = [];

    const firstRun = createLayoutRunGuard();
    const firstCompletion = firstResult.then((value) => {
      if (firstRun.isCurrent()) published.push(value);
    });

    firstRun.cancel();
    const secondRun = createLayoutRunGuard();
    const secondCompletion = secondResult.then((value) => {
      if (secondRun.isCurrent()) published.push(value);
    });

    resolveSecond("new layout");
    await secondCompletion;
    resolveFirst("stale layout");
    await firstCompletion;

    expect(published).toEqual(["new layout"]);
  });

  it("does not suppress a newer run when an older run completes late", async () => {
    let resolveOld!: () => void;
    let resolveCurrent!: () => void;
    const oldResult = new Promise<void>((resolve) => {
      resolveOld = resolve;
    });
    const currentResult = new Promise<void>((resolve) => {
      resolveCurrent = resolve;
    });
    const published: string[] = [];

    const oldRun = createLayoutRunGuard();
    const oldCompletion = oldResult.then(() => {
      if (oldRun.isCurrent()) published.push("old");
    });
    oldRun.cancel();

    const currentRun = createLayoutRunGuard();
    const currentCompletion = currentResult.then(() => {
      if (currentRun.isCurrent()) published.push("current");
    });

    resolveOld();
    await oldCompletion;
    resolveCurrent();
    await currentCompletion;

    expect(published).toEqual(["current"]);
  });
});
