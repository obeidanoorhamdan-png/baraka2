import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { supabase } from "@/integrations/supabase/client";
import { birthDateError, todayISO } from "./familyRules";

type Field = { key: string; label: string; required?: boolean; bool?: boolean; number?: boolean };
export type EntityKey = "profiles" | "applications" | "family_members" | "aid_distributions" | "camp_roster" | "public_requests";

export const ENTITIES: Record<EntityKey, { label: string; table: string; importable: boolean; onConflict?: string; fields: Field[] }> = {
  profiles: { label: "بيانات رب الأسرة", table: "profiles", importable: true, fields: [
    { key: "id", label: "معرّف الحساب", required: true }, { key: "national_id", label: "رقم الهوية", required: true }, { key: "full_name", label: "الاسم الكامل", required: true }, { key: "phone", label: "رقم التواصل", required: true }, { key: "alt_phone", label: "التواصل البديل" }, { key: "birth_date", label: "تاريخ الميلاد", required: true }, { key: "gender", label: "الجنس", required: true }, { key: "marital_status", label: "الحالة الاجتماعية" }, { key: "marital_status_other", label: "تفصيل الحالة الاجتماعية" }, { key: "chronic_diseases", label: "الأمراض المزمنة" }, { key: "is_war_injured", label: "مصاب حرب", bool: true }, { key: "injury_type", label: "نوع الإصابة" }, { key: "injury_location", label: "مكان الإصابة" }, { key: "injury_severity", label: "صعوبة الإصابة" }, { key: "injury_cause", label: "سبب الإصابة" }, { key: "needs_treatment", label: "يحتاج علاجاً", bool: true }, { key: "treatment_supplies", label: "المستلزمات العلاجية" },
  ] },
  applications: { label: "بيانات الأسر والسكن", table: "applications", importable: true, fields: [
    { key: "id", label: "معرّف الطلب" }, { key: "user_id", label: "معرّف حساب رب الأسرة", required: true }, { key: "family_no", label: "رقم الأسرة", number: true }, { key: "original_residence", label: "السكن الأصلي", required: true }, { key: "original_landmark", label: "معلم السكن الأصلي", required: true }, { key: "current_camp", label: "المخيم", required: true }, { key: "current_landmark", label: "معلم السكن الحالي", required: true }, { key: "family_size", label: "عدد الأفراد", required: true, number: true }, { key: "status", label: "حالة الطلب" }, { key: "has_martyr", label: "الزوج شهيد", bool: true }, { key: "martyr_name", label: "اسم الزوج الشهيد" }, { key: "martyr_date", label: "تاريخ الاستشهاد" }, { key: "martyr_death_cause", label: "سبب الوفاة" },
  ] },
  family_members: { label: "أفراد الأسر", table: "family_members", importable: true, fields: [
    { key: "id", label: "معرّف الفرد" }, { key: "application_id", label: "معرّف طلب الأسرة", required: true }, { key: "full_name", label: "الاسم الكامل", required: true }, { key: "national_id", label: "رقم الهوية", required: true }, { key: "birth_date", label: "تاريخ الميلاد", required: true }, { key: "gender", label: "الجنس", required: true }, { key: "relationship", label: "صلة القرابة", required: true }, { key: "marital_status", label: "الحالة الاجتماعية" }, { key: "marital_status_other", label: "تفصيل الحالة الاجتماعية" }, { key: "chronic_diseases", label: "الأمراض المزمنة" }, { key: "is_war_injured", label: "مصاب حرب", bool: true }, { key: "injury_type", label: "نوع الإصابة" }, { key: "injury_location", label: "مكان الإصابة" }, { key: "injury_severity", label: "صعوبة الإصابة" }, { key: "injury_cause", label: "سبب الإصابة" }, { key: "needs_treatment", label: "يحتاج علاجاً", bool: true }, { key: "treatment_supplies", label: "المستلزمات العلاجية" }, { key: "is_pregnant", label: "حامل", bool: true }, { key: "is_breastfeeding", label: "مرضعة", bool: true }, { key: "is_university_student", label: "طالب جامعي", bool: true }, { key: "university_name", label: "اسم الجامعة" }, { key: "university_major", label: "التخصص" }, { key: "university_year", label: "السنة الدراسية" },
  ] },
  aid_distributions: { label: "سجل المساعدات", table: "aid_distributions", importable: true, fields: [
    { key: "id", label: "معرّف السجل" }, { key: "application_id", label: "معرّف طلب الأسرة", required: true }, { key: "aid_type", label: "نوع الاستفادة", required: true }, { key: "aid_date", label: "تاريخ الاستفادة", required: true }, { key: "donor", label: "الجهة المانحة", required: true }, { key: "description", label: "الوصف" },
  ] },
  camp_roster: { label: "قائمة اعتماد المخيم", table: "camp_roster", importable: true, onConflict: "national_id", fields: [
    { key: "national_id", label: "رقم الهوية", required: true }, { key: "head_name", label: "اسم رب الأسرة" }, { key: "camp", label: "المخيم" }, { key: "status", label: "حالة الاعتماد", required: true }, { key: "note", label: "ملاحظة" },
  ] },
  public_requests: { label: "الشكاوى وطلبات المساعدة", table: "public_requests", importable: false, fields: [
    { key: "ticket_no", label: "رقم التذكرة" }, { key: "national_id", label: "رقم الهوية" }, { key: "head_name", label: "الاسم" }, { key: "kind", label: "النوع" }, { key: "subject", label: "العنوان" }, { key: "body", label: "التفاصيل" }, { key: "status", label: "الحالة" }, { key: "admin_reply", label: "رد الإدارة" }, { key: "created_at", label: "تاريخ الإنشاء" },
  ] },
};

const workbookBlob = (wb: XLSX.WorkBook) => new Blob([XLSX.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

export async function exportEntity(key: EntityKey) {
  const cfg = ENTITIES[key];
  const all: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(cfg.table as any).select("*").range(from, from + 999);
    if (error) throw error;
    all.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const rows = all.map((row) => Object.fromEntries(cfg.fields.map((f) => [f.label, f.bool ? (row[f.key] ? "نعم" : "لا") : row[f.key] ?? "لا يوجد"])));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [Object.fromEntries(cfg.fields.map((f) => [f.label, "لا يوجد"]))]);
  ws["!cols"] = cfg.fields.map(() => ({ wch: 22 }));
  XLSX.utils.book_append_sheet(wb, ws, cfg.label.slice(0, 30));
  saveAs(workbookBlob(wb), `${cfg.label.replace(/\s+/g, "_")}_${todayISO()}.xlsx`);
  return all.length;
}

export function downloadTemplate(key: EntityKey) {
  const cfg = ENTITIES[key];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([cfg.fields.map((f) => f.label)]);
  ws["!cols"] = cfg.fields.map(() => ({ wch: 24 }));
  XLSX.utils.book_append_sheet(wb, ws, "البيانات");
  const guide = XLSX.utils.aoa_to_sheet([["تعليمات التعبئة"], ...cfg.fields.map((f) => [f.label, f.required ? "إجباري" : "اختياري", f.bool ? "اكتب نعم أو لا" : f.number ? "رقم" : f.key.includes("date") ? "YYYY-MM-DD" : ""]), ["المخيم", "بركة 2 دائماً"], ["تاريخ الميلاد", "لا يُقبل تاريخ مستقبلي ولا توجد سنة دنيا محددة"]]);
  XLSX.utils.book_append_sheet(wb, guide, "تعليمات");
  saveAs(workbookBlob(wb), `قالب_${cfg.label.replace(/\s+/g, "_")}.xlsx`);
}

export async function parseImportFile(key: EntityKey, file: File) {
  const cfg = ENTITIES[key];
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "", raw: false });
  const headers = (matrix[0] || []).map((x: any) => String(x).trim());
  const rows: any[] = []; const errors: string[] = [];
  matrix.slice(1).filter((r) => r.some((x: any) => String(x).trim())).forEach((raw, index) => {
    const excelRow = index + 2; const row: any = {};
    cfg.fields.forEach((f, i) => {
      const col = headers.findIndex((h) => h === f.label || h === f.key);
      let value = col >= 0 ? raw[col] : raw[i];
      if (value instanceof Date) value = value.toISOString().slice(0, 10);
      value = String(value ?? "").trim();
      if (f.bool) value = ["نعم", "true", "1", "yes"].includes(value.toLowerCase());
      else if (f.number) value = value === "" ? null : Number(value);
      else value = value === "" ? null : value;
      row[f.key] = value;
      if (f.required && (value === null || value === "")) errors.push(`الصف ${excelRow}: ${f.label} إجباري`);
    });
    if (key === "applications") row.current_camp = "بركة 2";
    if (key === "camp_roster") row.camp = "بركة 2";
    if (row.birth_date) { const err = birthDateError(row.birth_date); if (err) errors.push(`الصف ${excelRow}: ${err}`); }
    if (row.national_id && !/^\d{9}$/.test(row.national_id)) errors.push(`الصف ${excelRow}: رقم الهوية يجب أن يكون 9 أرقام`);
    if (key === "aid_distributions" && row.aid_date > todayISO()) errors.push(`الصف ${excelRow}: تاريخ الاستفادة في المستقبل`);
    if (!row.id) delete row.id;
    rows.push(row);
  });
  return { rows, errors };
}

export async function importEntity(key: EntityKey, rows: any[]) {
  const cfg = ENTITIES[key];
  if (!cfg.importable) throw new Error("هذا القسم للتصدير فقط");
  for (let i = 0; i < rows.length; i += 100) {
    const { error } = await supabase.from(cfg.table as any).upsert(rows.slice(i, i + 100) as any, cfg.onConflict ? { onConflict: cfg.onConflict } : undefined);
    if (error) throw error;
  }
  return rows.length;
}
