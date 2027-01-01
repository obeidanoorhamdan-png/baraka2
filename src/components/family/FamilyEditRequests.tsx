import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock3, CheckCircle2, XCircle, Hourglass } from "lucide-react";
import { EDIT_FIELD_LABELS, EDIT_TARGET_LABELS, formatEditValue } from "@/lib/familyEdits";

const STATUS: Record<string, { label: string; className: string; icon: any }> = {
  pending: { label: "بانتظار موافقة الإدارة", className: "bg-warning/15 text-warning-foreground", icon: Hourglass },
  approved: { label: "تعديل مقبول", className: "bg-success/15 text-success", icon: CheckCircle2 },
  rejected: { label: "تعديل مرفوض", className: "bg-destructive/15 text-destructive", icon: XCircle },
};

export const FamilyEditRequests = ({ applicationId }: { applicationId: string }) => {
  const [rows, setRows] = useState<any[]>([]);
  const load = useCallback(async () => {
    const { data } = await supabase.from("pending_edits").select("*").eq("application_id", applicationId)
      .order("created_at", { ascending: false }).limit(8);
    setRows(data || []);
  }, [applicationId]);
  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener("baraka:edit-request", handler);
    return () => window.removeEventListener("baraka:edit-request", handler);
  }, [load]);
  if (!rows.length) return null;
  return <Card className="border-accent/20 p-4 shadow-card">
    <h2 className="flex items-center gap-2 border-b border-accent/20 pb-3 text-base font-extrabold text-accent"><Clock3 className="h-5 w-5" /> طلبات التعديل</h2>
    <div className="mt-3 space-y-2">{rows.map((r) => {
      const st = STATUS[r.status] || STATUS.pending;
      const Icon = st.icon;
      return <div key={r.id} className="rounded-xl border p-3 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-bold">{EDIT_TARGET_LABELS[r.target_kind] || r.target_kind}</span><Badge className={st.className}><Icon className="me-1 h-3 w-3" />{st.label}</Badge></div>
        <div className="mt-2 flex flex-wrap gap-1.5">{Object.keys(r.changes || {}).slice(0, 6).map((k) => <span key={k} className="rounded-md bg-muted px-2 py-1 text-xs">{EDIT_FIELD_LABELS[k] || k}: {formatEditValue(r.changes[k]?.new)}</span>)}</div>
        {r.reviewer_notes && <p className="mt-2 text-xs text-muted-foreground">ملاحظة الإدارة: {r.reviewer_notes}</p>}
      </div>;
    })}</div>
  </Card>;
};
