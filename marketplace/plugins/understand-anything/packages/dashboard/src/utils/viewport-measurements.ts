export interface NodeMeasurementSnapshot {
  id: string;
  width: number;
  height: number;
  x: number;
  y: number;
}

/** Returns true only when every current node has the same measured geometry in consecutive frames. */
export function areNodeMeasurementsStable(
  previous: readonly NodeMeasurementSnapshot[] | null,
  current: readonly NodeMeasurementSnapshot[] | null,
): boolean {
  if (!previous || !current || previous.length === 0 || previous.length !== current.length) {
    return false;
  }

  return current.every((measurement, index) => {
    const prior = previous[index];
    return prior.id === measurement.id
      && prior.width === measurement.width
      && prior.height === measurement.height
      && prior.x === measurement.x
      && prior.y === measurement.y;
  });
}
