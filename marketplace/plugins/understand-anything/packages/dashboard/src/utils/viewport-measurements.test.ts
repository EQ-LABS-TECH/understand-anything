import { describe, expect, it } from "vitest";
import { areNodeMeasurementsStable } from "./viewport-measurements";

const measurements = [
  { id: "a", width: 320, height: 180, x: 20, y: 40 },
  { id: "b", width: 320, height: 180, x: 20, y: 300 },
];

describe("areNodeMeasurementsStable", () => {
  it("accepts identical complete measurements from consecutive frames", () => {
    expect(areNodeMeasurementsStable(measurements, measurements)).toBe(true);
  });

  it("rejects the first measurement frame", () => {
    expect(areNodeMeasurementsStable(null, measurements)).toBe(false);
  });

  it("rejects a changed node size", () => {
    const changed = measurements.map((item) => ({ ...item }));
    changed[0].height = 420;
    expect(areNodeMeasurementsStable(measurements, changed)).toBe(false);
  });

  it("rejects a changed node position", () => {
    const changed = measurements.map((item) => ({ ...item }));
    changed[1].y = 420;
    expect(areNodeMeasurementsStable(measurements, changed)).toBe(false);
  });

  it("rejects a changed node set or ordering", () => {
    expect(areNodeMeasurementsStable(measurements, [measurements[1], measurements[0]])).toBe(false);
    expect(areNodeMeasurementsStable(measurements, measurements.slice(0, 1))).toBe(false);
  });
});


import { areViewportMeasurementsStable } from "./viewport-measurements";

describe("areViewportMeasurementsStable", () => {
  const viewport = { width: 1200, height: 800, left: 10, top: 20 };

  it("accepts identical non-empty viewport measurements", () => {
    expect(areViewportMeasurementsStable(viewport, viewport)).toBe(true);
  });

  it("rejects the first measurement", () => {
    expect(areViewportMeasurementsStable(null, viewport)).toBe(false);
  });

  it("rejects a viewport that is still resizing or moving", () => {
    expect(areViewportMeasurementsStable(viewport, { ...viewport, width: 900 })).toBe(false);
    expect(areViewportMeasurementsStable(viewport, { ...viewport, left: 0 })).toBe(false);
  });

  it("rejects an unavailable or zero-sized viewport", () => {
    expect(areViewportMeasurementsStable(viewport, null)).toBe(false);
    expect(areViewportMeasurementsStable(viewport, { ...viewport, height: 0 })).toBe(false);
  });
});
