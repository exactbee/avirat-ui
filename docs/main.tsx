import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Accordion, AgentInspector, Alert, Avatar, AvatarGroup, Badge, BadgeCount, Band, Breadcrumb, Button, ButtonGroup, Calendar, Card, CardBar,
  CardBody, CardFooter, CardTitle, Carousel, Checkbox, Combobox, CommandPalette, Container, DataTable, DatePicker, Descriptions, Dialog,
  DialogClose, Drawer, DropdownMenu, Empty, Field, FlowSteps, Footer, Form, FormTable, Header, Highlight, IconButton, Icon, Input,
  InputGroup, InputNumber, Kbd, Logo, Marquee, Nav, Pagination, Popover, Progress, ProgressRing, RadioGroup, Rate, SealStamp,
  SectionHeading, Segmented, Select, Separator, Skeleton, Slider, Spinner, Statistic, Steps, Switch, Tabs, Tag, Textarea, Tilt3D,
  Timeline, ToastProvider, Tooltip, Tree, Upload, UtilityBar, AviratRoot, describeUI, supports, useToast, useTheme, ModeToggle, ThemePicker, createTheme, tokenVars,
  WashiPaper, TornPaper, InkBleed, trackInkBleed, SeasonPicker, MotionToggle, SeasonalAmbience, Reveal, InkTransition, startInkTransition, BrushStroke,
  AgentPlayground, seasonFor, type AgentStep,
} from "../src";
import { BrutalBox, LanternHero, OrigamiCard, Scene3D, SealTile } from "../src/three";
import { GridDemo } from "./grid-demo";

const INSTALL = `bun add @exactbee/avirat-ui
# optional, for 3D views
bun add three @react-three/fiber@9`;

const USAGE = `import "@exactbee/avirat-ui/fonts.css";
import "@exactbee/avirat-ui/styles.css";
import { AviratRoot, Button, Form, Field, Input } from "@exactbee/avirat-ui";

export default function App() {
  return (
    <AviratRoot theme="washi">
      <Form toolName="request-quote" toolDescription="Ask for a fixed quote">
        <Field label="Your name" required><Input name="name" /></Field>
        <Button type="submit" variant="primary" iconEnd="→">Get a fixed quote</Button>
      </Form>
    </AviratRoot>
  );
}`;

const invoices = [
  { id: "INV-104", client: "Mountain Homestay", service: "Booking automation", amount: 2000, status: "Paid" },
  { id: "INV-105", client: "Chai Co", service: "WhatsApp replies", amount: 3500, status: "Due" },
  { id: "INV-106", client: "Bodhi Tutors", service: "Fee reminders", amount: 2500, status: "Paid" },
  { id: "INV-107", client: "Ganga Retail", service: "Stock sync", amount: 6000, status: "Draft" },
  { id: "INV-108", client: "Pahadi Crafts", service: "Order emails", amount: 2000, status: "Due" },
  { id: "INV-109", client: "Doon Clinic", service: "Appointment SMS", amount: 4500, status: "Paid" },
  { id: "INV-110", client: "Kumaon Treks", service: "Lead capture", amount: 3000, status: "Due" },
];

function CopyBlock({ code, label }: { code: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Card variant="flat">
      <CardBar tone="sand">
        <span>{label}</span>
        <Button
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setDone(true);
              setTimeout(() => setDone(false), 1500);
            } catch {
              setDone(false);
            }
          }}
        >
          {done ? "Copied ✓" : "Copy"}
        </Button>
      </CardBar>
      <pre style={{ margin: 0, padding: 18, overflowX: "auto", fontSize: 13, lineHeight: 1.6, background: "var(--av-surface)" }}>
        <code>{code}</code>
      </pre>
    </Card>
  );
}

function ToastDemo() {
  const { toast } = useToast();
  return (
    <ButtonGroup>
      <Button onClick={() => toast({ title: "Workflow saved", description: "It runs every morning at 9.", tone: "success" })}>Success toast</Button>
      <Button onClick={() => toast({ title: "Couldn't reach WhatsApp", description: "We'll retry in 5 minutes.", tone: "danger", action: { label: "Retry now", onClick: () => toast("Retrying…") } })}>
        Error toast
      </Button>
    </ButtonGroup>
  );
}

function AgentPanel() {
  const [out, setOut] = useState<string>("");
  return (
    <Card>
      <CardBar tone="marigold">
        <span>What an AI agent sees</span>
        <Badge tone={supports.webmcp ? "mint" : "surface"}>{supports.webmcp ? "WebMCP on" : "WebMCP off in this browser"}</Badge>
      </CardBar>
      <CardBody>
        <p style={{ margin: 0 }}>
          Every component carries <code>data-av</code>, an optional <code>data-agent-id</code>, its state and its accessible name. With WebMCP enabled, the
          page also offers tools: the quote form below, and a read-only <code>list-ui-elements</code> tool.
        </p>
        <ButtonGroup>
          <Button variant="dark" agentId="show-agent-view" agentDescription="Shows the labelled UI as JSON" onClick={() => setOut(JSON.stringify(describeUI(document), null, 2))}>
            Show labelled elements
          </Button>
          {out && <Button onClick={() => setOut("")}>Clear</Button>}
        </ButtonGroup>
        {out && (
          <pre style={{ margin: 0, maxBlockSize: 320, overflow: "auto", fontSize: 12, padding: 12, border: "2px solid var(--av-ink)", borderRadius: 5, background: "var(--av-field)", color: "var(--av-ink)" }}>
            {out}
          </pre>
        )}
      </CardBody>
    </Card>
  );
}

function ResponsivePreview() {
  const [size, setSize] = useState<"off" | "phone" | "tablet">("off");
  const widths = { phone: 375, tablet: 768 } as const;
  if (new URLSearchParams(location.search).has("preview")) return <Alert tone="quiet">You're looking at the preview.</Alert>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Segmented
        name="preview"
        label="Preview width"
        value={size}
        onValueChange={(v) => setSize(v as typeof size)}
        options={[
          { value: "off", label: "Off" },
          { value: "phone", label: "Phone 375px" },
          { value: "tablet", label: "Tablet 768px" },
        ]}
      />
      {size !== "off" && (
        <div style={{ overflowX: "auto", paddingBottom: 8 }}>
          <iframe
            title={`This page at ${widths[size]}px wide`}
            src={`${location.pathname}?preview=${size}`}
            style={{ inlineSize: widths[size], blockSize: 640, border: "2px solid var(--av-ink)", borderRadius: 5, boxShadow: "var(--av-shadow-md)", background: "var(--av-paper)" }}
          />
        </div>
      )}
    </div>
  );
}

const PLAYGROUND_STEPS: AgentStep[] = [
  { do: "say", text: "I'll book a discovery call for Asha." },
  { do: "fill", target: "call-name", value: "Asha Rawat", note: "Type the name" },
  { do: "fill", target: "call-email", value: "asha@example.com", note: "Type the email" },
  { do: "fill", target: "call-topic", value: "ai", note: "Choose AI assistant as the topic" },
  { do: "click", target: "call-reminder", note: "Turn on the reminder" },
  { do: "check", target: "call-reminder", expect: { value: "true" }, note: "Check the reminder is on" },
  { do: "click", target: { component: "button", name: "Book the call" }, note: "Press Book the call" },
  { do: "waitFor", target: "call-confirmation", note: "Wait for the confirmation" },
  { do: "check", target: "call-confirmation", expect: { name: "Asha Rawat" }, note: "Check it names Asha" },
];

function PlaygroundStage() {
  const [booked, setBooked] = useState<string | null>(null);
  return (
    <Card>
      <CardBar tone="marigold">
        <span>Book a discovery call</span>
      </CardBar>
      <CardBody>
        <Form
          onSubmit={(e, data) => {
            e.preventDefault();
            setBooked(String(data.get("name")));
          }}
        >
          <Field label="Name" required>
            <Input name="name" agentId="call-name" autoComplete="off" />
          </Field>
          <Field label="Email" required>
            <Input name="email" type="email" agentId="call-email" autoComplete="off" />
          </Field>
          <Field label="Topic">
            <Select
              name="topic"
              agentId="call-topic"
              defaultValue="automation"
              options={[
                { value: "automation", label: "Workflow automation" },
                { value: "ai", label: "AI assistant" },
                { value: "site", label: "Website" },
              ]}
            />
          </Field>
          <Checkbox name="reminder" label="Send me a reminder the day before" agentId="call-reminder" />
          <Button type="submit" variant="primary">
            Book the call
          </Button>
        </Form>
        {booked && (
          <Alert tone="success" title="Call booked" live agentId="call-confirmation" style={{ marginTop: 16 }}>
            Thanks, {booked}. We'll email a time.
          </Alert>
        )}
      </CardBody>
    </Card>
  );
}

function Playground() {
  const [key, setKey] = useState(0);
  return (
    <AgentPlayground steps={PLAYGROUND_STEPS} onReset={() => setKey((k) => k + 1)} agentId="playground">
      <PlaygroundStage key={key} />
    </AgentPlayground>
  );
}

const MOTION_PANELS: Record<string, { title: string; body: string }> = {
  morning: { title: "Morning", body: "Reports arrive at 9 and wait in your inbox." },
  noon: { title: "Noon", body: "Orders sync with your stock sheet every hour." },
  night: { title: "Night", body: "Backups run while everyone sleeps." },
};

function MotionDemo() {
  const [panel, setPanel] = useState("morning");
  const { theme, setTheme } = useTheme();
  const p = MOTION_PANELS[panel]!;
  return (
    <div style={grid(300)}>
      <Card variant="flat">
        <CardBody style={{ display: "grid", gap: 16 }}>
          <Segmented
            name="motion-demo-panel"
            label="Time of day"
            value={panel}
            onValueChange={setPanel}
            options={Object.entries(MOTION_PANELS).map(([value, v]) => ({ value, label: v.title }))}
            agentId="motion-demo-panel"
          />
          <InkTransition transitionKey={panel} agentId="motion-demo-wipe">
            <TornPaper tone="sand" edge="bottom" flat>
              <strong className="av-display" style={{ fontSize: 22 }}>{p.title}</strong>
              <p style={{ margin: "8px 0 0" }}>{p.body}</p>
            </TornPaper>
          </InkTransition>
        </CardBody>
      </Card>
      <div style={{ display: "grid", gap: 16 }}>
        <h3 className="av-display" style={{ margin: 0, fontSize: 25, display: "inline-grid", justifySelf: "start" }}>
          Slow, soft and optional
          <BrushStroke />
        </h3>
        <p style={{ margin: 0 }}>
          Content rises gently into view, panels change with a brush-stroke wipe, and whole-page changes can use the browser's View Transitions. All of it
          switches off when someone's device asks for less motion, or with the switch below.
        </p>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span className="av-eyebrow">Motion</span>
          <MotionToggle />
        </div>
        <Button onClick={() => startInkTransition(() => setTheme(theme === "snow" ? "washi" : "snow"))} agentId="page-wipe">
          {theme === "snow" ? "Wipe back to washi" : "Wipe the page to snow"}
        </Button>
      </div>
    </div>
  );
}

function Section({ n, label, title, id, children, band }: { n: string; label: string; title: string; id: string; children: React.ReactNode; band?: 1 | 2 | 3 }) {
  const inner = (
    <Container style={{ display: "flex", flexDirection: "column", gap: 40, paddingBlock: "clamp(52px, 8vw, 96px)" }}>
      <SectionHeading numeral={n} label={label} title={title} id={id} />
      {children}
    </Container>
  );
  return band ? (
    <Band tone={band} aria-labelledby={id}>
      {inner}
    </Band>
  ) : (
    <section aria-labelledby={id}>{inner}</section>
  );
}

const grid = (min = 280): React.CSSProperties => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))`, gap: 24, alignItems: "start" });

const forest = createTheme("forest", {
  light: { paper: "#EEF4EC", "band-1": "#DCEBD8", "band-2": "#F7FBF2", "band-3": "#E4EEF7", accent: "#5FBF86", sand: "#DDE8D7" },
  dark: { paper: "#0E1510", "band-1": "#132019", "band-2": "#111A13", "band-3": "#14202A", accent: "#5FBF86", sand: "#1C2A20" },
  tokens: { "radius-base": "9px" },
});

function App() {
  return (
    <AviratRoot theme="washi" mode="system" storageKey="avirat-demo-mode" themes={[forest]} style={{ minHeight: "100vh" }}>
      <Page />
    </AviratRoot>
  );
}

function Page() {
  const { setTheme, setMode } = useTheme();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [page, setPage] = useState(3);
  const [sent, setSent] = useState<string | null>(null);

  return (
    <>
      <ToastProvider>
        <AgentInspector />
        <UtilityBar start="Avirat UI · the Avirat Labs design system for React" end="v0.1.0 · Bun and npm" />
        <Header
          logo={<Logo href="#top" sub="UI" />}
          nav={
            <Nav
              items={[
                { label: "Install", href: "#install", current: true },
                { label: "Actions", href: "#actions" },
                { label: "Forms", href: "#forms" },
                { label: "Overlays", href: "#overlays" },
                { label: "Data", href: "#data" },
                { label: "3D", href: "#three" },
                { label: "Theming", href: "#theming" },
                { label: "Agents", href: "#agents" },
                { label: "Responsive", href: "#responsive" },
                { label: "Paper", href: "#paper" },
                { label: "Seasons", href: "#seasons" },
                { label: "Playground", href: "#playground" },
                { label: "Big data", href: "#big-data" },
              ]}
            />
          }
          cta={
            <Button variant="primary" size="sm" onClick={() => setCmdOpen(true)}>
              Search <Kbd>⌘K</Kbd>
            </Button>
          }
        />

        <main id="top">
          {/* Hero */}
          <Container style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))", gap: 48, alignItems: "center", paddingBlock: "clamp(48px, 8vw, 96px)" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <ButtonGroup>
                <Badge tone="marigold" label>Component library</Badge>
                <Badge tone="mint" label>WCAG 2.2 AA</Badge>
                <Badge tone="periwinkle" label>WebMCP ready</Badge>
              </ButtonGroup>
              <h1 style={{ fontSize: "clamp(40px, 5.6vw, 74px)", lineHeight: 1.25 }}>
                Build pages that <Highlight>never stop</Highlight> working.
              </h1>
              <p style={{ fontSize: 17, lineHeight: 2, margin: 0, maxWidth: 560 }}>
                Avirat UI turns the Avirat Labs look into React components: washi paper, ink borders and hard shadows, built on native HTML so people,
                screen readers and AI agents can all use them.
              </p>
              <ButtonGroup>
                <Button variant="dark" href="#install" iconEnd="→">
                  Install with Bun
                </Button>
                <Button href="#agents">See the agent view</Button>
              </ButtonGroup>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <span className="av-eyebrow">Theme</span>
                <ThemePicker
                  label="Page theme"
                  options={[
                    { value: "washi", label: "Washi" },
                    { value: "pastel", label: "Pastel" },
                    { value: "sky", label: "Sky" },
                    { value: "forest", label: "Forest (custom)" },
                  ]}
                />
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <span className="av-eyebrow">Mode</span>
                <ModeToggle />
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <span className="av-eyebrow">Season</span>
                <SeasonPicker label="Seasonal theme" />
              </div>
            </div>
            <Scene3D label="A turning Avirat seal tile in 3D" description="An orange tile with a cream face and thick ink edges, beside a marigold cube and a mint slab" height={420}>
              <SealTile position={[0, 0.2, 0]} />
              <BrutalBox size={[0.8, 0.8, 0.8]} color="marigold" position={[1.4, -0.6, -0.4]} />
              <BrutalBox size={[1.6, 0.18, 1.2]} color="mint" position={[-0.8, -1.1, 0.2]} />
            </Scene3D>
          </Container>

          <Marquee items={["React 19", "TypeScript", "Bun", "WebMCP", "Popover API", "Anchor positioning", "Customizable select", "View-ready CSS", "Three.js"]} label="Built with" />

          <Section n="01" label="Start" title="Install it with Bun" id="install">
            <div style={grid(340)}>
              <CopyBlock label="Install" code={INSTALL} />
              <CopyBlock label="Use" code={USAGE} />
            </div>
            <FlowSteps steps={[{ caption: "STEP 1", title: "bun add @exactbee/avirat-ui" }, { caption: "STEP 2", title: "Import styles.css" }, { caption: "STEP 3", title: "Wrap in <AviratRoot>" }, { caption: "DONE", title: "Ship accessible pages" }]} />
          </Section>

          <Section n="02" label="Actions" title="Buttons, badges and cards" id="actions" band={1}>
            <ButtonGroup>
              <Button variant="primary" iconEnd="→">Free consultation</Button>
              <Button variant="dark">Get a fixed quote</Button>
              <Button variant="marigold">Most chosen</Button>
              <Button>Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button loading>Saving</Button>
              <Button disabled>Disabled</Button>
              <Tooltip content="Copy the page link">
                <IconButton label="Copy link">⧉</IconButton>
              </Tooltip>
              <BadgeCount count={3}>
                <IconButton label="Notifications, 3 new">
                  <Icon name="info" />
                </IconButton>
              </BadgeCount>
            </ButtonGroup>
            <ButtonGroup>
              <Badge tone="accent" label>Services</Badge>
              <Badge tone="marigold">Most chosen</Badge>
              <Tag tone="mint" onRemove={() => {}}>Development</Tag>
              <Tag tone="periwinkle" onRemove={() => {}}>Accountants</Tag>
              <Badge tone="dark">New</Badge>
            </ButtonGroup>
            <div style={grid()}>
              <Card lift>
                <CardBar>
                  <span>Automation</span>
                  <span>from ₹2,000</span>
                </CardBar>
                <CardBody>
                  <CardTitle>Workflow automation</CardTitle>
                  <p style={{ margin: 0 }}>Connect your apps so data moves on its own.</p>
                  <ul style={{ margin: 0, paddingInlineStart: 18, fontSize: 14 }}>
                    <li>Auto-invoicing and payment reminders</li>
                    <li>Booking comes in → guest gets a welcome</li>
                  </ul>
                </CardBody>
                <CardFooter>
                  <Button variant="primary" size="sm" iconEnd="→">Get a quote</Button>
                </CardFooter>
              </Card>
              <Card variant="dark">
                <CardBar tone="marigold">
                  <span>AI service</span>
                </CardBar>
                <CardBody>
                  <CardTitle>AI assistants</CardTitle>
                  <p style={{ margin: 0 }}>Answer customer questions in your tone, around the clock.</p>
                  <AvatarGroup>
                    <Avatar name="Asha Negi" />
                    <Avatar name="Ravi Bisht" tone="periwinkle" />
                    <Avatar name="Meera Joshi" tone="marigold" />
                  </AvatarGroup>
                </CardBody>
              </Card>
              <Tilt3D depth="40px">
                <Card variant="hero">
                  <CardBody style={{ alignItems: "center", textAlign: "center" }}>
                    <div className="av-tilt__layer">
                      <SealStamp />
                    </div>
                    <CardTitle>CSS 3D tilt</CardTitle>
                    <p style={{ margin: 0, fontSize: 14 }}>No WebGL. Off for touch and reduced motion.</p>
                  </CardBody>
                </Card>
              </Tilt3D>
            </div>
            <div style={grid(220)}>
              <Statistic label="Hours saved a week" value="[N]" delta="from your first flow" />
              <Statistic label="Starting price" value="₹2,000~" />
              <Progress label="Setup" value={68} />
              <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                <ProgressRing label="Tests passing" value={100} />
                <Spinner label="Loading example" />
              </div>
            </div>
            <div style={grid(320)}>
              <Alert title="Prices are starting prices">Unknown values stay as placeholders like [PRICE].</Alert>
              <Alert tone="success" title="Flow is running">Last run 2 minutes ago.</Alert>
              <Alert tone="danger" title="Payment reminder failed">The phone number looks incomplete.</Alert>
              <Alert tone="info" onDismiss={() => {}}>You can dismiss this note.</Alert>
            </div>
          </Section>

          <Section n="03" label="Forms" title="Forms that agents can fill" id="forms">
            <div style={grid(360)}>
              <Card variant="hero">
                <CardBar>
                  <span>Request a quote</span>
                  <Badge tone="surface">WebMCP tool</Badge>
                </CardBar>
                <CardBody>
                  <Form
                    toolName="request-quote"
                    toolDescription="Sends Avirat Labs a request for a fixed-price quote on a workflow automation project."
                    onSubmit={(e, data) => {
                      e.preventDefault();
                      setSent(String(data.get("name") || "you"));
                    }}
                    onAgentSubmit={(data) => ({ ok: true, message: `Quote request saved for ${data.get("name")}. The team replies within one working day.` })}
                  >
                    <Field label="Your name" required agentHint="The person's full name">
                      <Input name="name" autoComplete="name" />
                    </Field>
                    <Field label="Email" required hint="We reply within one working day.">
                      <Input name="email" type="email" autoComplete="email" />
                    </Field>
                    <Field label="Service">
                      <Select
                        name="service"
                        defaultValue="automation"
                        options={[
                          { value: "automation", label: "Workflow automation" },
                          { value: "ai", label: "AI assistant" },
                          { value: "dev", label: "Website or app" },
                        ]}
                      />
                    </Field>
                    <Field label="What should it do?" optional agentHint="e.g. send a WhatsApp welcome when a booking comes in">
                      <Textarea name="details" />
                    </Field>
                    <Checkbox name="updates" label="Send me the monthly newsletter" />
                    <Button type="submit" variant="primary" block iconEnd="→">
                      Get a fixed quote
                    </Button>
                    {sent && <Alert tone="success" live>Thanks, {sent}. This demo doesn't send anything.</Alert>}
                  </Form>
                </CardBody>
              </Card>
              <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                <Field label="City" hint="Type to filter">
                  <Combobox
                    options={[
                      { value: "dehradun", label: "Dehradun" },
                      { value: "haridwar", label: "Haridwar" },
                      { value: "rishikesh", label: "Rishikesh" },
                      { value: "nainital", label: "Nainital" },
                      { value: "almora", label: "Almora" },
                    ]}
                  />
                </Field>
                <Field label="Start date">
                  <DatePicker min="2026-01-01" />
                </Field>
                <Field label="Team size">
                  <InputNumber aria-label="team size" min={1} max={50} defaultValue={5} />
                </Field>
                <Field label="Monthly budget">
                  <Slider min={2000} max={50000} step={500} defaultValue={8000} formatValue={(v) => `₹${v.toLocaleString("en-IN")}`} />
                </Field>
                <Field label="Website">
                  <InputGroup before="https://">
                    <Input placeholder="yourshop.in" />
                  </InputGroup>
                </Field>
                <RadioGroup name="contact" legend="Contact me by" orientation="horizontal" defaultValue="wa" options={[{ value: "wa", label: "WhatsApp" }, { value: "email", label: "Email" }, { value: "call", label: "Call" }]} />
                <Switch label="Auto-retry failed runs" defaultChecked />
                <Rate name="rate" label="How did we do?" defaultValue={4} />
                <Upload name="files" multiple maxSizeMB={10} hint="PDF or images, up to 10 MB each" />
              </div>
            </div>
            <FormTable
              rows={[
                { label: "Company", required: true, htmlFor: "ft-company", control: <Input id="ft-company" /> },
                { label: "Phone", htmlFor: "ft-phone", control: <Input id="ft-phone" type="tel" autoComplete="tel" /> },
              ]}
            />
          </Section>

          <Section n="04" label="Overlays" title="Dialogs, menus and popovers" id="overlays" band={2}>
            <p style={{ margin: 0, maxWidth: 680 }}>
              Built on native <code>&lt;dialog&gt;</code>, the popover API and CSS anchor positioning, with small fallbacks. Focus, Esc and light dismiss
              behave the way the browser does.
            </p>
            <ButtonGroup>
              <Dialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                trigger={<Button variant="dark">Open dialog</Button>}
                title="Book a free call"
                description="Pick a time and we'll send a calendar invite."
                footer={
                  <>
                    <DialogClose>
                      <Button>Cancel</Button>
                    </DialogClose>
                    <Button variant="primary" onClick={() => setDialogOpen(false)}>
                      Confirm
                    </Button>
                  </>
                }
              >
                <Calendar defaultValue="2026-12-15" />
              </Dialog>
              <Drawer trigger={<Button>Open drawer</Button>} title="Filters" side="end">
                <Checkbox label="Paid" defaultChecked />
                <Checkbox label="Due" />
                <Checkbox label="Draft" />
              </Drawer>
              <Popover trigger={<Button>Popover</Button>} label="Plan details">
                <strong>Starter plan</strong>
                <p style={{ margin: "6px 0 0" }}>One workflow, set up in a week, from ₹2,000.</p>
              </Popover>
              <DropdownMenu
                label="Workflow actions"
                trigger={<Button iconEnd="↓">Actions</Button>}
                items={[
                  { type: "label", label: "Workflow" },
                  { label: "Run now", shortcut: "⌘R", id: "run" },
                  { label: "Duplicate", id: "dup" },
                  { label: "Rename", id: "rename" },
                  { type: "separator" },
                  { label: "Delete", danger: true, id: "delete" },
                ]}
              />
              <Button onClick={() => setCmdOpen(true)}>
                Command palette <Kbd>⌘K</Kbd>
              </Button>
              <ToastDemo />
            </ButtonGroup>
            <Accordion
              exclusive
              mark="Q"
              items={[
                { title: "How long does a first workflow take?", content: <p>Most take one to two weeks, depending on the apps involved.</p>, defaultOpen: true },
                { title: "Do I need to change my tools?", content: <p>No. We connect the apps you already use.</p> },
                { title: "What does it cost?", content: <p>Tasks start from ₹2,000. You get a fixed quote first.</p> },
              ]}
            />
            <Tabs
              label="Plan details"
              items={[
                { value: "monthly", label: "Monthly", content: <Descriptions items={[{ term: "Price", detail: "from ₹2,000 a month" }, { term: "Support", detail: "WhatsApp, weekdays" }]} /> },
                { value: "yearly", label: "Yearly", content: <Descriptions items={[{ term: "Price", detail: "[PRICE] a year" }, { term: "Support", detail: "Priority" }]} /> },
                { value: "custom", label: "Custom", content: <Empty title="Let's talk" action={<Button variant="primary" size="sm">Book a call</Button>} /> },
              ]}
            />
          </Section>

          <Section n="05" label="Data" title="Tables, trees and timelines" id="data">
            <DataTable
              caption="Invoices"
              rows={invoices}
              rowKey={(r) => r.id}
              filterable
              selectable
              pageSize={5}
              striped
              columns={[
                { key: "id", header: "Invoice", sortable: true },
                { key: "client", header: "Client", sortable: true },
                { key: "service", header: "Service" },
                { key: "amount", header: "Amount", sortable: true, align: "end", cell: (r) => `₹${r.amount.toLocaleString("en-IN")}` },
                { key: "status", header: "Status", sortable: true, cell: (r) => <Badge tone={r.status === "Paid" ? "mint" : r.status === "Due" ? "marigold" : "surface"}>{r.status}</Badge> },
              ]}
            />
            <div style={grid(300)}>
              <Card>
                <CardBar tone="sand">
                  <span>Project files</span>
                </CardBar>
                <CardBody>
                  <Tree
                    label="Project files"
                    defaultExpanded={["src"]}
                    nodes={[
                      { id: "src", label: "src", children: [{ id: "components", label: "components", children: [{ id: "button", label: "Button.tsx" }] }, { id: "tokens", label: "tokens.ts" }] },
                      { id: "docs", label: "docs" },
                      { id: "pkg", label: "package.json" },
                    ]}
                  />
                </CardBody>
              </Card>
              <Card>
                <CardBar tone="sand">
                  <span>Project timeline</span>
                </CardBar>
                <CardBody>
                  <Timeline
                    items={[
                      { time: "Week 1", title: "Brief and fixed quote" },
                      { time: "Week 2", title: "Build and test the flow" },
                      { time: "Week 3", title: "Go live, then monthly check-ins" },
                    ]}
                  />
                </CardBody>
              </Card>
              <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
                <Steps items={[{ title: "Brief", status: "done" }, { title: "Build", status: "current" }, { title: "Launch" }]} />
                <Breadcrumb items={[{ label: "Home", href: "#top" }, { label: "Services", href: "#actions" }, { label: "Automation" }]} />
                <Pagination page={page} totalPages={12} onPageChange={setPage} />
                <Separator />
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <Skeleton height={20} width="60%" />
                  <Skeleton height={14} />
                  <Skeleton height={14} width="80%" />
                </div>
              </div>
            </div>
            <Carousel
              label="Client stories"
              slideSize="min(360px, 85%)"
              slides={["Mountain Homestay", "Chai Co", "Bodhi Tutors", "Doon Clinic"].map((n) => (
                <Card key={n} variant="flat">
                  <CardBody>
                    <CardTitle>{n}</CardTitle>
                    <p style={{ margin: 0 }}>[Case study text goes here.]</p>
                  </CardBody>
                </Card>
              ))}
            />
          </Section>

          <Section n="06" label="3D" title="3D views people can use" id="three" band={3}>
            <div style={grid(340)}>
              <Scene3D label="A row of three blocks" description="Three blocks in coral, marigold and periwinkle, standing like a bar chart" autoRotate={false} height={320}>
                <BrutalBox size={[0.7, 1.0, 0.7]} color="accent" position={[-1, -0.5, 0]} />
                <BrutalBox size={[0.7, 1.8, 0.7]} color="marigold" position={[0, -0.1, 0]} />
                <BrutalBox size={[0.7, 1.4, 0.7]} color="periwinkle" position={[1, -0.3, 0]} />
              </Scene3D>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <p style={{ margin: 0 }}>
                  Each scene is a labelled, focusable region with a text description. Arrow keys turn it, R resets it, and a visible button does the same.
                  Auto-rotation stops when someone asks their device for less motion, and a text fallback appears when WebGL isn't available.
                </p>
                <Alert tone="quiet" title="Lives in its own entry">
                  Import from <code>@exactbee/avirat-ui/three</code>, so apps that don't use 3D never load Three.js.
                </Alert>
              </div>
            </div>
          </Section>

          <Section n="07" label="Theming" title="Light, dark and your own theme" id="theming">
            <div style={grid(340)}>
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <p style={{ margin: 0 }}>
                  Every theme has a light and a dark version. <code>mode="system"</code> follows the device and changes live; the switch above
                  overrides it and is remembered. In dark mode the paper goes deep, ink turns cream, and the bright fills stay bright with dark text,
                  like stickers.
                </p>
                <ButtonGroup>
                  <ModeToggle label="Colour mode (second copy)" agentId="color-mode-2" />
                </ButtonGroup>
                <Alert tone="info" title="Cascade layers">
                  The library's CSS sits in layers, so any CSS you write wins without <code>!important</code>.
                </Alert>
                <Card style={tokenVars({ accent: "#2F2F8F", "radius-base": "14px", "shadow-md": "5px 5px 0 #2F2F8F" })}>
                  <CardBar>
                    <span>tokenVars on one card</span>
                  </CardBar>
                  <CardBody>
                    <p style={{ margin: 0 }}>This card changes its own accent, corners and shadow with inline token overrides.</p>
                    <Button variant="primary" size="sm" style={{ color: "#fff" }}>Only this card changes</Button>
                  </CardBody>
                </Card>
              </div>
              <CopyBlock
                label="createTheme"
                code={`import { createTheme, AviratRoot, ModeToggle } from "@exactbee/avirat-ui";

const forest = createTheme("forest", {
  extends: "washi",
  light: { paper: "#EEF4EC", accent: "#5FBF86" },
  dark:  { paper: "#0E1510" },
  tokens: { "radius-base": "9px" },
});

<AviratRoot theme="forest" themes={[forest]}
            mode="system" storageKey="color-mode">
  <ModeToggle />
  {app}
</AviratRoot>

/* or plain CSS — your rules always win */
:root { --av-radius-base: 10px; }
[data-mode="dark"] { --av-paper: #0B0B0B; }`}
              />
            </div>
          </Section>

          <Section n="08" label="Agents" title="Built for agents to use and test" id="agents" band={1}>
            <div style={grid(340)}>
              <AgentPanel />
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <Steps
                  orientation="vertical"
                  items={[
                    { title: "Roles and names first", description: "Native controls and real labels, so getByRole works everywhere.", status: "done" },
                    { title: "Stable test ids", description: "agentId renders data-testid and data-agent-id; data-av and data-state on every component.", status: "done" },
                    { title: "window.__avirat", description: "One page.evaluate returns every labelled element with role, name, state and value.", status: "done" },
                    { title: "Manifest, llms.txt and an MCP server", description: "Coding agents look up props, selectors and keyboard support before they write a test.", status: "done" },
                    { title: "WebMCP tools", description: "Forms become tools with toolName; AgentInspector adds a read-only page view.", status: "done" },
                  ]}
                />
              </div>
            </div>
            <div style={grid(340)}>
              <CopyBlock
                label="Playwright"
                code={`import { test, expect } from "@playwright/test";
import { av, checkLayout, viewports } from "@exactbee/avirat-ui/testing";

test("quote form", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Your name").fill("Asha");
  await page.getByRole("button", { name: "Get a fixed quote" }).click();
  await expect(page.getByText("Thanks, Asha")).toBeVisible();
});

test("fits every screen", async ({ page }) => {
  for (const size of Object.values(viewports)) {
    await page.setViewportSize(size);
    await page.goto("/");
    expect(await checkLayout(page)).toEqual([]);
  }
});

test("agent view", async ({ page }) => {
  await page.goto("/");
  const ui = await av(page).snapshot();
  expect(ui?.find((e) => e.agentId === "show-agent-view"))
    .toMatchObject({ role: "button", visible: true });
});`}
              />
              <CopyBlock
                label="MCP server for coding agents"
                code={`# Claude Code
claude mcp add avirat-ui -- npx -y -p @exactbee/avirat-ui avirat-ui-mcp

# any MCP client
{
  "mcpServers": {
    "avirat-ui": {
      "command": "npx",
      "args": ["-y", "-p", "@exactbee/avirat-ui", "avirat-ui-mcp"]
    }
  }
}

# tools: list_components, get_component,
#        search_components, get_guide, get_tokens
# files: @exactbee/avirat-ui/manifest.json, @exactbee/avirat-ui/llms.txt`}
              />
            </div>
          </Section>

          <Section n="09" label="Responsive" title="Works from 320px phones to wide desktops" id="responsive">
            <p style={{ margin: 0, maxWidth: 720 }}>
              Components use container queries and three breakpoints (phone 720px, small phone 360px, tablet 1024px). On phones the header nav folds
              behind a Menu button, tables turn into cards, steps stack, and touch targets grow to 44px. Preview this page at other widths:
            </p>
            <ResponsivePreview />
          </Section>

          <Section n="10" label="Paper" title="Washi grain, torn edges and ink" id="paper" band={2}>
            <div style={grid(260)}>
              <WashiPaper grain="medium" tone="surface" agentId="washi-sample" style={{ padding: 24, border: "2px solid var(--av-ink)", borderRadius: 5, minHeight: 180 }}>
                <strong className="av-display" style={{ fontSize: 22 }}>Washi paper</strong>
                <p style={{ margin: "8px 0 0" }}>Soft grain and long fibres, drawn in CSS. Text contrast stays the same.</p>
              </WashiPaper>
              <TornPaper edge="bottom" tone="blush" washi agentId="torn-sample">
                <strong className="av-display" style={{ fontSize: 22 }}>Torn note</strong>
                <p style={{ margin: "8px 0 0" }}>The ink outline and hard shadow follow the torn edge.</p>
              </TornPaper>
              <TornPaper edge="both" tone="mint">
                <strong className="av-display" style={{ fontSize: 22 }}>Torn both ways</strong>
                <p style={{ margin: "8px 0 0" }}>Use edge="top", "bottom" or "both".</p>
              </TornPaper>
              <InkBleed color="marigold" agentId="ink-sample" style={{ padding: 24, border: "2px solid var(--av-ink)", borderRadius: 5, background: "var(--av-surface)", minHeight: 180 }}>
                <strong className="av-display" style={{ fontSize: 22 }}>Ink bleed</strong>
                <p style={{ margin: "8px 0 0" }}>Hover here: ink spreads from where the pointer came in. Buttons with it also bleed on keyboard focus.</p>
              </InkBleed>
            </div>
            <ButtonGroup>
              <Button className="av-ink-bleed" onPointerEnter={trackInkBleed} variant="secondary">Ink on a button</Button>
              <Button className="av-ink-bleed av-ink-bleed--mint" onPointerEnter={trackInkBleed} variant="secondary">Mint ink</Button>
            </ButtonGroup>
          </Section>

          <Section n="11" label="Seasons" title="Sakura, summer, autumn and snow" id="seasons">
            <div style={{ position: "relative", border: "2px solid var(--av-ink)", borderRadius: 5, background: "var(--av-band-1)", minHeight: 320, overflow: "hidden" }}>
              <SeasonalAmbience agentId="season-ambience" />
              <div style={{ position: "relative", padding: "clamp(20px, 5vw, 48px)", display: "grid", gap: 20, maxWidth: 640 }}>
                <p style={{ margin: 0 }}>
                  Four seasonal themes, each with light and dark. Pick one, or choose Today to follow the date (today is{" "}
                  <strong>{seasonFor()}</strong>). Petals, fireflies, leaves or snow drift past; there's a pause button, and they disappear when motion is
                  reduced.
                </p>
                <SeasonPicker agentId="season-picker-2" />
                <ModeToggle agentId="color-mode-3" />
              </div>
            </div>
            <CopyBlock label="Seasons" code={`<AviratRoot theme="season">…</AviratRoot>   // follows the date\n<AviratRoot theme="autumn">…</AviratRoot>   // or pick one\n<SeasonalAmbience />                         // petals, leaves or snow`} />
          </Section>

          <Section n="12" label="Motion" title="Calm motion that respects people" id="motion" band={3}>
            <div style={grid(220)}>
              {["Reveal on scroll", "Ink-brush wipes", "View Transitions"].map((t, i) => (
                <Reveal key={t} delay={i * 120}>
                  <Card>
                    <CardBody>
                      <CardTitle>{t}</CardTitle>
                      <p style={{ margin: 0 }}>Gentle, slow, and off when motion is reduced.</p>
                    </CardBody>
                  </Card>
                </Reveal>
              ))}
            </div>
            <MotionDemo />
          </Section>

          <Section n="13" label="Playground" title="Watch an agent use the components" id="playground">
            <p style={{ margin: 0, maxWidth: 720 }}>
              Press the button and an agent books a call on its own: it finds each field by its agent id, types, ticks the reminder, submits and checks
              the result. It uses the same handles a real browser agent or a Playwright test would, and writes every step to the log.
            </p>
            <Playground />
          </Section>

          <Section n="14" label="Paper 3D" title="Origami cards and paper lanterns" id="paper-3d" band={1}>
            <LanternHero agentId="lantern-hero" height={360}>
              <span className="av-eyebrow" style={{ color: "var(--av-on-indigo)" }}>Festival of lights</span>
              <h3 className="av-display" style={{ fontSize: "clamp(28px, 4vw, 46px)", margin: "12px 0" }}>
                Work that glows while you sleep
              </h3>
              <p style={{ margin: 0, color: "var(--av-on-indigo-muted)" }}>Lanterns drift behind real HTML. They pause off screen and stand still when motion is reduced.</p>
            </LanternHero>
            <div style={grid(320)}>
              <OrigamiCard label="A folded invitation to the spring launch" cover="accent" inside="surface" agentId="origami-invite">
                <strong className="av-display" style={{ fontSize: 22 }}>You're invited</strong>
                <p style={{ margin: "8px 0 0" }}>Spring launch, 20 March, Dehradun. The fold is 3D; this message is plain HTML.</p>
              </OrigamiCard>
              <CopyBlock label="3D paper" code={`import { OrigamiCard, LanternHero } from "@exactbee/avirat-ui/three";\n\n<OrigamiCard label="Invitation">…</OrigamiCard>\n<LanternHero><h1>…</h1></LanternHero>`} />
            </div>
          </Section>

          <Section n="15" label="Big data" title="A data grid for thousands of rows" id="big-data">
            <GridDemo />
            <CopyBlock
              label="Data grid"
              code={`bun add @tanstack/react-table@8 @tanstack/react-virtual@3\n\nimport { DataGrid, createColumnHelper } from "@exactbee/avirat-ui/table";\n\n<DataGrid data={rows} columns={columns} getRowId={(r) => r.id}\n  caption="Client projects" agentId="projects" selectable groupable />`}
            />
          </Section>
        </main>

        <Footer>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "center" }}>
            <strong className="av-display" style={{ fontSize: 22 }}>
              Avirat UI
            </strong>
            <span className="av-footer__muted">Work that never stops. Demo content only.</span>
          </div>
        </Footer>

        <CommandPalette
          open={cmdOpen}
          onOpenChange={setCmdOpen}
          commands={[
            { id: "install", label: "Go to Install", group: "Pages", onRun: () => location.assign("#install") },
            { id: "forms", label: "Go to Forms", group: "Pages", onRun: () => location.assign("#forms") },
            { id: "data", label: "Go to Data", group: "Pages", onRun: () => location.assign("#data") },
            { id: "three", label: "Go to 3D", group: "Pages", onRun: () => location.assign("#three") },
            { id: "washi", label: "Use the washi theme", group: "Theme", onRun: () => setTheme("washi") },
            { id: "pastel", label: "Use the pastel theme", group: "Theme", onRun: () => setTheme("pastel") },
            { id: "sky", label: "Use the sky theme", group: "Theme", onRun: () => setTheme("sky") },
            { id: "forest", label: "Use the forest theme (custom)", group: "Theme", onRun: () => setTheme("forest") },
            { id: "light", label: "Light mode", group: "Mode", onRun: () => setMode("light") },
            { id: "dark", label: "Dark mode", group: "Mode", onRun: () => setMode("dark") },
            { id: "system", label: "Follow the device", group: "Mode", onRun: () => setMode("system") },
            { id: "season", label: "Use today's season", group: "Theme", onRun: () => setTheme("season") },
            { id: "sakura", label: "Use the sakura theme", group: "Theme", onRun: () => setTheme("sakura") },
            { id: "summer", label: "Use the summer theme", group: "Theme", onRun: () => setTheme("summer") },
            { id: "autumn", label: "Use the autumn theme", group: "Theme", onRun: () => setTheme("autumn") },
            { id: "snow", label: "Use the snow theme", group: "Theme", onRun: () => setTheme("snow") },
            { id: "playground", label: "Go to the agent playground", group: "Pages", onRun: () => location.assign("#playground") },
            { id: "big-data", label: "Go to the data grid", group: "Pages", onRun: () => location.assign("#big-data") },
          ]}
        />
      </ToastProvider>
    </>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
