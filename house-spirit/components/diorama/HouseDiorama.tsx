"use client";
/**
 * HouseDiorama: the family dashboard's hero, a pop-up paper model of the elder's home that shows how the house is
 * today (papercraft 3D diorama, three.js). Decorative: the canvas and the fallback image are aria-hidden and the
 * dashboard says the same things in text beside it.
 *
 * - The three.js scene (./scene) is loaded with dynamic import() only after mount, once the box is near the viewport.
 * - Until it is ready, and whenever 3D is off, a static picture of the diorama for the current mood is shown
 *   (/diorama/{calm,watch,alert}.webp): no WebGL, html[data-haunt="off"], or prefers-reduced-motion: reduce.
 * - html[data-haunt="calm"] keeps the 3D scene but stops the idle life and the orbit wobble.
 * - The loop renders only while something moves and the canvas and tab are visible; everything is disposed on unmount.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { HouseStatus, KnockStatus } from "@/lib/types";
import { deriveState, sameState, type DioramaHouse, type DioramaState } from "./state";
import type { DioramaHandle, Haunt } from "./scene";
import "./diorama.css";

export interface HouseDioramaProps {
  house: DioramaHouse;
  status: HouseStatus;
  /** Family messages not yet played on the machine (the red LED). */
  unplayed: number;
  /** The newest knock; defaults to status.knock. */
  knock?: KnockStatus | null;
  className?: string;
  /** Dev only (the diorama lab): expose deterministic capture hooks on window.__diorama[debugId]. */
  debugId?: string;
}

type HauntAttr = "full" | "calm" | "off";

function readHaunt(): HauntAttr {
  const v = document.documentElement.getAttribute("data-haunt");
  return v === "off" || v === "calm" ? v : "full";
}
function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function HouseDiorama({ house, status, unplayed, knock, className, debugId }: HouseDioramaProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<DioramaHandle | null>(null);
  const shownRef = useRef<DioramaState | null>(null);
  const [haunt, setHaunt] = useState<HauntAttr>("full");
  const [reduced, setReduced] = useState(false);
  const [webgl, setWebgl] = useState(true);
  const [near, setNear] = useState(false);
  const [live, setLive] = useState(false);
  const [failed, setFailed] = useState(false);
  const [noPicture, setNoPicture] = useState(false);

  const state = useMemo(
    () => deriveState({ house, status, unplayed, knock }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [house.tz, house.wakeHour, house.sleepHour, status, unplayed, knock],
  );
  const stateRef = useRef(state);
  stateRef.current = state;

  // the page's effects tier and the reader's motion preference
  useEffect(() => {
    setWebgl(webglAvailable());
    setHaunt(readHaunt());
    const mo = new MutationObserver(() => setHaunt(readHaunt()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-haunt"] });
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMq = () => setReduced(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    return () => {
      mo.disconnect();
      mq.removeEventListener("change", onMq);
    };
  }, []);

  // load the scene only when the box comes near the viewport
  useEffect(() => {
    const el = boxRef.current;
    if (!el || near) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  const want3D = webgl && !failed && near && haunt !== "off" && !reduced;
  const hauntMode: Haunt = haunt === "calm" ? "calm" : "full";
  const hauntRef = useRef(hauntMode);
  hauntRef.current = hauntMode;

  useEffect(() => {
    const el = boxRef.current;
    if (!want3D || !el) return;
    let cancelled = false;
    let io: IntersectionObserver | null = null;
    let handle: DioramaHandle | null = null;
    (async () => {
      try {
        const { createDiorama } = await import("./scene");
        if (cancelled) return;
        const builtWith = stateRef.current;
        handle = await createDiorama(el, {
          haunt: hauntRef.current,
          state: builtWith,
          // the lab's capture renders at 2x for the static pictures; the dashboard caps at 1.5
          maxPixelRatio: debugId === "cap" ? 2 : 1.5,
        });
        if (cancelled) {
          handle.dispose();
          return;
        }
        handleRef.current = handle;
        shownRef.current = builtWith;
        // The status may have changed while three.js was loading (a "skip ahead" right after the page opened):
        // the state effect ran with no handle, so catch up now instead of showing the old house forever.
        if (!sameState(builtWith, stateRef.current)) {
          shownRef.current = stateRef.current;
          handle.setState(stateRef.current, true);
        }
        if (debugId) {
          const w = window as unknown as { __diorama?: Record<string, unknown> };
          w.__diorama = { ...(w.__diorama || {}), [debugId]: handle.debug };
        }
        let rose = false;
        io = new IntersectionObserver(
          (es) => {
            const vis = es.some((e) => e.isIntersecting);
            handle?.setVisible(vis);
            if (vis && !rose) {
              rose = true;
              handle?.rise();
              setLive(true);
            }
          },
          { threshold: 0.05 },
        );
        io.observe(el);
      } catch (err) {
        console.warn("HouseDiorama: 3D unavailable, showing the picture", err);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      io?.disconnect();
      handle?.dispose();
      handleRef.current = null;
      shownRef.current = null;
      setLive(false);
      if (debugId) {
        const w = window as unknown as { __diorama?: Record<string, unknown> };
        if (w.__diorama) delete w.__diorama[debugId];
      }
    };
  }, [want3D, debugId]);

  // new status: the scene animates toward it (lights blend, cards fold, the spirit walks)
  useEffect(() => {
    const h = handleRef.current;
    if (!h || sameState(shownRef.current, state)) return;
    shownRef.current = state;
    h.setState(state);
  }, [state]);

  useEffect(() => {
    handleRef.current?.setHaunt(hauntMode);
  }, [hauntMode]);

  const showPicture = !live || !want3D;
  return (
    <div ref={boxRef} className={`hd-diorama${className ? ` ${className}` : ""}`} data-mood={state.mood} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="hd-fallback" src={`/diorama/${state.mood}.webp`} alt="" draggable={false} data-hidden={showPicture && !noPicture ? "false" : "true"} onError={() => setNoPicture(true)} onLoad={() => setNoPicture(false)} />
    </div>
  );
}

export default HouseDiorama;
