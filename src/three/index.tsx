/**
 * @exactbee/avirat-ui/three — 3D views in the Avirat style.
 *
 * Needs the optional peer dependencies `three` and `@react-three/fiber`:
 *   bun add three @react-three/fiber@9
 *
 * Accessibility: each scene is a labelled, focusable region with a text description,
 * keyboard rotation (arrow keys, R to reset), a visible reset button, no auto-rotation
 * under reduced motion, and a fallback when WebGL isn't available.
 */
import { Suspense, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { colors } from "../tokens/tokens";
import { usePrefersReducedMotion, useControllable } from "../lib/hooks";
import { useReducedMotion } from "../components/navigation";
import { agentAttrs, type AgentProps } from "../lib/agent";

export type ColorToken = keyof typeof colors;

function hasWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

function Turntable({ target, auto, children }: { target: { x: number; y: number }; auto: boolean; children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const spin = useRef(0);
  useFrame((_, dt) => {
    if (!g.current) return;
    if (auto) spin.current += dt * 0.4;
    g.current.rotation.x += (target.x - g.current.rotation.x) * 0.12;
    g.current.rotation.y += (target.y + spin.current - g.current.rotation.y) * 0.12;
  });
  return <group ref={g}>{children}</group>;
}

export type Scene3DProps = AgentProps & {
  /** Required: what the scene shows, e.g. "A 3D model of the workflow box". */
  label: string;
  /** A longer text alternative for people who can't see the scene. */
  description?: string;
  children: ReactNode;
  height?: number | string;
  autoRotate?: boolean;
  /** Shown when WebGL is unavailable. Defaults to the description. */
  fallback?: ReactNode;
  background?: ColorToken | "transparent";
  cameraPosition?: [number, number, number];
};

export function Scene3D({ label, description, children, height = 360, autoRotate = true, fallback, background = "surface", cameraPosition = [3, 2.2, 4], ...agent }: Scene3DProps) {
  const reduced = usePrefersReducedMotion();
  const [rot, setRot] = useState({ x: 0, y: 0 });
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const descId = useMemo(() => `av-scene-${Math.random().toString(36).slice(2, 8)}`, []);
  useEffect(() => setWebgl(hasWebGL()), []);

  const step = 0.25;
  const onKey = (e: React.KeyboardEvent) => {
    const k: Record<string, () => void> = {
      ArrowLeft: () => setRot((r) => ({ ...r, y: r.y - step })),
      ArrowRight: () => setRot((r) => ({ ...r, y: r.y + step })),
      ArrowUp: () => setRot((r) => ({ ...r, x: Math.max(-1.2, r.x - step) })),
      ArrowDown: () => setRot((r) => ({ ...r, x: Math.min(1.2, r.x + step) })),
      r: () => setRot({ x: 0, y: 0 }),
    };
    if (k[e.key]) (e.preventDefault(), k[e.key]!());
  };

  return (
    <figure className="av-scene" style={{ margin: 0 }} {...agentAttrs("scene-3d", agent, webgl === false ? "fallback" : "ready")}>
      {webgl === false ? (
        <div className="av-scene__fallback" style={{ blockSize: height }}>
          {fallback ?? description ?? label}
        </div>
      ) : (
        <div
          role="img"
          aria-roledescription="3D view"
          aria-label={label}
          aria-describedby={descId}
          tabIndex={0}
          style={{ blockSize: height, cursor: "grab" }}
          onKeyDown={onKey}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const dx = e.clientX - drag.current.x;
            const dy = e.clientY - drag.current.y;
            drag.current = { x: e.clientX, y: e.clientY };
            setRot((r) => ({ x: Math.max(-1.2, Math.min(1.2, r.x + dy * 0.01)), y: r.y + dx * 0.01 }));
          }}
          onPointerUp={() => (drag.current = null)}
        >
          {webgl && (
            <Canvas
              camera={{ position: cameraPosition, fov: 40 }}
              dpr={[1, 2]}
              frameloop="always"
              aria-hidden="true"
              style={{ background: background === "transparent" ? "transparent" : `var(--av-${background}, ${colors[background]})` }}
            >
              <ambientLight intensity={1.1} />
              <directionalLight position={[4, 6, 3]} intensity={1.6} />
              <Turntable target={rot} auto={autoRotate && !reduced}>
                <Suspense fallback={null}>{children}</Suspense>
              </Turntable>
            </Canvas>
          )}
        </div>
      )}
      <figcaption id={descId} className="av-visually-hidden">
        {description ?? label}. Use the arrow keys to turn it and R to reset.
      </figcaption>
      {webgl && (
        <div className="av-scene__controls">
          <button type="button" className="av-btn av-btn--sm" onClick={() => setRot({ x: 0, y: 0 })}>
            Reset view
          </button>
        </div>
      )}
    </figure>
  );
}

export type BrutalBoxProps = {
  size?: [number, number, number];
  color?: ColorToken;
  position?: [number, number, number];
  /** Draws thick ink edges, the 3D version of the 2px ink border. */
  edges?: boolean;
};

/** A box with flat fill and ink edges — the design system's card, in 3D. */
export function BrutalBox({ size = [1.6, 1.6, 1.6], color = "accent", position = [0, 0, 0], edges = true }: BrutalBoxProps) {
  const geo = useMemo(() => new THREE.BoxGeometry(...size), [size[0], size[1], size[2]]);
  const edgeGeo = useMemo(() => new THREE.EdgesGeometry(geo), [geo]);
  return (
    <group position={position}>
      <mesh geometry={geo}>
        <meshStandardMaterial color={colors[color]} roughness={0.85} metalness={0} flatShading />
      </mesh>
      {edges && (
        <lineSegments geometry={edgeGeo}>
          <lineBasicMaterial color={colors.ink} linewidth={2} />
        </lineSegments>
      )}
    </group>
  );
}

/** The अ seal as a 3D tile: an accent block with an ink frame. */
export function SealTile({ position = [0, 0, 0] as [number, number, number] }) {
  return (
    <group position={position}>
      <BrutalBox size={[1.4, 1.4, 0.35]} color="accent" />
      <BrutalBox size={[1.0, 1.0, 0.05]} color="surface" position={[0, 0, 0.2]} />
    </group>
  );
}

/** Loads a glTF/GLB model. Put it inside <Scene3D>. */
export function Model({ url, scale = 1 }: { url: string; scale?: number }) {
  const gltf = useLoader(GLTFLoader, url);
  return <primitive object={gltf.scene} scale={scale} />;
}

/* ---------------- Origami card ---------------- */

function OrigamiPaper({ open, reduced, cover, inside }: { open: boolean; reduced: boolean; cover: string; inside: string }) {
  const hinge = useRef<THREE.Group>(null);
  const whole = useRef<THREE.Group>(null);
  const angle = useRef(open ? 0 : Math.PI * 0.97);
  const geo = useMemo(() => new THREE.BoxGeometry(1.2, 1.6, 0.03), []);
  const edges = useMemo(() => new THREE.EdgesGeometry(geo), [geo]);
  // Box faces: +x, -x, +y, -y, +z, -z. The inside of the card faces the camera when open.
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: colors.ink, roughness: 0.9 });
    const front = new THREE.MeshStandardMaterial({ color: inside, roughness: 0.95, flatShading: true });
    const back = new THREE.MeshStandardMaterial({ color: cover, roughness: 0.95, flatShading: true });
    return [side, side, side, side, front, back];
  }, [cover, inside]);
  useFrame((state, dt) => {
    const target = open ? 0 : Math.PI * 0.97;
    angle.current = reduced ? target : angle.current + (target - angle.current) * Math.min(1, dt * 4);
    if (hinge.current) hinge.current.rotation.y = angle.current;
    const openness = 1 - angle.current / (Math.PI * 0.97);
    if (whole.current) {
      whole.current.position.x = 0.6 * (1 - openness);
      whole.current.rotation.y = (reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.6) * 0.08);
      whole.current.rotation.x = reduced ? -0.12 : -0.12 + Math.sin(state.clock.elapsedTime * 0.4) * 0.04;
    }
    if (!reduced || Math.abs(target - angle.current) > 0.001) state.invalidate();
  });
  return (
    <group ref={whole}>
      <group position={[-0.6, 0, 0]}>
        <mesh geometry={geo} material={mats} />
        <lineSegments geometry={edges}>
          <lineBasicMaterial color={colors.ink} />
        </lineSegments>
      </group>
      <group ref={hinge} position={[0, 0, 0.02]}>
        <group position={[0.6, 0, 0]}>
          <mesh geometry={geo} material={mats} />
          <lineSegments geometry={edges}>
            <lineBasicMaterial color={colors.ink} />
          </lineSegments>
        </group>
      </group>
    </group>
  );
}

export type OrigamiCardProps = AgentProps & {
  /** What the card is, e.g. "Invitation to the spring launch". */
  label: string;
  /** What is inside. Real HTML, shown below the paper when it opens, so everyone can read it. */
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  height?: number;
  /** The outside of the paper. Default: accent. */
  cover?: ColorToken;
  /** The inside of the paper. Default: surface. */
  inside?: ColorToken;
  openLabel?: string;
  closeLabel?: string;
};

/**
 * A folded paper card that opens like origami. The fold is 3D; the message
 * inside is plain HTML behind a real disclosure button, so keyboard, screen
 * reader and agent users get the same content. Without WebGL it is a normal
 * disclosure.
 */
export function OrigamiCard({ label, children, open: openProp, defaultOpen = false, onOpenChange, height = 260, cover = "accent", inside = "surface", openLabel = "Open the card", closeLabel = "Fold it closed", ...agent }: OrigamiCardProps) {
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const reduced = useReducedMotion();
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const contentId = useId();
  useEffect(() => setWebgl(hasWebGL()), []);
  return (
    <figure className="av-origami" style={{ margin: 0 }} {...agentAttrs("origami-card", agent, open ? "open" : "closed")}>
      {webgl && (
        <div role="img" aria-label={`${label}, ${open ? "open" : "folded"}`} style={{ blockSize: height, cursor: "pointer" }} onClick={() => setOpen(!open)}>
          <Canvas camera={{ position: [0, 0, 3.2], fov: 40 }} dpr={[1, 2]} frameloop="demand" aria-hidden="true" style={{ background: "transparent" }}>
            <ambientLight intensity={1.2} />
            <directionalLight position={[2, 3, 4]} intensity={1.4} />
            <OrigamiPaper open={open} reduced={reduced} cover={colors[cover]} inside={colors[inside]} />
          </Canvas>
        </div>
      )}
      <figcaption className="av-visually-hidden">{label}</figcaption>
      <div>
        <button type="button" className="av-btn av-btn--primary" aria-expanded={open} aria-controls={contentId} onClick={() => setOpen(!open)} data-testid={agent.agentId ? `${agent.agentId}-toggle` : undefined}>
          {open ? closeLabel : openLabel}
        </button>
      </div>
      <div id={contentId} className="av-origami__content" hidden={!open} data-state={open ? "open" : "closed"}>
        {children}
      </div>
    </figure>
  );
}

/* ---------------- Floating lantern hero ---------------- */

const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 91.17 + salt * 17.31) * 24634.6345;
  return x - Math.floor(x);
};

function Lanterns({ count, moving, palette }: { count: number; moving: boolean; palette: string[] }) {
  const groups = useRef<Array<THREE.Group | null>>([]);
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: (rnd(i, 1) - 0.5) * 9,
        y: (rnd(i, 2) - 0.5) * 7,
        z: -rnd(i, 3) * 5,
        speed: 0.12 + rnd(i, 4) * 0.18,
        phase: rnd(i, 5) * Math.PI * 2,
        scale: 0.7 + rnd(i, 6) * 0.6,
        color: palette[i % palette.length]!,
      })),
    [count, palette],
  );
  const body = useMemo(() => new THREE.CylinderGeometry(0.22, 0.26, 0.5, 8, 1), []);
  const cap = useMemo(() => new THREE.CylinderGeometry(0.15, 0.15, 0.06, 8), []);
  useFrame((state, dt) => {
    if (!moving) return;
    const t = state.clock.elapsedTime;
    items.forEach((it, i) => {
      const g = groups.current[i];
      if (!g) return;
      g.position.y += it.speed * dt;
      if (g.position.y > 4) g.position.y = -4;
      g.position.x = it.x + Math.sin(t * 0.5 + it.phase) * 0.18;
      g.rotation.y += dt * 0.2;
      g.rotation.z = Math.sin(t * 0.7 + it.phase) * 0.06;
    });
  });
  return (
    <>
      {items.map((it, i) => (
        <group key={i} ref={(g) => void (groups.current[i] = g)} position={[it.x, it.y, it.z]} scale={it.scale}>
          <mesh geometry={body}>
            <meshStandardMaterial color={it.color} emissive={it.color} emissiveIntensity={0.85} roughness={0.9} flatShading />
          </mesh>
          <mesh geometry={cap} position={[0, 0.28, 0]}>
            <meshStandardMaterial color={colors.ink} />
          </mesh>
          <mesh geometry={cap} position={[0, -0.28, 0]}>
            <meshStandardMaterial color={colors.ink} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export type LanternHeroProps = AgentProps & {
  /** Your hero content: heading, text and buttons. It sits above the lanterns as normal HTML. */
  children: ReactNode;
  /** How many lanterns. Default: 16. */
  count?: number;
  height?: number | string;
  /** Lantern colours. Default: marigold, accent and blush. */
  palette?: ColorToken[];
  className?: string;
};

/**
 * A hero section with paper lanterns drifting slowly upward behind your content.
 * The lanterns are decorative (hidden from assistive tech), pause off screen,
 * stand still when motion is reduced, and have a pause button.
 */
export function LanternHero({ children, count = 16, height = 420, palette = ["marigold", "accent", "blush"], className, ...agent }: LanternHeroProps) {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => setWebgl(hasWebGL()), []);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setOnScreen(Boolean(e?.isIntersecting)));
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const moving = !reduced && !paused && onScreen;
  const colorsHex = useMemo(() => palette.map((p) => colors[p]), [palette.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section ref={ref} className={["av-lantern-hero", className].filter(Boolean).join(" ")} style={{ minBlockSize: height }} {...agentAttrs("lantern-hero", agent, reduced ? "still" : paused ? "paused" : "playing")}>
      {webgl && (
        <div className="av-lantern-hero__canvas" aria-hidden="true">
          <Canvas camera={{ position: [0, 0, 5], fov: 50 }} dpr={[1, 1.5]} frameloop={moving ? "always" : "demand"} style={{ background: "transparent" }}>
            <ambientLight intensity={0.5} />
            <pointLight position={[0, 2, 3]} intensity={30} color={colors.marigold} />
            <Lanterns count={count} moving={moving} palette={colorsHex} />
          </Canvas>
        </div>
      )}
      <div className="av-lantern-hero__content">{children}</div>
      {webgl && !reduced && (
        <button type="button" className="av-btn av-btn--sm av-lantern-hero__pause" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
          {paused ? "Play lanterns" : "Pause lanterns"}
        </button>
      )}
    </section>
  );
}

export { Canvas, useFrame } from "@react-three/fiber";
