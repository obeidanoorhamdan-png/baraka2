/** قواعد إدخال موحّدة للأسر — لا تفرض سنة ميلاد دنيا أو قصوى. */
export const todayISO = (now = new Date()) => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

/** التاريخ المقبول: تاريخ صحيح وليس في المستقبل فقط. */
export function birthDateError(value?: string | null, now = new Date()): string | null {
  if (!value) return "تاريخ الميلاد مطلوب";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "أدخل تاريخ ميلاد صحيحاً";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return "أدخل تاريخ ميلاد صحيحاً";
  if (value > todayISO(now)) return "تاريخ الميلاد لا يمكن أن يكون في المستقبل";
  return null;
}

export const MARITAL_OPTIONS = [
  { v: "married", l: "متزوج/ة" },
  { v: "widowed", l: "أرمل/ة" },
  { v: "divorced", l: "مطلق/ة" },
  { v: "other", l: "أخرى" },
] as const;

export const MARITAL_OTHER_OPTIONS = ["قاصر/ة", "الناجي/ة الوحيد/ة", "شخص فوق عمر 40"] as const;

export function relationshipOptions(gender?: string) {
  return gender === "female"
    ? [{ v: "daughter", l: "ابنة" }, { v: "wife", l: "زوجة" }, { v: "mother", l: "أم" }, { v: "other", l: "أخرى" }]
    : [{ v: "son", l: "ابن" }, { v: "husband", l: "زوج" }, { v: "father", l: "أب" }, { v: "other", l: "أخرى" }];
}

export function isUniversityAge(birthDate?: string | null, now = new Date()) {
  if (!birthDate) return false;
  const birth = new Date(`${birthDate}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return false;
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday = now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 18 && age <= 30;
}
