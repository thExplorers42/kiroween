"use client";
/**
 * The painted kitchen behind the existing kitchen machine. Purely presentational: `view` comes from the pure state
 * machine in lib/stage.ts (spec: .kiro/specs/painted-stage); this component only paints it and animates between views.
 * It fills whatever box the device page gives it (the whole screen behind the wake card, a band above the machine on
 * a phone, a panel beside it on a tablet or desktop) and re-fits its camera as that box changes size.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { lcdText, type Plate, type Pose, type StageView } from "@/lib/stage";
import { camera, createLoop, ease, lerp, motionLevel, type Camera, type Fit, type Loop } from "./stageKit";

/** Painted slots (stage px) from the art manifests. */
const LCD = { x: 517, y: 564, w: 116, h: 58 };
const RED_LIGHT = { x: 628, y: 668 };
const LAMP = { x: 138, y: 375 };

/** Hob's three cut-outs, with face anchors found from each silhouette (pose sprites share hob.webp's proportions). */
const SPRITES: Record<Exclude<Pose, "hidden">, { src: string; w: number; h: number; eyeL: [number, number]; eyeR: [number, number]; mouth: [number, number]; foot: [number, number]; look: number }> = {
  idle: { src: "/stage/hob.webp", w: 168, h: 186, eyeL: [71, 53], eyeR: [98, 53], mouth: [84, 70], foot: [84, 176], look: 0 },
  wave: { src: "/stage/hob-wave.webp", w: 165, h: 187, eyeL: [69, 50], eyeR: [96, 50], mouth: [82, 67], foot: [88, 176], look: 0 },
  peek: { src: "/stage/hob-peek.webp", w: 141, h: 188, eyeL: [52, 47], eyeR: [78, 47], mouth: [65, 63], foot: [70, 177], look: 3 },
};
/** Where Hob stands on the machine (foot point). Peeking, Hob shuffles toward the bottles. */
const STAND: Record<Exclude<Pose, "hidden">, number> = { idle: 640, wave: 640, peek: 718 };
const STAND_Y = 474;
const K = 1.12; // sprite scale on the stage
const FACE_RES = 3; // face canvas pixels per sprite pixel, so the code-drawn face stays crisp when scaled

/** The missed plate is already painted dark; the darkness layer only needs to deepen it a little. */
const dimOf = (v: StageView) => (v.plate === "missed" ? v.dim * 0.7 : v.dim);

const PLATES: Plate[] = ["night", "day", "missed"];
const PLATE_SRC: Record<Plate, string> = { night: "/stage/hs-night.webp", day: "/stage/hs-day.webp", missed: "/stage/hs-missed.webp" };

export interface KitchenSceneProps {
  view: StageView;
  speaking: boolean;
  /** The same clock the machine's own LCD shows. */
  clock: string;
  unplayed: number;
  /** "focus" zooms onto Hob, the machine and the bottles (narrow boxes); "cover" shows the whole room; "width" fits
   * the focal width to a tall phone screen and leaves the space below the plate to the wake card. */
  fit: Fit;
  /** Where the focus sits across the box (0 left, 1 right): leaves room for the wake card on wide screens. */
  anchorX?: number;
  anchorY?: number;
  className?: string;
}

export function KitchenScene({ view, speaking, clock, unplayed, fit, anchorX = 0.5, anchorY = 0.5, className = "" }: KitchenSceneProps) {
  const [cam, setCam] = useState<Camera | null>(null);
  const [tick, setTick] = useState(0);

  const plateRefs = useRef<Record<Plate, HTMLDivElement | null>>({ night: null, day: null, missed: null });
  const darkRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const hobRef = useRef<HTMLDivElement>(null);
  const hobImgRef = useRef<HTMLImageElement | null>(null);
  const faceRef = useRef<HTMLCanvasElement>(null);
  const ledRef = useRef<HTMLDivElement>(null);
  const lampRef = useRef<HTMLDivElement>(null);
  const loopRef = useRef<Loop | null>(null);

  // Live animation state, mutated by tweens and the 12 fps ticker (never React state: no re-render per frame).
  const live = useRef({
    pose: view.pose,
    hx: view.pose === "hidden" ? STAND.idle : STAND[view.pose],
    hy: STAND_Y,
    hobOpacity: view.pose === "hidden" ? 0 : 1,
    sq: 1,
    blink: 0,
    nextBlink: 2,
    spot: { ...view.spot },
    dim: dimOf(view),
    speaking: false,
    worried: false,
    unplayed: 0,
    lampOn: view.lampOn,
    plates: { night: view.plate === "night" ? 1 : 0, day: view.plate === "day" ? 1 : 0, missed: view.plate === "missed" ? 1 : 0 } as Record<Plate, number>,
  });
  live.current.speaking = speaking;
  live.current.unplayed = unplayed;
  live.current.worried = view.scene === "missed" || view.scene === "quiet";

  /* ------------------------------------------------------------ camera: follows the box size */
  const boxRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef({ fit, anchorX, anchorY });
  fitRef.current = { fit, anchorX, anchorY };
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const refit = () => setCam(camera(el.clientWidth, el.clientHeight, fitRef.current.fit, fitRef.current.anchorX, fitRef.current.anchorY));
    refit();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refit);
    ro?.observe(el);
    window.addEventListener("resize", refit);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", refit);
    };
  }, []);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (el) setCam(camera(el.clientWidth, el.clientHeight, fit, anchorX, anchorY));
  }, [fit, anchorX, anchorY]);

  /* ------------------------------------------------------------ one-second LCD tick */
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  /* ------------------------------------------------------------ drawing helpers */
  const applySpot = () => {
    const d = darkRef.current;
    if (!d) return;
    const { spot, dim } = live.current;
    d.style.setProperty("--sx", `${spot.x}px`);
    d.style.setProperty("--sy", `${spot.y}px`);
    d.style.setProperty("--sr", `${spot.r}px`);
    d.style.setProperty("--dim", String(dim));
  };
  const applyPlates = () => {
    for (const p of PLATES) {
      const el = plateRefs.current[p];
      if (el) el.style.opacity = String(live.current.plates[p]);
    }
  };
  const placeHob = () => {
    const el = hobRef.current;
    const L = live.current;
    if (!el || L.pose === "hidden") {
      if (el) el.style.opacity = "0";
      return;
    }
    const sp = SPRITES[L.pose];
    const w = sp.w * K;
    const h = sp.h * K;
    el.style.left = `${L.hx - sp.foot[0] * K}px`;
    el.style.top = `${L.hy - sp.foot[1] * K}px`;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.opacity = String(L.hobOpacity);
    el.style.transform = `scale(${2 - L.sq},${L.sq})`;
  };
  const drawFace = (t: number) => {
    const c = faceRef.current;
    const L = live.current;
    if (!c || L.pose === "hidden") return;
    const sp = SPRITES[L.pose];
    const R = FACE_RES;
    if (c.width !== sp.w * R) {
      c.width = sp.w * R;
      c.height = sp.h * R;
    }
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(R, 0, 0, R, 0, 0);
    g.clearRect(0, 0, sp.w, sp.h);
    const look = sp.look + Math.sin(t * 0.5) * (motionLevel() === "off" ? 0 : 1.5);
    const open = L.blink > 0 ? 0.15 : 1;
    g.fillStyle = "#24170f";
    for (const [x, y] of [sp.eyeL, sp.eyeR]) {
      g.beginPath();
      g.ellipse(x + look, y, 5.5, 7.5 * open, 0, 0, Math.PI * 2);
      g.fill();
      if (open > 0.5) {
        g.fillStyle = "rgba(255,248,235,.9)";
        g.beginPath();
        g.arc(x + look + 1.8, y - 2.6, 1.6, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#24170f";
      }
    }
    if (L.worried) {
      g.strokeStyle = "#24170f";
      g.lineWidth = 2;
      g.lineCap = "round";
      const [lx, ly] = sp.eyeL;
      const [rx, ry] = sp.eyeR;
      g.beginPath();
      g.moveTo(lx + look - 6, ly - 11);
      g.lineTo(lx + look + 5, ly - 14);
      g.moveTo(rx + look - 5, ry - 14);
      g.lineTo(rx + look + 6, ry - 11);
      g.stroke();
    }
    const [mx, my] = sp.mouth;
    g.fillStyle = "#24170f";
    g.strokeStyle = "#24170f";
    g.lineWidth = 2.6;
    g.lineCap = "round";
    g.beginPath();
    if (L.speaking) {
      // Mouth flaps on the 12 fps beat.
      g.ellipse(mx + look, my, 6.5, 2.2 + Math.abs(Math.sin(t * 17)) * 4.5, 0, 0, Math.PI * 2);
      g.fillStyle = "#5a2418";
      g.fill();
    } else if (L.worried) {
      g.arc(mx + look, my + 7, 6, 1.2 * Math.PI, 1.8 * Math.PI);
      g.stroke();
    } else {
      g.arc(mx + look, my - 6, 8.5, 0.2 * Math.PI, 0.8 * Math.PI);
      g.stroke();
    }
    g.fillStyle = "rgba(214,110,90,.38)";
    g.beginPath();
    g.arc(sp.eyeL[0] - 7 + look, sp.eyeL[1] + 15, 6.5, 0, Math.PI * 2);
    g.arc(sp.eyeR[0] + 7 + look, sp.eyeR[1] + 15, 6.5, 0, Math.PI * 2);
    g.fill();
  };

  /* ------------------------------------------------------------ the loop: idle life at 12 fps */
  useEffect(() => {
    const loop = createLoop();
    loopRef.current = loop;
    applyPlates();
    applySpot();
    placeHob();
    drawFace(0);
    const off = loop.on12((t) => {
      const L = live.current;
      const m = motionLevel();
      if (L.blink > 0) L.blink--;
      else if (t > L.nextBlink) {
        L.blink = 2;
        L.nextBlink = t + 2 + Math.random() * 3.5;
      }
      L.sq = m === "off" ? 1 : 1 + Math.round(Math.sin(t * 2.2) * 2) / 100; // breathing, in stop-motion steps
      placeHob();
      drawFace(t);
      if (lampRef.current) lampRef.current.style.opacity = L.lampOn ? String(m === "full" ? 0.82 + Math.random() * 0.08 : 0.86) : "0";
      if (ledRef.current) {
        const on = L.unplayed > 0;
        ledRef.current.style.opacity = on ? (m === "off" ? "1" : Math.floor(t * 1.5) % 2 ? "1" : "0.18") : "0";
      }
    });
    return () => {
      off();
      loop.stop();
      loopRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------------------------------------ transitions between views */
  const prev = useRef<StageView | null>(null);
  useEffect(() => {
    const loop = loopRef.current;
    const p = prev.current;
    prev.current = view;
    if (!loop) return;
    const L = live.current;
    const m = motionLevel();
    const still = m === "off";
    L.lampOn = view.lampOn;

    // Plates crossfade (the lamp coming up is the night plate fading into the day plate).
    if (!p || p.plate !== view.plate) {
      const from = { ...L.plates };
      void loop.tween(still || !p ? 0 : view.scene === "waking" ? 1400 : 1000, (e) => {
        for (const pl of PLATES) L.plates[pl] = lerp(from[pl], pl === view.plate ? 1 : 0, e);
        applyPlates();
      }, ease.inOutSine);
    }
    // Spotlight and darkness.
    const a = { ...L.spot };
    const d0 = L.dim;
    void loop.tween(still || !p ? 0 : 1100, (e) => {
      L.spot = { x: lerp(a.x, view.spot.x, e), y: lerp(a.y, view.spot.y, e), r: lerp(a.r, view.spot.r, e) };
      L.dim = lerp(d0, dimOf(view), e);
      applySpot();
    }, ease.inOutSine);

    // Hob: appear, change pose, shuffle.
    if (view.pose === "hidden") {
      if (L.pose !== "hidden") {
        void loop.tween(still ? 0 : 400, (e) => {
          L.hobOpacity = 1 - e;
          placeHob();
        }).then(() => {
          L.pose = "hidden";
          placeHob();
        });
      }
    } else if (L.pose === "hidden" || (p && p.pose === "hidden")) {
      L.pose = view.pose;
      if (hobImgRef.current) hobImgRef.current.src = SPRITES[view.pose].src;
      L.hx = STAND[view.pose];
      void loop.tween(still ? 0 : 750, (e) => {
        L.hobOpacity = Math.min(1, e * 1.6);
        L.hy = lerp(STAND_Y + 48, STAND_Y, e);
        placeHob();
      }, ease.outBack);
    } else if (L.pose !== view.pose) {
      const x0 = L.hx;
      const x1 = STAND[view.pose];
      L.pose = view.pose;
      if (hobImgRef.current) hobImgRef.current.src = SPRITES[view.pose].src;
      void loop.tween(still ? 0 : 520, (e) => {
        L.hx = lerp(x0, x1, e);
        L.hy = STAND_Y - Math.sin(e * Math.PI) * 16; // a little hop
        placeHob();
      }, ease.inOutSine);
    }

    // Key beats: a warm flash when the lamp comes up and when a dose is confirmed. Sounds only on those beats.
    const flash = (color: string, dur: number) => {
      const f = flashRef.current;
      if (!f || m !== "full") return;
      f.style.background = color;
      void loop.tween(dur, (e) => (f.style.opacity = String(0.55 * (1 - e))));
    };
    if (p && p.scene !== view.scene) {
      if (view.scene === "waking") {
        flash("#ffd38a", 600);
      }
      if (view.scene === "taken") {
        flash("#e5a93c", 500);
      }
    }
  }, [view.scene, view.plate, view.pose, view.spot.x, view.spot.y, view.spot.r, view.dim, view.lampOn]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------------------------------------ render */
  const lcd = lcdText(view.lcd, clock, tick, unplayed);
  const style = cam ? { transform: `translate(${cam.left}px,${cam.top}px) scale(${cam.s})` } : { visibility: "hidden" as const };
  return (
    <div className={`ks-scene ${className}`} ref={boxRef} aria-hidden="true">
      <div className="ks-stage" style={style}>
        {PLATES.map((pl) => (
          <div
            key={pl}
            className="ks-plate"
            ref={(el) => {
              plateRefs.current[pl] = el;
              if (el) el.style.opacity = String(live.current.plates[pl]);
            }}
            style={{ backgroundImage: `url(${PLATE_SRC[pl]})` }}
          />
        ))}
        <div className="ks-lamp" ref={lampRef} style={{ left: LAMP.x - 230, top: LAMP.y - 120, width: 520, height: 520 }} />
        <div className={`ks-lcd ${view.plate === "missed" ? "dim" : ""}`} style={{ left: LCD.x, top: LCD.y, width: LCD.w, height: LCD.h }}>
          <span className="ks-lcd-text" style={{ fontSize: lcd.length > 5 ? 40 : 54 }}>
            {lcd}
          </span>
        </div>
        <div className="ks-led" ref={ledRef} style={{ left: RED_LIGHT.x - 30, top: RED_LIGHT.y - 30, width: 60, height: 60 }} />
        <div className="ks-hob" ref={hobRef}>
          <img
            ref={(el) => {
              hobImgRef.current = el;
              if (el) el.src = SPRITES[live.current.pose === "hidden" ? "wave" : live.current.pose].src;
            }}
            alt=""
            draggable={false}
          />
          <canvas ref={faceRef} className="ks-face" />
        </div>
        <div className="ks-dark" ref={darkRef} />
        <div className="ks-flash" ref={flashRef} />
      </div>
    </div>
  );
}
