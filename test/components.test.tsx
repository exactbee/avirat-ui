import { describe, expect, test, afterEach } from "bun:test";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { axeViolations, renderAv } from "./helpers";
import {
  Accordion, Alert, Avatar, Badge, Breadcrumb, Button, Calendar, Card, CardBody, CardTitle, Checkbox, Combobox, DataTable,
  Descriptions, Dialog, DropdownMenu, Empty, Field, FlowSteps, Form, IconButton, Input, InputNumber, Logo, Marquee, Nav,
  Pagination, Popover, Progress, ProgressRing, RadioGroup, Rate, SectionHeading, Segmented, Select, Skeleton, Slider, Statistic,
  Steps, Switch, Tabs, Tag, Textarea, Timeline, ToastProvider, Tooltip, Tree, Upload, describeUI, pageRange,
} from "../src";

afterEach(cleanup);

describe("accessibility (axe)", () => {
  test("display components have no violations", async () => {
    const { container } = renderAv(
      <main>
        <Logo />
        <SectionHeading numeral="01" label="Services" title="Four steps to a working flow" />
        <Badge tone="accent" label>New</Badge>
        <Tag onRemove={() => {}}>Retail</Tag>
        <Card><CardBody><CardTitle>Workflow automation</CardTitle><p>from ₹2,000</p></CardBody></Card>
        <Alert title="Heads up" live>Prices are starting prices.</Alert>
        <Avatar name="Asha Rawat" />
        <Progress label="Upload" value={40} />
        <ProgressRing label="Done" value={70} />
        <Skeleton width={100} />
        <Statistic label="Hours saved" value="[N]" delta="12%" trend="up" />
        <Descriptions items={[{ term: "Plan", detail: "Starter" }]} />
        <Empty title="No invoices yet" />
        <Steps items={[{ title: "Brief", status: "done" }, { title: "Build", status: "current" }, { title: "Launch" }]} />
        <FlowSteps steps={[{ title: "Booking comes in" }, { title: "Guest gets a welcome" }]} />
        <Timeline items={[{ time: "Mon", title: "Kick-off" }]} />
        <Marquee items={["n8n", "Zapier", "WhatsApp"]} />
        <Nav items={[{ label: "Home", href: "/", current: true }, { label: "Blog", href: "/blog" }]} />
        <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Blog" }]} />
        <Pagination page={2} totalPages={9} />
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  test("form components have no violations", async () => {
    const { container } = renderAv(
      <main>
        <Form toolName="request-quote" toolDescription="Ask Avirat Labs for a fixed quote">
          <Field label="Name" required><Input name="name" autoComplete="name" /></Field>
          <Field label="Details" hint="What should the workflow do?"><Textarea name="details" /></Field>
          <Field label="Service"><Select name="service" options={[{ value: "auto", label: "Automation" }, { value: "ai", label: "AI" }]} /></Field>
          <Field label="Team size"><InputNumber name="team" aria-label="team size" /></Field>
          <Field label="Budget"><Slider name="budget" /></Field>
          <Field label="City"><Combobox options={[{ value: "dd", label: "Dehradun" }]} /></Field>
          <Checkbox name="agree" label="Send me updates" />
          <Switch name="wa" label="Reply on WhatsApp" />
          <RadioGroup name="plan" legend="Plan" options={[{ value: "a", label: "Starter" }, { value: "b", label: "Growth" }]} />
          <Segmented name="period" label="Billing period" options={[{ value: "m", label: "Monthly" }, { value: "y", label: "Yearly" }]} />
          <Rate name="rating" label="Rating" />
          <Upload name="files" />
          <Button type="submit" variant="primary">Get a fixed quote →</Button>
        </Form>
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  test("interactive components have no violations", async () => {
    const { container } = renderAv(
      <main>
        <Accordion items={[{ title: "How long does it take?", content: "About two weeks." }]} exclusive />
        <Tabs label="Plans" items={[{ value: "a", label: "Monthly", content: "A" }, { value: "b", label: "Yearly", content: "B" }]} />
        <Dialog title="Book a call" trigger={<Button>Open</Button>}>Hi</Dialog>
        <Popover label="Details" trigger={<Button>More</Button>}>Text</Popover>
        <Tooltip content="Copy link"><IconButton label="Copy">⧉</IconButton></Tooltip>
        <DropdownMenu label="Actions" trigger={<Button>Actions</Button>} items={[{ label: "Edit" }, { type: "separator" }, { label: "Delete", danger: true }]} />
        <Calendar defaultValue="2026-12-11" />
        <Tree label="Files" nodes={[{ id: "a", label: "src", children: [{ id: "b", label: "index.ts" }] }]} />
        <DataTable caption="Invoices" rowKey={(r) => r.id} filterable selectable
          rows={[{ id: "1", client: "Acme", amount: 2000 }, { id: "2", client: "Bodhi", amount: 500 }]}
          columns={[{ key: "client", header: "Client", sortable: true }, { key: "amount", header: "Amount", sortable: true, align: "end" }]} />
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("behaviour", () => {
  test("Field wires label, hint and error to the control", () => {
    renderAv(<Field label="Email" hint="We reply within a day" error="Enter an email"><Input type="email" /></Field>);
    const input = screen.getByLabelText("Email");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const ids = input.getAttribute("aria-describedby")!.split(" ");
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toEqual(["We reply within a day", "Enter an email"]);
  });

  test("Tabs move with arrow keys and use roving tabindex", () => {
    renderAv(<Tabs label="Plans" items={[{ value: "a", label: "A", content: "Panel A" }, { value: "b", label: "B", content: "Panel B" }, { value: "c", label: "C", content: "Panel C", disabled: true }]} />);
    const [a, b] = screen.getAllByRole("tab");
    expect(a!.getAttribute("tabindex")).toBe("0");
    fireEvent.keyDown(a!, { key: "ArrowRight" });
    expect(b!.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(b!, { key: "ArrowRight" }); // skips disabled C, wraps to A
    expect(a!.getAttribute("aria-selected")).toBe("true");
  });

  test("Button with loading is busy and ignores clicks", () => {
    let clicks = 0;
    renderAv(<Button loading onClick={() => clicks++}>Save</Button>);
    const btn = screen.getByRole("button", { name: /Save/ });
    fireEvent.click(btn);
    expect(clicks).toBe(0);
    expect(btn.getAttribute("aria-busy")).toBe("true");
    expect(btn.getAttribute("data-state")).toBe("loading");
  });

  test("Form exposes WebMCP declarative attributes", () => {
    const { container } = renderAv(
      <Form toolName="search-services" toolDescription="Search Avirat services" toolAutoSubmit>
        <Field label="Query" agentHint="e.g. invoicing"><Input name="q" /></Field>
      </Form>,
    );
    const form = container.querySelector("form")!;
    expect(form.getAttribute("toolname")).toBe("search-services");
    expect(form.getAttribute("tooldescription")).toBe("Search Avirat services");
    expect(form.hasAttribute("toolautosubmit")).toBe(true);
    expect(container.querySelector("input[name=q]")!.getAttribute("toolparamdescription")).toBe("e.g. invoicing");
  });

  test("DataTable sorts, filters and sets aria-sort", () => {
    renderAv(
      <DataTable caption="Invoices" rowKey={(r) => r.id} filterable
        rows={[{ id: "1", client: "Bodhi", amount: 500 }, { id: "2", client: "Acme", amount: 2000 }, { id: "3", client: "Chai Co", amount: 900 }]}
        columns={[{ key: "client", header: "Client", sortable: true }, { key: "amount", header: "Amount", sortable: true }]} />,
    );
    const sortBtn = screen.getByRole("button", { name: "Client" });
    fireEvent.click(sortBtn);
    const firstCells = () => Array.from(document.querySelectorAll("tbody tr")).map((tr) => tr.children[0]!.textContent);
    expect(firstCells()).toEqual(["Acme", "Bodhi", "Chai Co"]);
    expect(sortBtn.closest("th")!.getAttribute("aria-sort")).toBe("ascending");
    fireEvent.click(sortBtn);
    expect(firstCells()).toEqual(["Chai Co", "Bodhi", "Acme"]);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "acme" } });
    expect(firstCells()).toEqual(["Acme"]);
  });

  test("Combobox filters and selects with the keyboard", () => {
    let picked: string | null = null;
    renderAv(<Combobox aria-label="City" onValueChange={(v) => (picked = v)} options={[{ value: "dd", label: "Dehradun" }, { value: "hw", label: "Haridwar" }, { value: "nt", label: "Nainital" }]} />);
    const box = screen.getByRole("combobox");
    fireEvent.change(box, { target: { value: "har" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Haridwar"]);
    fireEvent.keyDown(box, { key: "ArrowDown" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(picked).toBe("hw");
  });

  test("Calendar moves focus by day and week", () => {
    renderAv(<Calendar defaultValue="2026-12-11" />);
    const day = document.querySelector<HTMLButtonElement>('[data-date="2026-12-11"]')!;
    expect(day.closest("td")!.getAttribute("aria-selected")).toBe("true");
    expect(day.tabIndex).toBe(0);
    fireEvent.keyDown(day, { key: "ArrowDown" });
    expect(document.querySelector<HTMLButtonElement>('[data-date="2026-12-18"]')!.tabIndex).toBe(0);
  });

  test("Tree expands with ArrowRight", () => {
    renderAv(<Tree label="Files" nodes={[{ id: "src", label: "src", children: [{ id: "idx", label: "index.ts" }] }]} />);
    const item = screen.getByRole("treeitem", { name: /src/ });
    expect(item.getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(item, { key: "ArrowRight" });
    expect(item.getAttribute("aria-expanded")).toBe("true");
  });

  test("Toast announces through a live region", async () => {
    const { useToast } = await import("../src");
    function Fire() {
      const { toast } = useToast();
      return <Button onClick={() => toast({ title: "Saved", tone: "success" })}>Save</Button>;
    }
    renderAv(<ToastProvider><Fire /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const live = document.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toBe("Saved");
  });

  test("pageRange adds gaps", () => {
    expect(pageRange(5, 20)).toEqual([1, "gap", 4, 5, 6, "gap", 20]);
    expect(pageRange(1, 3)).toEqual([1, 2, 3]);
  });
});

describe("agent accessibility", () => {
  test("components carry stable data-av and data-agent-id attributes", () => {
    const { container } = renderAv(
      <>
        <Button agentId="cta-quote" agentDescription="Opens the quote form">Get a quote</Button>
        <Field label="Email" agentId="email-field"><Input type="email" defaultValue="a@b.co" /></Field>
        <Switch agentId="wa" label="WhatsApp updates" defaultChecked />
      </>,
    );
    expect(container.querySelector('[data-agent-id="cta-quote"]')!.getAttribute("data-av")).toBe("button");
    const ui = describeUI(container);
    expect(ui.map((u) => u.agentId)).toEqual(["cta-quote", "email-field", "wa"]);
    expect(ui[0]).toMatchObject({ component: "button", role: "button", name: "Get a quote", description: "Opens the quote form" });
    expect(ui[1]).toMatchObject({ component: "field", value: "a@b.co" });
    expect(ui[2]).toMatchObject({ component: "switch", value: "true" });
  });
});
