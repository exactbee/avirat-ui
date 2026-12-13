import { useRef, type ComponentPropsWithRef, type CSSProperties } from "react";
import { cx } from "../lib/cx";
import { usePrefersReducedMotion } from "../lib/hooks";

export type Tilt3DProps = ComponentPropsWithRef<"div"> & {
  /** Maximum tilt in degrees. */
  max?: number;
  /** How far `.av-tilt__layer` children float above the card, e.g. "40px". */
  depth?: string;
};

/**
 * A pointer-reactive 3D tilt using CSS transforms only (no WebGL), for cards and hero art.
 * It is purely decorative motion: off for reduced motion and for touch, and it never moves focus.
 */
export function Tilt3D({ max = 8, depth = "30px", className, children, style, ...rest }: Tilt3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const set = (x: number, y: number) => {
    ref.current?.style.setProperty("--av-tilt-x", `${y}deg`);
    ref.current?.style.setProperty("--av-tilt-y", `${x}deg`);
  };
  return (
    <div
      {...rest}
      data-av="tilt-3d"
      className={cx("av-tilt", className)}
      style={{ ["--av-depth" as string]: depth, ...style } as CSSProperties}
      onPointerMove={(e) => {
        if (reduced || e.pointerType === "touch") return;
        const r = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        set(px * max * 2, -py * max * 2);
      }}
      onPointerLeave={() => set(0, 0)}
    >
      <div ref={ref} className="av-tilt__inner">
        {children}
      </div>
    </div>
  );
}
