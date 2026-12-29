import { describe, expect, it } from "vitest";
import { getLocale, locales, resolveLocaleKey } from "../locales";

function keyShape(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => keyShape(item).map((key) => `${index}.${key}`));
  }
  if (value !== null && typeof value === "object") {
    return Object.keys(value as Record<string, unknown>)
      .sort()
      .flatMap((key) => keyShape((value as Record<string, unknown>)[key]).map((child) => `${key}.${child}`));
  }
  return [];
}

describe("resolveLocaleKey", () => {
  it("resolves Vietnamese codes and friendly names", () => {
    expect(resolveLocaleKey("vi")).toBe("vi");
    expect(resolveLocaleKey("vi-VN")).toBe("vi");
    expect(resolveLocaleKey("vi_vn")).toBe("vi");
    expect(resolveLocaleKey("vietnamese")).toBe("vi");
    expect(resolveLocaleKey("Vietnamese")).toBe("vi");
  });

  it("maps Hong Kong and Macau traditional Chinese to the Traditional Chinese catalog", () => {
    expect(resolveLocaleKey("zh-HK")).toBe("zh-TW");
    expect(resolveLocaleKey("zh_hk")).toBe("zh-TW");
    expect(resolveLocaleKey("zh-MO")).toBe("zh-TW");
  });

  it("falls back to English for unknown languages", () => {
    expect(resolveLocaleKey("xx")).toBe("en");
    expect(resolveLocaleKey(undefined)).toBe("en");
  });
});

describe("locales", () => {
  it("keeps every locale catalog in sync with the English key shape", () => {
    for (const [localeKey, locale] of Object.entries(locales)) {
      expect(keyShape(locale), localeKey).toEqual(keyShape(locales.en));
      expect(locale.onboarding.steps, localeKey).toHaveLength(locales.en.onboarding.steps.length);
    }
  });

  it("lists every locale in the record", () => {
    expect(Object.keys(locales).sort()).toEqual(["en", "ja", "ko", "ru", "vi", "zh", "zh-TW"]);
  });

  it("returns the Vietnamese locale via getLocale", () => {
    expect(getLocale("vi")).toBe(locales.vi);
  });
});
