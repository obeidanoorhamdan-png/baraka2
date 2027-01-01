import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Users, Home, GraduationCap, HeartPulse, Baby, UserRound, Heart, Accessibility } from "lucide-react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fetchDataset } from "@/lib/excelExport";
import { detailedStats, type AgeUnit } from "@/lib/familyStats";

const COLORS = ["hsl(var(--primary))", "hsl(var(--warning))", "hsl(var(--success))", "hsl(var(--destructive))", "hsl(var(--accent))", "hsl(var(--muted-foreground))"];

export default function StatsPage() {
  const [dataset, setDataset] = useState<any>(null);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(18);
  const [unit, setUnit] = useState<AgeUnit>("years");
  useEffect(() => { fetchDataset().then(setDataset).catch(() => setError("تعذّر تحميل بيانات الإحصائيات")); }, []);
  const st = dataset ? detailedStats(dataset, limit, unit) : null;
  return <AdminLayout title="الإحصائيات التفصيلية">{error ? <div className="p-10 text-center text-destructive">{error}</div> : !st ? <div className="flex min-h-[50vh] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div> : <div className="space-y-4 p-3 md:p-6">
    <div><h1 className="text-2xl font-extrabold">لوحة إحصائيات مخيم بركة 2</h1><p className="text-sm text-muted-foreground">إحصاءات الأسر والأفراد والصحة والدراسة والأيتام وفق البيانات المسجلة.</p></div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">{[
      { i: Home, l: "الأسر", c: st.families }, { i: Users, l: "الأفراد", c: st.persons },
      { i: Heart, l: "الأرامل", c: st.widows }, { i: UserRound, l: "المطلقات", c: st.divorced },
      { i: Baby, l: "الأيتام", c: st.orphans }, { i: Users, l: "أرامل زوجها شهيد", c: st.martyrWidows },
      { i: HeartPulse, l: "أمراض مزمنة", c: st.chronic }, { i: HeartPulse, l: "مصابو حرب", c: st.warInjured },
      { i: GraduationCap, l: "طلاب الجامعات", c: st.students }, { i: Baby, l: "الحوامل", c: st.pregnant },
      { i: Baby, l: "المرضعات", c: st.breastfeeding }, { i: Accessibility, l: "ذوو الهمم", c: st.specialNeeds },
    ].map(({ i: I, l, c }) => <Card key={l} className="shadow-card"><CardContent className="flex items-center gap-3 p-4"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent"><I className="h-5 w-5" /></div><div><div className="text-2xl font-extrabold">{c}</div><div className="text-[11px] text-muted-foreground">{l}</div></div></CardContent></Card>)}</div>
    <Card><CardHeader><CardTitle className="text-base">الأعمار التفصيلية</CardTitle></CardHeader><CardContent className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><div><Label>العرض حتى عمر</Label><Input type="number" min={0} max={unit === "years" ? 100 : 240} value={limit} onChange={(e) => setLimit(Math.max(0, Math.min(unit === "years" ? 100 : 240, Number(e.target.value) || 0)))} /></div><div><Label>وحدة العمر</Label><Select value={unit} onValueChange={(v) => { setUnit(v as AgeUnit); setLimit(v === "years" ? 18 : 24); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="years">بالسنوات</SelectItem><SelectItem value="months">بالشهور</SelectItem></SelectContent></Select></div><div className="flex items-end rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground">يعرض كل عمر على حدة مع عدد الذكور والإناث.</div></div><div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={st.ageRows}><XAxis dataKey="age" fontSize={10} /><YAxis allowDecimals={false} fontSize={11} /><Tooltip labelFormatter={(v) => unit === "years" ? `${v} سنة` : `${v} شهر`} /><Bar dataKey="count" name="العدد" radius={[6, 6, 0, 0]} fill="hsl(var(--accent))" /></BarChart></ResponsiveContainer></div><div className="max-h-80 overflow-auto rounded-xl border"><table className="w-full text-center text-sm"><thead className="sticky top-0 bg-muted"><tr><th className="p-2">العمر</th><th className="p-2">الإجمالي</th><th className="p-2">ذكور</th><th className="p-2">إناث</th></tr></thead><tbody>{st.ageRows.map((r) => <tr key={r.age} className="border-t"><td className="p-2 font-bold">{r.label}</td><td className="p-2">{r.count}</td><td className="p-2">{r.males}</td><td className="p-2">{r.females}</td></tr>)}</tbody></table></div></CardContent></Card>
    <div className="grid gap-4 lg:grid-cols-2"><ChartCard title="الجنس"><PieChart><Tooltip /><Pie data={st.genderRows} dataKey="count" nameKey="label" innerRadius={55} outerRadius={95} label>{st.genderRows.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}</Pie></PieChart></ChartCard><ChartCard title="الحالة الصحية والدراسة"><BarChart data={st.healthRows} layout="vertical"><XAxis type="number" allowDecimals={false} fontSize={11} /><YAxis type="category" dataKey="label" width={105} fontSize={11} /><Tooltip /><Bar dataKey="count" name="العدد" radius={[0, 8, 8, 0]}>{st.healthRows.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar></BarChart></ChartCard></div>
  </div>}</AdminLayout>;
}

const ChartCard = ({ title, children }: { title: string; children: React.ReactElement }) => <Card className="shadow-card"><CardContent className="pt-5"><div className="mb-2 font-bold">{title}</div><div className="h-64"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div></CardContent></Card>;
