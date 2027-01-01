import { describe, expect, it } from "vitest";
import { birthDateError, isUniversityAge, relationshipOptions } from "@/lib/familyRules";

describe("قواعد تاريخ الميلاد", () => {
  const now = new Date("2026-12-31T12:00:00");
  it("يقبل أي تاريخ ماضٍ دون سنة محددة", () => {
    expect(birthDateError("1920-01-01", now)).toBeNull();
    expect(birthDateError("2026-01-01", now)).toBeNull();
    expect(birthDateError("2026-12-31", now)).toBeNull();
  });
  it("يرفض المستقبل فقط", () => {
    expect(birthDateError("2027-01-01", now)).toContain("المستقبل");
  });
});

describe("قواعد الأفراد", () => {
  it("الطالب الجامعي أكبر من 17 وحتى 30", () => {
    const now = new Date("2026-12-31T12:00:00");
    expect(isUniversityAge("2008-12-31", now)).toBe(true);
    expect(isUniversityAge("2009-01-01", now)).toBe(false);
    expect(isUniversityAge("1996-01-01", now)).toBe(true);
    expect(isUniversityAge("1995-12-31", now)).toBe(false);
  });
  it("صلة القرابة تناسب الجنس", () => {
    expect(relationshipOptions("male").map((x) => x.v)).toEqual(["son", "husband", "father", "other"]);
    expect(relationshipOptions("female").map((x) => x.v)).toEqual(["daughter", "wife", "mother", "other"]);
  });
});
