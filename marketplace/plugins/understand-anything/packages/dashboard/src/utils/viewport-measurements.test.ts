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
