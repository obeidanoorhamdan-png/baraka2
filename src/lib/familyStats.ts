import { ageParts, hasChronic, type Dataset } from "./excelExport";

export type AgeUnit = "years" | "months";

export const husbandIsMartyr = (app: any, head: any) =>
  !!head && head.gender === "female" && head.marital_status === "widowed" &&
  !!app?.has_martyr && ["husband", "زوج", "الزوج"].includes(String(app.martyr_relationship || "").trim());

export const isOrphanByRules = (member: any, app: any, head: any) =>
  husbandIsMartyr(app, head) && !member.is_head && ["son", "daughter"].includes(member.relationship) &&
  (ageParts(member.birth_date)?.years ?? 99) < 18;

export function peopleFromDataset(ds: Dataset) {
  const profiles = new Map(ds.profiles.map((p: any) => [p.id, p]));
  const people: any[] = [];
  ds.apps.forEach((app: any) => {
    const head: any = profiles.get(app.user_id);
    if (head) people.push({ ...head, application_id: app.id, is_head: true, relationship: "head", app, head });
    ds.members.filter((m: any) => m.application_id === app.id && !m.is_head).forEach((m: any) => {
      people.push({ ...m, app, head, orphan: isOrphanByRules(m, app, head) });
    });
  });
  return people;
}

export function detailedStats(ds: Dataset, limit = 18, unit: AgeUnit = "years") {
  const people = peopleFromDataset(ds);
  const heads = ds.apps.map((a: any) => ({ app: a, head: ds.profiles.find((p: any) => p.id === a.user_id) })).filter((x) => x.head);
  const ageRows = Array.from({ length: Math.max(1, limit + 1) }, (_, age) => {
    const matching = people.filter((p) => {
      const parts = ageParts(p.birth_date);
      if (!parts) return false;
      return (unit === "years" ? parts.years : parts.totalMonths) === age;
    });
    return { age, label: unit === "years" ? `${age} سنة` : `${age} شهر`, count: matching.length, males: matching.filter((p) => p.gender === "male").length, females: matching.filter((p) => p.gender === "female").length };
  });
  const widows = people.filter((p) => p.gender === "female" && p.marital_status === "widowed").length;
  const divorced = people.filter((p) => p.gender === "female" && p.marital_status === "divorced").length;
  return {
    families: ds.apps.length,
    persons: people.length,
    males: people.filter((p) => p.gender === "male").length,
    females: people.filter((p) => p.gender === "female").length,
    widows,
    divorced,
    chronic: people.filter((p) => hasChronic(p.chronic_diseases)).length,
    pregnant: people.filter((p) => p.is_pregnant).length,
    breastfeeding: people.filter((p) => p.is_breastfeeding).length,
    warInjured: people.filter((p) => p.is_war_injured).length,
    specialNeeds: people.filter((p) => p.is_special_needs).length,
    students: people.filter((p) => p.is_university_student).length,
    orphans: people.filter((p) => p.orphan).length,
    martyrWidows: heads.filter(({ app, head }) => husbandIsMartyr(app, head)).length,
    ageRows,
    genderRows: [{ label: "ذكور", count: people.filter((p) => p.gender === "male").length }, { label: "إناث", count: people.filter((p) => p.gender === "female").length }],
    healthRows: [
      { label: "أمراض مزمنة", count: people.filter((p) => hasChronic(p.chronic_diseases)).length },
      { label: "حوامل", count: people.filter((p) => p.is_pregnant).length },
      { label: "مرضعات", count: people.filter((p) => p.is_breastfeeding).length },
      { label: "مصابو حرب", count: people.filter((p) => p.is_war_injured).length },
      { label: "ذوو همم", count: people.filter((p) => p.is_special_needs).length },
      { label: "طلاب جامعيون", count: people.filter((p) => p.is_university_student).length },
    ],
  };
}
