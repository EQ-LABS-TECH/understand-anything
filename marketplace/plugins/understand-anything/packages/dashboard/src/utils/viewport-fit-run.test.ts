import { describe, expect, it } from "vitest";
import { createViewportFitRunController } from "./viewport-fit-run";

describe("createViewportFitRunController", () => {
  it("keeps only the newest viewport request current", () => {
    const controller = createViewportFitRunController();
    const first = controller.request();
    const second = controller.request();

    expect(controller.isCurrent(first)).toBe(false);
    expect(controller.isCurrent(second)).toBe(true);
  });

  it("allows a request to be consumed only once", () => {
    const controller = createViewportFitRunController();
    const request = controller.request();

    expect(controller.consume(request)).toBe(true);
    expect(controller.consume(request)).toBe(false);
  });

  it("does not consume a request superseded by a newer filter change", () => {
    const controller = createViewportFitRunController();
    const first = controller.request();
    const second = controller.request();

    expect(controller.consume(first)).toBe(false);
    expect(controller.consume(second)).toBe(true);
  });

  it("invalidates an in-flight request", () => {
    const controller = createViewportFitRunController();
    const request = controller.request();

    controller.invalidate();

    expect(controller.isCurrent(request)).toBe(false);
    expect(controller.consume(request)).toBe(false);
  });
});
