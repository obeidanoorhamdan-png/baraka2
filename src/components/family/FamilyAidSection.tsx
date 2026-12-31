import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Gift, CalendarDays, Building2, Trash2, FileText } from "lucide-react";

export const FamilyAidSection = ({ applicationId, adminMode = false }: { applicationId?: string; adminMode?: boolean }) => {
  const [rows, setRows] = useState<any[]>([]);
  const load = useCallback(async () => {
    if (!applicationId) return;
    const { data } = await supabase.from("aid_distributions" as any).select("*")
      .eq("application_id", applicationId).order("aid_date", { ascending: false });
    setRows((data as any[]) || []);
  }, [applicationId]);
  useEffect(() => { load(); }, [load]);
  if (!applicationId) return null;
  const remove = async (id: string) => {
    if (!window.confirm("هل تريد حذف سجل المساعدة من هذه الأسرة؟")) return;
    const { error } = await supabase.from("aid_distributions" as any).delete().eq("id", id);
    if (error) { toast.error("تعذّر حذف المساعدة"); return; }
    toast.success("تم حذف سجل المساعدة");
    load();
  };
  return <Card id="sec-aid" className="scroll-mt-32 p-4 shadow-card sm:p-5">
    <div className="flex items-center justify-between gap-2 border-b border-accent/25 pb-3">
      <h2 className="inline-flex items-center gap-2 text-base font-extrabold text-accent"><Gift className="h-5 w-5" /> المساعدات المستلمة ({rows.length})</h2>
      <span className="text-xs text-muted-foreground">سجل موثّق من إدارة المخيم</span>
    </div>
    {!rows.length ? <p className="py-5 text-center text-sm text-muted-foreground">لا توجد مساعدات مسجلة لهذه الأسرة</p> : <div className="mt-3 grid gap-3 md:grid-cols-2">
      {rows.map((r) => <div key={r.id} className="rounded-xl border border-accent/20 bg-accent-soft/20 p-3">
        <div className="flex items-start justify-between gap-2">
          <div><div className="font-extrabold text-primary">{r.aid_type}</div><div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />{new Date(r.aid_date).toLocaleDateString("ar-EG")}</div></div>
          {adminMode && <Button size="icon" variant="ghost" aria-label="حذف المساعدة" className="h-8 w-8 text-destructive" onClick={() => remove(r.id)}><Trash2 className="h-4 w-4" /></Button>}
        </div>
        <div className="mt-2 flex items-center gap-1 text-xs"><Building2 className="h-3.5 w-3.5 text-accent" /><span className="font-semibold">الجهة المانحة:</span> {r.donor || "لا يوجد"}</div>
        {r.description && <div className="mt-2 flex items-start gap-1 text-xs text-muted-foreground"><FileText className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{r.description}</span></div>}
      </div>)}
    </div>}
  </Card>;
};
