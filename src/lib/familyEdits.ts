import { supabase } from "@/integrations/supabase/client";

export type EditTargetKind =
  | "profile"
  | "application"
  | "family_member"
  | "family_member_insert"
  | "family_member_delete";

export const EDIT_FIELD_LABELS: Record<string, string> = {
  full_name: "الاسم الكامل",
  national_id: "رقم الهوية",
  phone: "رقم التواصل الأساسي",
  alt_phone: "رقم التواصل البديل",
  birth_date: "تاريخ الميلاد",
  gender: "الجنس",
  marital_status: "الحالة الاجتماعية",
  marital_status_other: "تفصيل الحالة الاجتماعية",
  relationship: "صلة القرابة",
  relationship_other: "صلة القرابة الأخرى",
  chronic_diseases: "الأمراض المزمنة",
  health_notes: "ملاحظات صحية",
  is_war_injured: "مصاب حرب",
  injury_report_url: "تقرير الإصابة",
  injury_type: "نوع الإصابة",
  injury_location: "مكان الإصابة",
  injury_severity: "صعوبة الإصابة",
  injury_cause: "سبب الإصابة",
  needs_treatment: "يحتاج علاجاً",
  treatment_supplies: "المستلزمات العلاجية",
  is_special_needs: "ذوو الهمم",
  is_pregnant: "حامل",
  is_breastfeeding: "مرضعة",
  is_university_student: "طالب جامعي",
  university_name: "اسم الجامعة",
  university_major: "التخصص",
  university_year: "السنة الدراسية",
  id_card_url: "صورة الهوية",
  birth_certificate_url: "شهادة الميلاد",
  original_residence: "السكن الأصلي",
  original_landmark: "معلم السكن الأصلي",
  current_camp: "المخيم ومكان الإيواء",
  current_landmark: "معلم السكن الحالي",
  current_governorate: "المحافظة الحالية",
  current_housing_type: "نوع السكن الحالي",
  prev_housing_status: "حالة السكن السابق",
  family_size: "عدد أفراد الأسرة",
  has_martyr: "الزوج شهيد",
  martyr_name: "اسم الزوج الشهيد",
  martyr_relationship: "صلة الشهيد",
  martyr_date: "تاريخ الاستشهاد",
  martyr_death_cause: "سبب الوفاة",
  martyr_death_certificate_url: "شهادة الوفاة",
  work_status: "حالة العمل",
};

export const EDIT_TARGET_LABELS: Record<string, string> = {
  profile: "بيانات رب الأسرة",
  application: "بيانات السكن والأسرة",
  family_member: "تعديل فرد",
  family_member_insert: "إضافة فرد",
  family_member_delete: "حذف فرد",
};

const clean = (v: any) => (v === undefined ? null : v);

/** يبني قائمة «قبل / بعد» ويستبعد الحقول التي لم تتغير. */
export function makeChanges(patch: Record<string, any>, current: Record<string, any> = {}) {
  const changes: Record<string, { old: any; new: any }> = {};
  Object.entries(patch).forEach(([key, value]) => {
    const next = clean(value);
    const old = clean(current?.[key]);
    if (JSON.stringify(old ?? null) !== JSON.stringify(next ?? null)) {
      changes[key] = { old: old ?? null, new: next };
    }
  });
  return changes;
}

export async function submitFamilyEdit(args: {
  applicationId: string;
  userId: string;
  targetKind: EditTargetKind;
  targetId?: string | null;
  patch?: Record<string, any>;
  current?: Record<string, any>;
  changes?: Record<string, { old: any; new: any }>;
  reason?: string;
}) {
  const changes = args.changes ?? makeChanges(args.patch || {}, args.current || {});
  if (!Object.keys(changes).length) return { ok: true, empty: true };
  const { error } = await supabase.from("pending_edits").insert({
    application_id: args.applicationId,
    user_id: args.userId,
    target_kind: args.targetKind,
    target_id: args.targetId || null,
    changes,
    reason: args.reason?.trim() || null,
  } as any);
  if (error) return { ok: false, error: error.message };
  try { window.dispatchEvent(new CustomEvent("baraka:edit-request")); } catch { /* non-browser */ }
  return { ok: true, empty: false };
}

export function formatEditValue(value: any) {
  if (value === null || value === undefined || value === "") return "لا يوجد";
  if (value === true) return "نعم";
  if (value === false) return "لا";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return new Date(value).toLocaleDateString("ar-EG");
  }
  return String(value);
}
