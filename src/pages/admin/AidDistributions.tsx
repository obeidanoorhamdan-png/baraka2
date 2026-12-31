import { useEffect, useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Gift, Plus, Trash2, Search, Users, CalendarDays } from "lucide-react";

export default function AidDistributions() {
  const { user, canReview } = useAuth();
  const [apps, setApps] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [aids, setAids] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [target, setTarget] = useState("selected");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ aid_type: "", aid_date: new Date().toISOString().slice(0, 10), donor: "", description: "" });
  const load = async () => {
    const [{ data: a }, { data: p }, { data: d }] = await Promise.all([
      supabase.from("applications").select("*").order("family_no"),
      supabase.from("profiles").select("id,full_name,national_id,phone"),
      supabase.from("aid_distributions" as any).select("*").order("aid_date", { ascending: false }).limit(300),
    ]);
    setApps(a || []); setProfiles(p || []); setAids((d as any[]) || []);
  };
  useEffect(() => { if (canReview) load(); }, [canReview]);
  const headFor = (app: any) => profiles.find((p) => p.id === app.user_id) || {};
  const filteredApps = useMemo(() => apps.filter((a) => {
    const h = headFor(a); const q = search.trim();
    return !q || h.full_name?.includes(q) || h.national_id?.includes(q) || String(a.family_no || "").includes(q);
  }), [apps, profiles, search]);
  const save = async () => {
    if (!form.aid_type.trim() || !form.donor.trim() || !form.aid_date) { toast.error("نوع الاستفادة والتاريخ والجهة المانحة إجبارية"); return; }
    if (form.aid_date > new Date().toISOString().slice(0, 10)) { toast.error("تاريخ الاستفادة لا يمكن أن يكون في المستقبل"); return; }
    const ids = target === "all" ? apps.map((a) => a.id) : selected;
    if (!ids.length) { toast.error("اختر أسرة واحدة على الأقل"); return; }
    setBusy(true);
    const rows = ids.map((application_id) => ({ ...form, application_id, aid_type: form.aid_type.trim(), donor: form.donor.trim(), description: form.description.trim() || null, created_by: user?.id }));
    const { error } = await supabase.from("aid_distributions" as any).insert(rows as any);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`تم تسجيل المساعدة لـ ${ids.length} أسرة`);
    setForm({ aid_type: "", aid_date: new Date().toISOString().slice(0, 10), donor: "", description: "" }); setSelected([]); load();
  };
  const remove = async (id: string) => {
    if (!window.confirm("حذف سجل المساعدة نهائياً؟")) return;
    const { error } = await supabase.from("aid_distributions" as any).delete().eq("id", id);
    if (error) toast.error("تعذّر الحذف"); else { toast.success("تم حذف السجل"); load(); }
  };
  if (!canReview) return <AdminLayout title="المساعدات"><div className="p-8 text-center">صلاحية المراجع مطلوبة</div></AdminLayout>;
  return <AdminLayout title="سجل المساعدات"><div className="space-y-4 p-3 md:p-6">
    <div className="flex items-center gap-2"><Gift className="h-7 w-7 text-accent" /><div><h1 className="text-2xl font-extrabold">تسجيل استلام المساعدات</h1><p className="text-sm text-muted-foreground">سجّل نوع الاستفادة والجهة المانحة لأسرة أو لجميع الأسر.</p></div></div>
    <Card><CardHeader><CardTitle className="text-base">إضافة مساعدة جديدة</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4"><div><Label>نوع الاستفادة *</Label><Input value={form.aid_type} onChange={(e) => setForm({ ...form, aid_type: e.target.value })} placeholder="سلة غذائية، كسوة، مساعدة نقدية..." /></div><div><Label>تاريخ الاستفادة *</Label><Input type="date" max={new Date().toISOString().slice(0, 10)} value={form.aid_date} onChange={(e) => setForm({ ...form, aid_date: e.target.value })} /></div><div><Label>الجهة المانحة *</Label><Input value={form.donor} onChange={(e) => setForm({ ...form, donor: e.target.value })} placeholder="اسم المؤسسة أو المتبرع" /></div><div><Label>نطاق المنح</Label><Select value={target} onValueChange={setTarget}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="selected">أسر مختارة</SelectItem><SelectItem value="all">جميع الأسر ({apps.length})</SelectItem></SelectContent></Select></div></div>
      <div><Label>وصف المساعدة</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="الكمية، المحتويات، ملاحظات التسليم..." /></div>
      {target === "selected" && <div className="rounded-xl border p-3"><div className="relative mb-3"><Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="ps-9" placeholder="ابحث باسم الأسرة أو الهوية أو رقم الأسرة" value={search} onChange={(e) => setSearch(e.target.value)} /></div><div className="max-h-64 space-y-1 overflow-y-auto">{filteredApps.map((a) => { const h = headFor(a); const on = selected.includes(a.id); return <label key={a.id} className="flex cursor-pointer items-center gap-2 rounded-lg p-2 text-sm hover:bg-muted"><Checkbox checked={on} onCheckedChange={() => setSelected((s) => on ? s.filter((x) => x !== a.id) : [...s, a.id])} /><span className="font-semibold">{a.family_no ? `#${a.family_no} — ` : ""}{h.full_name || "بدون اسم"}</span><span className="text-xs text-muted-foreground" dir="ltr">{h.national_id}</span></label>; })}</div><div className="mt-2 text-xs text-muted-foreground">تم اختيار {selected.length} أسرة</div></div>}
      <Button disabled={busy} onClick={save} className="gap-2"><Plus className="h-4 w-4" />{busy ? "جارٍ الحفظ..." : "تسجيل المساعدة"}</Button>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-5 w-5" /> آخر المساعدات المسجلة</CardTitle></CardHeader><CardContent><div className="space-y-2">{!aids.length && <p className="py-5 text-center text-sm text-muted-foreground">لا توجد سجلات بعد</p>}{aids.map((r) => { const a = apps.find((x) => x.id === r.application_id); const h = a ? headFor(a) : {}; return <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm"><div className="min-w-0"><div className="font-bold">{r.aid_type} — {h.full_name || "أسرة غير معروفة"}</div><div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><CalendarDays className="h-3 w-3" />{new Date(r.aid_date).toLocaleDateString("ar-EG")}</span><span>الجهة: {r.donor}</span>{r.description && <span>{r.description}</span>}</div></div><Button size="icon" variant="ghost" aria-label="حذف المساعدة" className="text-destructive" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4" /></Button></div>; })}</div></CardContent></Card>
  </div></AdminLayout>;
}
