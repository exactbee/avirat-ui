import { useMemo, useState } from "react";
import { Badge, Button, Segmented } from "../src";
import { createColumnHelper, DataGrid } from "../src/table";

export type Project = {
  id: string;
  client: string;
  city: string;
  service: string;
  status: "Paid" | "Due" | "Overdue" | "Draft";
  owner: string;
  hours: number;
  amount: number;
  issued: string;
  notes: string;
};

const CLIENTS = ["Kesar Foods", "Nilgiri Tea Co", "Ganga Textiles", "Saffron Labs", "Monsoon Travels", "Lotus Clinics", "Indus Motors", "Peepal Schools", "Chai Point Studio", "Deccan Steel", "Marigold Events", "Banyan Finance", "Coral Hotels", "Himalaya Outdoors", "Teal Pharma", "Rangoli Crafts"];
const CITIES = ["Pune", "Mumbai", "Bengaluru", "Delhi", "Ahmedabad", "Hyderabad", "Chennai", "Kolkata", "Jaipur", "Dehradun"];
const SERVICES = ["Website", "Mobile app", "Brand identity", "Automation", "Data dashboard", "AI assistant", "Support plan"];
const OWNERS = ["Asha Rawat", "Kabir Mehta", "Ira Sen", "Dev Malhotra", "Meera Iyer", "Arjun Nair"];
const STATUSES: Project["status"][] = ["Paid", "Paid", "Paid", "Due", "Due", "Overdue", "Draft"];

/** Deterministic, realistic rows (same on every load). */
export function makeProjects(n: number): Project[] {
  let seed = 20261211;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]!;
  const start = Date.UTC(2025, 0, 1);
  return Array.from({ length: n }, (_, i) => {
    const service = pick(SERVICES);
    const hours = Math.round(8 + rnd() * (service === "Support plan" ? 30 : 220));
    return {
      id: `AV-${String(i + 1).padStart(5, "0")}`,
      client: pick(CLIENTS),
      city: pick(CITIES),
      service,
      status: pick(STATUSES),
      owner: pick(OWNERS),
      hours,
      amount: hours * (1800 + Math.round(rnd() * 12) * 100),
      issued: new Date(start + Math.floor(rnd() * 700) * 86400000).toISOString().slice(0, 10),
      notes: rnd() < 0.15 ? "Client asked for a phased rollout, with a review after the first milestone." : "",
    };
  });
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const TONE: Record<Project["status"], "mint" | "marigold" | "accent" | "periwinkle"> = { Paid: "mint", Due: "marigold", Overdue: "accent", Draft: "periwinkle" };

const col = createColumnHelper<Project>();
const columns = [
  col.accessor("id", { header: "Project", size: 120, meta: { label: "Project" } }),
  col.accessor("client", { header: "Client", size: 190, enableGrouping: true, meta: { filter: "text" } }),
  col.accessor("city", { header: "City", size: 130, meta: { filter: "select" } }),
  col.accessor("service", { header: "Service", size: 160, meta: { filter: "select" } }),
  col.accessor("status", {
    header: "Status",
    size: 130,
    cell: (c) => <Badge tone={TONE[c.getValue()]}>{c.getValue()}</Badge>,
    meta: { filter: "select", editable: true, editor: "select", options: ["Paid", "Due", "Overdue", "Draft"] },
  }),
  col.accessor("owner", { header: "Owner", size: 150, enableGrouping: true, meta: { filter: "select" } }),
  col.accessor("hours", { header: "Hours", size: 100, aggregationFn: "sum", meta: { align: "end", filter: "range", editable: true } }),
  col.accessor("amount", { header: "Amount", size: 150, aggregationFn: "sum", meta: { align: "end", filter: "range", format: (v: number) => inr.format(v) } }),
  col.accessor("issued", { header: "Issued", size: 130, meta: { align: "end" } }),
];

export function GridDemo() {
  const [size, setSize] = useState("5000");
  const [mode, setMode] = useState<"ready" | "loading" | "error">("ready");
  const base = useMemo(() => makeProjects(Number(size)), [size]);
  const [edits, setEdits] = useState<Record<string, Partial<Project>>>({});
  const data = useMemo(() => base.map((r) => (edits[r.id] ? { ...r, ...edits[r.id] } : r)), [base, edits]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <Segmented name="grid-size" label="Rows" value={size} onValueChange={setSize} options={[{ value: "60", label: "60" }, { value: "5000", label: "5,000" }, { value: "50000", label: "50,000" }]} agentId="grid-size" />
        <Segmented
          name="grid-state"
          label="State"
          value={mode}
          onValueChange={(v) => setMode(v as typeof mode)}
          options={[{ value: "ready", label: "Ready" }, { value: "loading", label: "Loading" }, { value: "error", label: "Error" }]}
          agentId="grid-state"
        />
      </div>
      <DataGrid<Project>
        data={mode === "loading" ? [] : data}
        columns={columns}
        getRowId={(r) => r.id}
        caption="Client projects"
        description="Studio projects since January 2025. Click a header to sort, open View for columns and grouping, or double-click Status to edit."
        agentId="projects"
        selectable
        groupable
        loading={mode === "loading"}
        error={mode === "error" ? "The project service didn’t answer. Nothing was lost." : undefined}
        onRetry={() => setMode("ready")}
        renderDetail={(r) => (
          <div style={{ display: "grid", gap: 4 }}>
            <strong>
              {r.service} for {r.client}, {r.city}
            </strong>
            <span>
              {r.owner} logged {r.hours} hours. {r.notes || "No notes yet."}
            </span>
          </div>
        )}
        onCellEdit={(id, column, value) => setEdits((e) => ({ ...e, [id]: { ...e[id], [column]: value } }))}
        initialState={{ sorting: [{ id: "issued", desc: true }] }}
        bulkActions={({ ids }) => (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setEdits((e) => ({ ...e, ...Object.fromEntries(ids.map((id) => [id, { ...e[id], status: "Paid" as const }])) }))}
          >
            Mark as paid
          </Button>
        )}
        toolbar={
          Object.keys(edits).length ? (
            <Button size="sm" variant="ghost" onClick={() => setEdits({})}>
              Undo {Object.keys(edits).length} edit{Object.keys(edits).length === 1 ? "" : "s"}
            </Button>
          ) : null
        }
      />
    </div>
  );
}
