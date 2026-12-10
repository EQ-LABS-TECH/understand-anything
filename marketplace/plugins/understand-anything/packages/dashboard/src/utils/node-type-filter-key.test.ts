import { describe, expect, it } from "vitest";
import { createNodeTypeFilterKey } from "./node-type-filter-key";

describe("createNodeTypeFilterKey", () => {
  it("changes when the CODE filter is toggled so Overview can refit its layers", () => {
    const enabled = createNodeTypeFilterKey({ code: true, config: true, docs: true });
    const disabled = createNodeTypeFilterKey({ code: false, config: true, docs: true });

    expect(disabled).not.toBe(enabled);
  });

  it("is stable regardless of object property order", () => {
    expect(createNodeTypeFilterKey({ code: false, docs: true }))
      .toBe(createNodeTypeFilterKey({ docs: true, code: false }));
  });
});
