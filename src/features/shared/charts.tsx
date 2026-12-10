import * as React from "react";
import { Table2, BarChart2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui";
import { cn, fmt } from "@/lib/utils";

export const AXIS = { tick: { fill: "rgb(var(--muted))", fontSize: 11 }, tickLine: false, axisLine: false } as const;
export const GRID = { stroke: "rgb(var(--line))", strokeDasharray: "0", vertical: false } as const;

export function ChartTooltip({ active, payload, label, labelFmt, rows }: { active?: boolean; payload?: { payload: Record<string, unknown> }[]; label?: string; labelFmt?: (l: string) => string; rows: { key: string; label: string; color: string; unit?: string; decimals?: number }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl border border-line bg-raised/95 px-3 py-2 text-[12.5px] shadow-xl backdrop-blur">
      <p className="mb-1 font-medium text-ink">{labelFmt ? labelFmt(String(label)) : label}</p>
      {rows.map((r) => {
        const v = p[r.key] as number | null | undefined;
        return (
          <div key={r.key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted"><span className="h-2 w-2 rounded-full" style={{ background: r.color }} />{r.label}</span>
            <span className="num text-ink">{v === null || v === undefined ? <span className="text-faint">sin registro</span> : `${fmt(v, r.decimals ?? 0)}${r.unit ? " " + r.unit : ""}`}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ChartCard({ title, subtitle, legend, table, children, className, action }: { title: string; subtitle?: React.ReactNode; legend?: { label: string; color: string; dashed?: boolean }[]; table?: { head: string[]; rows: (string | number)[][] }; children: React.ReactNode; className?: string; action?: React.ReactNode }) {
  const [showTable, setShowTable] = React.useState(false);
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader title={title} subtitle={subtitle} action={<div className="flex items-center gap-1">{action}{table && (
        <button onClick={() => setShowTable((s) => !s)} className="grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink" aria-label={showTable ? "Ver gráfica" : "Ver tabla"} title={showTable ? "Ver gráfica" : "Ver tabla"}>
          {showTable ? <BarChart2 size={16} /> : <Table2 size={16} />}
        </button>)}</div>} />
      {legend && legend.length > 1 && !showTable && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-2 md:px-5">
          {legend.map((l) => <span key={l.label} className="flex items-center gap-1.5 text-[12px] text-muted"><span className={cn("inline-block w-3", l.dashed ? "h-0 border-t-2 border-dashed" : "h-2 rounded-sm")} style={l.dashed ? { borderColor: l.color } : { background: l.color }} />{l.label}</span>)}
        </div>
      )}
      <div className="px-2 pb-3 pt-2 md:px-3">
        {showTable && table ? (
          <div className="max-h-[320px] overflow-auto px-2">
            <table className="w-full text-[12.5px]">
              <thead><tr>{table.head.map((h, i) => <th key={h} className={cn("sticky top-0 bg-surface py-1.5 font-medium text-muted", i ? "text-right" : "text-left")}>{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-line/60">{r.map((c, j) => <td key={j} className={cn("py-1.5 num", j ? "text-right" : "text-left")}>{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ) : children}
      </div>
    </Card>
  );
}
