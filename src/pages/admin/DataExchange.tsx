import { useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Database, Download, FileSpreadsheet, Upload, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { ENTITIES, downloadTemplate, exportEntity, importEntity, parseImportFile, type EntityKey } from "@/lib/dataExchange";
import { toast } from "sonner";

export default function DataExchange() {
  const [entity, setEntity] = useState<EntityKey>("applications");
  const [busy, setBusy] = useState("");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const cfg = ENTITIES[entity];
  const changeEntity = (v: string) => { setEntity(v as EntityKey); setRows([]); setErrors([]); setFileName(""); };
  const runExport = async () => { setBusy("export"); try { const n = await exportEntity(entity); toast.success(`تم تصدير ${n} سجل`); } catch (e: any) { toast.error(e?.message || "تعذّر التصدير"); } finally { setBusy(""); } };
  const chooseFile = async (file?: File) => {
    if (!file) return;
    setBusy("parse"); setFileName(file.name);
    try { const result = await parseImportFile(entity, file); setRows(result.rows); setErrors(result.errors); if (!result.rows.length) toast.error("الملف لا يحتوي صفوف بيانات"); }
    catch { toast.error("تعذّر قراءة ملف Excel"); setRows([]); } finally { setBusy(""); }
  };
  const commit = async () => {
    if (errors.length || !rows.length) return;
    setBusy("import");
    try { const n = await importEntity(entity, rows); toast.success(`تم استيراد أو تحديث ${n} سجل بنجاح`); setRows([]); setFileName(""); }
    catch (e: any) { toast.error(e?.message || "تعذّر الاستيراد؛ راجع الصلاحيات والبيانات"); } finally { setBusy(""); }
  };
  return <AdminLayout title="استيراد وتصدير البيانات"><div className="space-y-4 p-3 md:p-6">
    <div className="flex items-center gap-3"><div className="rounded-2xl bg-accent-soft p-3 text-accent"><Database className="h-7 w-7" /></div><div><h1 className="text-2xl font-extrabold">مركز بيانات المخيم</h1><p className="text-sm text-muted-foreground">كل قسم منفصل: تنزيل نسخة، قالب فارغ، ثم معاينة الاستيراد قبل الحفظ.</p></div></div>
    <Card><CardHeader><CardTitle className="text-base">1. اختر نوع البيانات</CardTitle></CardHeader><CardContent className="space-y-4"><Select value={entity} onValueChange={changeEntity}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(ENTITIES).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}{!v.importable ? " — تصدير فقط" : ""}</SelectItem>)}</SelectContent></Select><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={runExport} disabled={!!busy} className="gap-2">{busy === "export" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}تصدير {cfg.label}</Button>{cfg.importable && <Button variant="outline" onClick={() => downloadTemplate(entity)} className="gap-2"><FileSpreadsheet className="h-4 w-4" />قالب Excel فارغ</Button>}</div></CardContent></Card>
    {cfg.importable && <Card><CardHeader><CardTitle className="text-base">2. استيراد ملف بعد المعاينة</CardTitle></CardHeader><CardContent className="space-y-4"><div className="rounded-xl border border-dashed border-accent/40 bg-accent-soft/20 p-4"><Label htmlFor="data-file" className="mb-2 block font-bold">اختر ملف xlsx المعبأ وفق القالب</Label><Input id="data-file" type="file" accept=".xlsx,.xls" onChange={(e) => chooseFile(e.target.files?.[0])} /><p className="mt-2 text-xs text-muted-foreground">الصفوف التي تحمل معرّفاً تُحدَّث، والجديدة تُضاف. لا يتم الحفظ قبل الضغط على «تأكيد الاستيراد».</p></div>{fileName && <div className="flex flex-wrap items-center gap-2 text-sm"><Badge variant="outline">{fileName}</Badge><Badge>{rows.length} صف</Badge>{errors.length ? <Badge variant="destructive">{errors.length} خطأ</Badge> : <Badge className="bg-success/15 text-success"><CheckCircle2 className="me-1 h-3 w-3" />جاهز</Badge>}</div>}{errors.length > 0 && <div className="max-h-48 space-y-1 overflow-auto rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">{errors.map((e, i) => <p key={i} className="flex gap-1"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />{e}</p>)}</div>}{rows.length > 0 && <div className="max-h-80 overflow-auto rounded-xl border"><table className="w-full min-w-[700px] text-center text-xs"><thead className="bg-muted"><tr>{cfg.fields.slice(0, 7).map((f) => <th key={f.key} className="p-2">{f.label}</th>)}</tr></thead><tbody>{rows.slice(0, 30).map((r, i) => <tr key={i} className="border-t">{cfg.fields.slice(0, 7).map((f) => <td key={f.key} className="p-2">{r[f.key] === true ? "نعم" : r[f.key] === false ? "لا" : r[f.key] ?? "لا يوجد"}</td>)}</tr>)}</tbody></table></div>}<Button onClick={commit} disabled={!rows.length || !!errors.length || !!busy} className="gap-2">{busy === "import" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}تأكيد الاستيراد</Button></CardContent></Card>}
  </div></AdminLayout>;
}
const Label = ({ children, ...props }: any) => <label {...props}>{children}</label>;
