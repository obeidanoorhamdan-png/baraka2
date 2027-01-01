import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { Check, X, ClipboardList, Clock3, User, ArrowLeft, Hourglass, CheckCircle2, XCircle } from "lucide-react";
import { EDIT_FIELD_LABELS, EDIT_TARGET_LABELS, formatEditValue } from "@/lib/familyEdits";

const TABS = [{ v: "pending", l: "بانتظار المراجعة", icon: Hourglass }, { v: "approved", l: "مقبولة", icon: CheckCircle2 }, { v: "rejected", l: "مرفوضة", icon: XCircle }, { v: "all", l: "الكل", icon: ClipboardList }];

export default function AdminApprovals() {
  const { canReview } = useAuth();
  const [edits, setEdits] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [apps, setApps] = useState<Record<string, any>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [tab, setTab] = useState("pending");
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("pending_edits").select("*").order("created_at", { ascending: false }).limit(300);
    if (error) { toast.error("تعذّر تحميل طلبات التعديل"); setLoading(false); return; }
    const list = data || [];
    setEdits(list);
    const userIds = [...new Set(list.map((e: any) => e.user_id).filter(Boolean))];
    const appIds = [...new Set(list.map((e: any) => e.application_id).filter(Boolean))];
    const [{ data: ps }, { data: as }] = await Promise.all([
      userIds.length ? supabase.from("profiles").select("id,full_name,national_id,phone").in("id", userIds) : Promise.resolve({ data: [] } as any),
      appIds.length ? supabase.from("applications").select("id,family_no").in("id", appIds) : Promise.resolve({ data: [] } as any),
    ]);
    setProfiles(Object.fromEntries((ps || []).map((p: any) => [p.id, p])));
    setApps(Object.fromEntries((as || []).map((a: any) => [a.id, a])));
    setLoading(false);
  }, []);
  useEffect(() => { if (canReview) load(); }, [canReview, load]);

  const shown = useMemo(() => tab === "all" ? edits : edits.filter((e) => e.status === tab), [edits, tab]);
  const act = async (e: any, action: "approve" | "reject") => {
    if (action === "reject" && !notes[e.id]?.trim()) { toast.error("اكتب سبب الرفض ليظهر للأسرة"); return; }
    setBusy(e.id);
    const { data, error } = await supabase.rpc(action === "approve" ? "apply_pending_edit" : "reject_pending_edit", { _edit_id: e.id, _notes: notes[e.id] || null });
    setBusy(null);
    if (error || data === false) { toast.error(error?.message || "تعذّر تنفيذ الإجراء"); return; }
    toast.success(action === "approve" ? "تم قبول التعديل وتطبيقه وإشعار الأسرة" : "تم رفض التعديل وإشعار الأسرة بالسبب");
    load();
  };

  if (!canReview) return <AdminLayout title="طلبات التعديل"><div className="p-8 text-center">صلاحية المراجع مطلوبة</div></AdminLayout>;
  return <AdminLayout title="طلبات تعديل البيانات"><div className="space-y-4 p-3 md:p-6">
    <div className="flex items-center gap-3"><div className="rounded-2xl bg-accent-soft p-3 text-accent"><ClipboardList className="h-7 w-7" /></div><div><h1 className="text-xl font-extrabold sm:text-2xl">مراجعة تعديلات الأسر</h1><p className="text-sm text-muted-foreground">راجع القيمة السابقة والجديدة قبل الاعتماد؛ يصل إشعار بالنتيجة للأسرة.</p></div></div>
    <Tabs value={tab} onValueChange={setTab}><TabsList className="grid h-auto w-full grid-cols-4 gap-1">{TABS.map(({ v, l, icon: Icon }) => <TabsTrigger key={v} value={v} className="flex-col gap-1 py-2 text-[11px] sm:flex-row sm:text-xs"><Icon className="h-4 w-4" />{l}<Badge variant="secondary" className="text-[10px]">{v === "all" ? edits.length : edits.filter((e) => e.status === v).length}</Badge></TabsTrigger>)}</TabsList></Tabs>
    {loading ? <div className="py-16 text-center text-muted-foreground">جارٍ تحميل الطلبات...</div> : !shown.length ? <Card><CardContent className="py-14 text-center text-muted-foreground">لا توجد طلبات في هذا القسم</CardContent></Card> : <div className="space-y-3">{shown.map((e) => {
      const head = profiles[e.user_id] || {}; const status = e.status;
      return <Card key={e.id} className={status === "pending" ? "border-warning/40" : status === "approved" ? "border-success/30" : "border-destructive/30"}><CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="flex flex-wrap items-center gap-2 font-extrabold text-primary"><User className="h-4 w-4" />{head.full_name || "أسرة"}<span className="text-xs font-normal text-muted-foreground" dir="ltr">{head.national_id}</span>{apps[e.application_id]?.family_no && <Badge variant="outline">أسرة #{apps[e.application_id].family_no}</Badge>}</div><div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground"><span>{EDIT_TARGET_LABELS[e.target_kind] || e.target_kind}</span><span>•</span><span>{new Date(e.created_at).toLocaleString("ar-EG")}</span></div></div><Badge className={status === "approved" ? "bg-success/15 text-success" : status === "rejected" ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning-foreground"}>{status === "approved" ? "مقبول" : status === "rejected" ? "مرفوض" : "قيد المراجعة"}</Badge></div>
        {e.reason && <p className="rounded-lg bg-muted/60 p-2 text-sm">سبب الطلب: {e.reason}</p>}
        <div className="overflow-hidden rounded-xl border"><div className="grid grid-cols-[1.1fr_1fr_1fr] bg-muted text-xs font-bold"><div className="p-2">الحقل</div><div className="p-2 text-destructive">قبل التعديل</div><div className="p-2 text-success">بعد التعديل</div></div>{Object.entries(e.changes || {}).map(([k, val]: [string, any]) => <div key={k} className="grid grid-cols-[1.1fr_1fr_1fr] border-t text-xs"><div className="p-2 font-bold">{EDIT_FIELD_LABELS[k] || k}</div><div className="break-words p-2 text-muted-foreground">{formatEditValue(val?.old)}</div><div className="break-words p-2 font-semibold text-success">{formatEditValue(val?.new)}</div></div>)}</div>
        {e.reviewer_notes && status !== "pending" && <p className="text-sm text-muted-foreground">ملاحظة المراجع: {e.reviewer_notes}</p>}
        {status === "pending" && <><Textarea rows={2} placeholder="ملاحظة للأسرة — إجبارية عند الرفض" value={notes[e.id] || ""} onChange={(ev) => setNotes({ ...notes, [e.id]: ev.target.value })} /><div className="flex flex-wrap gap-2"><Button disabled={busy === e.id} onClick={() => act(e, "approve")} className="gap-1 bg-success hover:bg-success/90"><Check className="h-4 w-4" />قبول وتطبيق<ArrowLeft className="h-4 w-4" /></Button><Button disabled={busy === e.id} variant="destructive" onClick={() => act(e, "reject")} className="gap-1"><X className="h-4 w-4" />رفض التعديل</Button></div></>}
      </CardContent></Card>;
    })}</div>}
  </div></AdminLayout>;
}
