import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock3, CheckCircle2, XCircle, ChevronDown } from "lucide-react";
import { EDIT_FIELD_LABELS, EDIT_TARGET_LABELS, formatEditValue } from "@/lib/familyEdits";

const STATUS: Record<string, { label: string; className: string; icon: any }> = {
  pending: { label: "بانتظار موافقة الإدارة", className: "bg-warning/15 text-warning-foreground", icon: Clock3 },
  approved: { label: "تعديل مقبول", className: "bg-success/15 text-success", icon: CheckCircle2 },
  rejected: { label: "تعديل مرفوض", className: "bg-destructive/15 text-destructive", icon: XCircle },
};

export const FamilyEditRequests = ({ userId }: { userId: string }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.from("pending_edits").select("*")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
    setRows(data || []);
  }, [userId]);
  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener("baraka:edit-request", handler);
    return () => window.removeEventListener("baraka:edit-request", handler);
  }, [load]);
  if (!rows.length) return null;
  const pending = rows.filter((r) => r.status === "pending").length;
  return (
    <Card className="border-warning/30 p-4 shadow-card">
      <button className="flex w-full items-center justify-between gap-2 text-start" onClick={() => setOpen(!open)}>
        <span className="flex items-center gap-2 font-bold"><Clock3 className="h-5 w-5 text-warning" /> طلبات التعديل ({rows.length})</span>
        <span className="flex items-center gap-2">{pending > 0 && <Badge variant="outline">{pending} قيد المراجعة</Badge>}<ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} /></span>
      </button>
      {open && <div className="mt-3 space-y-2">
        {rows.map((r) => {
          const st = STATUS[r.status] || STATUS.pending;
          const Icon = st.icon;
          return <div key={r.id} className="rounded-xl border border-border bg-muted/20 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">{EDIT_TARGET_LABELS[r.target_kind] || r.target_kind}</span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 font-bold ${st.className}`}><Icon className="h-3 w-3" />{st.label}</span>
            </div>
            <div className="mt-2 space-y-1">
              {Object.entries(r.changes || {}).slice(0, 8).map(([key, value]: [string, any]) => <div key={key} className="grid gap-1 sm:grid-cols-[140px_1fr_1fr]">
                <span className="font-semibold">{EDIT_FIELD_LABELS[key] || key}</span>
                {r.target_kind !== "family_member_insert" && <span className="text-muted-foreground line-through">{formatEditValue(value?.old)}</span>}
                <span className="font-semibold text-primary">{formatEditValue(value?.new)}</span>
              </div>)}
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-muted-foreground">
              <span>{new Date(r.created_at).toLocaleString("ar-EG")}</span>
              {r.reviewer_notes && <span>ملاحظة الإدارة: {r.reviewer_notes}</span>}
            </div>
          </div>;
        })}
      </div>}
    </Card>
  );
};
