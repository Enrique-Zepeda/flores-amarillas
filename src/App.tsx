import { useEffect, useMemo, useRef } from "react";

type Dir = "up" | "down";

const YELLOWS = [
  "#FFD700",
  "#FFC107",
  "#FFEB3B",
  "#FFF176",
  "#FFEE58",
  "#FFD54F",
  "#FFCA28",
  "#FFF59D",
  "#FFECB3",
  "#FFF8E1",
];
const CENTERS = ["#8D6E63", "#6D4C41", "#5D4037", "#4E342E", "#3E2723", "#A0522D", "#CD853F", "#D2691E"];
const HEARTS = ["#FF8A80", "#FF5252", "#F06292", "#E91E63", "#FF6B9D"];
const GOLDS = ["#FFD700", "#FFA500", "#FF8C00", "#DAA520", "#B8860B"];

const PETAL_HIGHLIGHTS = ["#FFFDE7", "#FFF9C4", "#FFF59D", "#FFECB3"];
const PETAL_SHADOWS = ["#FF8F00", "#FF6F00", "#E65100", "#BF360C"];

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function rnd(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

type Base = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  scale: number;
  wobble: number;
  age: number;
};
type PFlower = Base & {
  type: "flower";
  petals: number;
  petalL: number;
  petalW: number;
  colorA: string;
  colorB: string;
  center: string;
  spriteKey: string;
};
type PHeart = Base & { type: "heart"; colorA: string; colorB: string; spriteKey: string };
type PDust = Base & { type: "goldDust"; goldColor: string; intensity: number };
type POrb = Base & { type: "lightOrb"; orbColor: string; pulseSpeed: number };
type Particle = PFlower | PHeart | PDust | POrb;

export default function YellowFlowersRomantic({
  density = 320,
  speed = 0.8,
  size = 1.2,
  heartsRatio = 0.35,
  direction = "up",
  message = "La distancia se desvanece cuando el amor es tan grande. Estas flores amarillas son un recordatorio de que mi corazón siempre está contigo. Disfrútalas, mi amor. Te amo Toni 💛",
  showMsg = true,
}: {
  density?: number;
  speed?: number;
  size?: number;
  heartsRatio?: number;
  direction?: Dir;
  message?: string;
  showMsg?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);

  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bctxRef = useRef<CanvasRenderingContext2D | null>(null);

  const rafRef = useRef<number>(0);
  const dprRef = useRef<number>(1);
  const pausedRef = useRef<boolean>(false);

  const spriteCache = useRef<Map<string, HTMLCanvasElement & { __cssW?: number; __cssH?: number }>>(new Map());
  const flowerKeysRef = useRef<string[]>([]);
  const heartKeysRef = useRef<string[]>([]);

  const rIC =
    typeof window !== "undefined" && (window as any).requestIdleCallback
      ? (window as any).requestIdleCallback
      : (cb: (arg: any) => void) => setTimeout(() => cb({ timeRemaining: () => 16, didTimeout: true }), 0);

  useEffect(() => {
    const id = "playfair";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400;1,600&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  // ---------- shapes ----------
  const drawPetalShape = (ctx: CanvasRenderingContext2D, len: number, wid: number) => {
    ctx.beginPath();
    ctx.moveTo(0, -len / 2);
    ctx.bezierCurveTo(wid / 2, -len / 2, wid / 2, 0, 0, len / 2);
    ctx.bezierCurveTo(-wid / 2, 0, -wid / 2, -len / 2, 0, -len / 2);
    ctx.closePath();
    ctx.fill();
  };

  const getFlowerSprite = (
    key: string,
    petals: number,
    petalL: number,
    petalW: number,
    colorA: string,
    colorB: string,
    center: string
  ) => {
    const cache = spriteCache.current;
    const found = cache.get(key);
    if (found) return found;

    const S = 220;
    const spriteDPR = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);

    const off = document.createElement("canvas") as HTMLCanvasElement & { __cssW?: number; __cssH?: number };
    off.width = Math.floor(S * spriteDPR);
    off.height = Math.floor(S * spriteDPR);
    off.__cssW = S;
    off.__cssH = S;

    const c = off.getContext("2d")!;
    c.scale(spriteDPR, spriteDPR);
    c.translate(S / 2, S / 2);
    c.lineJoin = "round";
    c.lineCap = "round";

    const halo = c.createRadialGradient(0, 0, 0, 0, 0, S * 0.62);
    halo.addColorStop(0, "rgba(255,215,0,0.28)");
    halo.addColorStop(0.55, "rgba(255,239,170,0.18)");
    halo.addColorStop(1, "rgba(255,239,170,0)");
    c.fillStyle = halo;
    c.beginPath();
    c.arc(0, 0, S * 0.62, 0, Math.PI * 2);
    c.fill();

    const len = petalL * 5.5;
    const wid = petalW * 5.5;
    const ringR = Math.min(S * 0.24, len * 0.55);
    const step = (Math.PI * 2) / petals;

    for (let i = 0; i < petals; i++) {
      const ang = i * step;
      const variation = (Math.sin(i * 2.3) * 0.15 + Math.cos(i * 1.7) * 0.1) * 6;
      const cx = Math.cos(ang) * (ringR + variation * 0.4);
      const cy = Math.sin(ang) * (ringR + variation * 0.4);

      c.save();
      c.translate(cx, cy);
      c.rotate(ang + variation * 0.03);

      const grd = c.createLinearGradient(0, -len / 2, 0, len / 2);
      const hl = rand(PETAL_HIGHLIGHTS),
        sh = rand(PETAL_SHADOWS);
      grd.addColorStop(0.0, hl);
      grd.addColorStop(0.15, colorA);
      grd.addColorStop(0.4, colorB);
      grd.addColorStop(0.7, colorA);
      grd.addColorStop(0.85, sh);
      grd.addColorStop(1.0, rand(GOLDS));
      c.fillStyle = grd;

      c.shadowColor = "rgba(0,0,0,0.20)";
      c.shadowBlur = 7;

      drawPetalShape(c, len, wid);

      c.shadowBlur = 0;
      const nervGrd = c.createLinearGradient(0, -len / 2, 0, len / 4);
      nervGrd.addColorStop(0, "rgba(255,255,255,0.55)");
      nervGrd.addColorStop(0.3, "rgba(255,255,255,0.25)");
      nervGrd.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = nervGrd;
      c.fillRect(-0.6, -len / 2, 1.2, len * 0.75);

      for (let t = 0; t < 3; t++) {
        const tx = (Math.random() - 0.5) * wid * 0.55;
        const ty = (Math.random() - 0.5) * len * 0.55;
        const r = Math.random() * 2 + 1;
        c.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.18})`;
        c.beginPath();
        c.arc(tx, ty, r, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    c.shadowColor = "rgba(0,0,0,0.28)";
    c.shadowBlur = 6;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 2;

    const coreSize = Math.min(26, S * 0.12);
    const core = c.createRadialGradient(0, 0, 2, 0, 0, coreSize);
    core.addColorStop(0.0, "#1a0e00");
    core.addColorStop(0.2, center);
    core.addColorStop(0.5, rand(GOLDS));
    core.addColorStop(0.8, center);
    core.addColorStop(1.0, "#2e1a0f");
    c.fillStyle = core;
    c.beginPath();
    c.arc(0, 0, coreSize, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;

    for (let s = 0; s < 10; s++) {
      const sAng = (s / 10) * Math.PI * 2;
      const sRadius = 6 + Math.random() * 8;
      const sx = Math.cos(sAng) * sRadius;
      const sy = Math.sin(sAng) * sRadius;
      const sSize = 1 + Math.random() * 2;
      c.fillStyle = rand(GOLDS);
      c.beginPath();
      c.arc(sx, sy, sSize, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.beginPath();
      c.arc(sx - 0.5, sy - 0.5, sSize * 0.3, 0, Math.PI * 2);
      c.fill();
    }

    c.strokeStyle = "rgba(139,69,19,0.60)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, coreSize * 0.7, 0, Math.PI * 2);
    c.stroke();

    cache.set(key, off);
    return off;
  };

  const getHeartSprite = (key: string, colorA: string, colorB: string) => {
    const cache = spriteCache.current;
    const found = cache.get(key);
    if (found) return found;

    const S = 160;
    const spriteDPR = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const off = document.createElement("canvas") as HTMLCanvasElement & { __cssW?: number; __cssH?: number };
    off.width = Math.floor(S * spriteDPR);
    off.height = Math.floor(S * spriteDPR);
    off.__cssW = S;
    off.__cssH = S;

    const c = off.getContext("2d")!;
    c.scale(spriteDPR, spriteDPR);
    c.translate(S / 2, S / 2);

    const halo = c.createRadialGradient(0, 0, 0, 0, 0, S * 0.5);
    halo.addColorStop(0, "rgba(255,105,97,0.5)");
    halo.addColorStop(0.5, "rgba(255,182,193,0.35)");
    halo.addColorStop(1, "rgba(255,105,97,0)");
    c.fillStyle = halo;
    c.beginPath();
    c.arc(0, 0, S * 0.5, 0, Math.PI * 2);
    c.fill();

    const s = 45;
    const grd = c.createRadialGradient(0, 0, 0, 0, 0, s * 1.2);
    grd.addColorStop(0, colorA);
    grd.addColorStop(0.6, colorB);
    grd.addColorStop(1, "#8e0000");
    c.fillStyle = grd;
    c.shadowColor = "rgba(0,0,0,0.22)";
    c.shadowBlur = 8;

    const path = new Path2D();
    path.moveTo(0, -s * 0.3);
    path.bezierCurveTo(s * 0.5, -s * 1.3, s * 1.5, -s * 0.1, 0, s * 1.2);
    path.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.5, -s * 1.3, 0, -s * 0.3);
    path.closePath();
    c.fill(path);
    c.shadowBlur = 0;

    cache.set(key, off);
    return off;
  };

  const ensureFlowerByKey = (k: string) => {
    const [, petals, l, w, cA, cB, center] = k.split(":");
    return getFlowerSprite(k, parseInt(petals), parseInt(l) / 10, parseInt(w) / 10, cA, cB, center);
  };
  const ensureHeartByKey = (k: string) => {
    const [, cA, cB] = k.split(":");
    return getHeartSprite(k, cA, cB);
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const parent = containerRef.current!;

    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    const isIOSSafari = /iP(hone|od|ad)/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS/.test(ua);

    const ctx = canvas.getContext("2d", {
      alpha: true,
      willReadFrequently: false,
      desynchronized: isIOSSafari ? false : true,
    })!;
    ctxRef.current = ctx;

    const back = document.createElement("canvas");
    const bctx = back.getContext("2d", { alpha: true })!;
    backCanvasRef.current = back;
    bctxRef.current = bctx;

    (ctx as any).imageSmoothingEnabled = true;
    (ctx as any).imageSmoothingQuality = "high";
    (bctx as any).imageSmoothingEnabled = true;
    (bctx as any).imageSmoothingQuality = "high";

    const prefersReduced =
      typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const doResize = () => {
      const dpr = Math.min(2.25, Math.max(1, window.devicePixelRatio || 1));
      dprRef.current = dpr;
      const w = parent.clientWidth,
        h = parent.clientHeight;

      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      back.width = canvas.width;
      back.height = canvas.height;
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, w, h);
    };

    let resizeScheduled = false;
    const resize = () => {
      if (resizeScheduled) return;
      resizeScheduled = true;
      requestAnimationFrame(() => {
        doResize();
        resizeScheduled = false;
      });
    };

    resize();
    const rszObserver = new ResizeObserver(resize);
    rszObserver.observe(parent);

    function primeSpritePools() {
      const PETALS = [16, 18, 20, 22, 24];
      const LENS = [15, 18, 22, 26];
      const WIDS = [9, 12, 14, 16];

      const pickPair = (arr: string[]) => [rand(arr), rand(arr)];
      const makeFlowerKey = () => {
        const petals = rand(PETALS);
        const petalL = rand(LENS);
        const petalW = rand(WIDS);
        const [colorA, colorB] = pickPair(YELLOWS);
        const center = rand(CENTERS);
        return `flower:${petals}:${Math.round(petalL * 10)}:${Math.round(petalW * 10)}:${colorA}:${colorB}:${center}`;
      };
      const makeHeartKey = () => {
        const [a, b] = pickPair(HEARTS);
        return `heart:${a}:${b}`;
      };

      const FIRST_FLOWERS = 6,
        FIRST_HEARTS = 2;
      for (let i = 0; i < FIRST_FLOWERS; i++) {
        const k = makeFlowerKey();
        ensureFlowerByKey(k);
        flowerKeysRef.current.push(k);
      }
      for (let i = 0; i < FIRST_HEARTS; i++) {
        const k = makeHeartKey();
        ensureHeartByKey(k);
        heartKeysRef.current.push(k);
      }

      const TARGET_FLOWERS = 24,
        TARGET_HEARTS = 8;
      const buildMore = () => {
        let built = 0;
        while (flowerKeysRef.current.length < TARGET_FLOWERS && built < 4) {
          const k = makeFlowerKey();
          ensureFlowerByKey(k);
          flowerKeysRef.current.push(k);
          built++;
        }
        while (heartKeysRef.current.length < TARGET_HEARTS && built < 6) {
          const k = makeHeartKey();
          ensureHeartByKey(k);
          heartKeysRef.current.push(k);
          built++;
        }
        if (flowerKeysRef.current.length < TARGET_FLOWERS || heartKeysRef.current.length < TARGET_HEARTS) {
          rIC(buildMore);
        }
      };
      rIC(buildMore);
    }

    let particles: Particle[] = [];
    let sparkles: {
      x: number;
      y: number;
      r: number;
      phase: number;
      speed: number;
      intensity: number;
      color: string;
    }[] = [];

    function seedSparkles() {
      sparkles = [];
      const w = parent.clientWidth,
        h = parent.clientHeight,
        area = w * h;
      const base = prefersReduced ? 36 : Math.min(240, Math.max(58, Math.floor(area / 27000)));
      for (let i = 0; i < base; i++) {
        sparkles.push({
          x: rnd(0, w),
          y: rnd(0, h),
          r: rnd(0.8, 2.0),
          phase: rnd(0, Math.PI * 2),
          speed: rnd(0.4, 1.5),
          intensity: rnd(0.25, 0.6),
          color: Math.random() > 0.7 ? rand(GOLDS) : "#ffffff",
        });
      }
    }

    const baseTargetForArea = () => {
      const w = parent.clientWidth,
        h = parent.clientHeight,
        dpr = dprRef.current;
      const scaleByArea = (w * h) / (390 * 844);
      const cap = prefersReduced ? 110 : 800;
      const min = prefersReduced ? 28 : 70;
      return Math.min(cap, Math.max(min, Math.floor(density * scaleByArea * (1 / (0.6 + 0.4 * dpr)))));
    };

    function makeParticle(x?: number, y?: number, forcedSize?: number) {
      const w = parent.clientWidth,
        h = parent.clientHeight;
      const pick = Math.random();
      const baseDir = direction === "up" ? -1 : 1;
      const sc = (forcedSize ?? rnd(0.85, 1.35)) * size;

      if (pick > 0.92) {
        const p: POrb = {
          type: "lightOrb",
          x: x ?? rnd(0, w),
          y: y ?? rnd(0, h),
          vx: rnd(-0.15, 0.15) * speed,
          vy: rnd(0.1, 0.33) * baseDir * speed,
          rot: rnd(0, Math.PI * 2),
          vr: rnd(-0.005, 0.005) * speed,
          scale: sc * 0.6,
          wobble: rnd(0.2, 1.0),
          age: 0,
          orbColor: rand(GOLDS),
          pulseSpeed: rnd(0.8, 2.0),
        };
        particles.push(p);
      } else if (pick > 0.85) {
        const p: PDust = {
          type: "goldDust",
          x: x ?? rnd(0, w),
          y: y ?? rnd(0, h),
          vx: rnd(-0.1, 0.1) * speed,
          vy: rnd(0.06, 0.26) * baseDir * speed,
          rot: rnd(0, Math.PI * 2),
          vr: rnd(-0.02, 0.02) * speed,
          scale: sc * 0.32,
          wobble: rnd(0.5, 1.5),
          age: 0,
          goldColor: rand(GOLDS),
          intensity: rnd(0.4, 0.9),
        };
        particles.push(p);
      } else if (pick < heartsRatio) {
        const k = heartKeysRef.current.length ? rand(heartKeysRef.current) : `heart:${rand(HEARTS)}:${rand(HEARTS)}`;
        ensureHeartByKey(k);
        const [, colorA, colorB] = k.split(":");
        const p: PHeart = {
          type: "heart",
          x: x ?? rnd(0, w),
          y: y ?? rnd(0, h),
          vx: rnd(-0.18, 0.18) * speed,
          vy: rnd(0.18, 0.5) * baseDir * speed,
          rot: rnd(0, Math.PI * 2),
          vr: rnd(-0.008, 0.008) * speed,
          scale: sc,
          wobble: rnd(0.3, 1.5),
          age: 0,
          colorA,
          colorB,
          spriteKey: k,
        };
        particles.push(p);
      } else {
        const fk = flowerKeysRef.current.length
          ? rand(flowerKeysRef.current)
          : `flower:20:180:120:${rand(YELLOWS)}:${rand(YELLOWS)}:${rand(CENTERS)}`;
        ensureFlowerByKey(fk);
        const [, petals, l, w_, cA, cB, center] = fk.split(":");
        const p: PFlower = {
          type: "flower",
          x: x ?? rnd(0, w),
          y: y ?? rnd(0, h),
          vx: rnd(-0.2, 0.2) * speed,
          vy: rnd(0.2, 0.55) * baseDir * speed,
          rot: rnd(0, Math.PI * 2),
          vr: rnd(-0.008, 0.008) * speed,
          scale: sc,
          wobble: rnd(0.4, 2.0),
          age: 0,
          petals: parseInt(petals),
          petalL: parseInt(l) / 10,
          petalW: parseInt(w_) / 10,
          colorA: cA,
          colorB: cB,
          center,
          spriteKey: fk,
        };
        particles.push(p);
      }
    }

    function seedInitialGradual() {
      const target = baseTargetForArea();
      const INSTANT = Math.min(60, target);
      for (let i = 0; i < INSTANT; i++) makeParticle();
      let remain = target - INSTANT;
      const addBatch = () => {
        const n = Math.min(36, remain);
        for (let j = 0; j < n; j++) makeParticle();
        remain -= n;
        if (remain > 0) rIC(addBatch);
      };
      if (remain > 0) rIC(addBatch);
    }

    function drawDust(ctx: CanvasRenderingContext2D, p: PDust) {
      const s = 3 * p.scale;
      const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 2);
      const alpha = Math.floor(p.intensity * 255)
        .toString(16)
        .padStart(2, "0");
      grd.addColorStop(0, `${p.goldColor}${alpha}`);
      grd.addColorStop(1, "rgba(255,215,0,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    function drawOrb(ctx: CanvasRenderingContext2D, p: POrb) {
      const pulse = 0.5 + 0.5 * Math.sin(p.age * p.pulseSpeed);
      const s = 8 * p.scale * pulse;
      const grd = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s);
      grd.addColorStop(0, `${p.orbColor}CC`);
      grd.addColorStop(0.5, `${p.orbColor}66`);
      grd.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
      ctx.fill();
    }
    function drawSprite(
      ctx: CanvasRenderingContext2D,
      img: HTMLCanvasElement & { __cssW?: number; __cssH?: number },
      x: number,
      y: number,
      rot: number,
      scale: number
    ) {
      const cssW = img.__cssW ?? img.width;
      const cssH = img.__cssH ?? img.height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale * 0.9, scale * 0.9);
      ctx.drawImage(img, -cssW / 2, -cssH / 2, cssW, cssH);
      ctx.restore();
    }

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const burst = prefersReduced ? 10 : 28;
      for (let i = 0; i < burst; i++) {
        const r = Math.random();
        if (r < 0.4) makeParticle(x, y, rnd(1.0, 1.7));
        else if (r < 0.7) makeParticle(x, y, rnd(0.85, 1.35));
        else if (r < 0.9) makeParticle(x, y, rnd(0.5, 1.0));
        else makeParticle(x, y, rnd(0.6, 1.2));
      }
    };

    let last = performance.now();
    let curTarget = baseTargetForArea();
    let fpsAccum = 0,
      fpsFrames = 0,
      lastAdapt = last;

    function loop(now: number) {
      if (pausedRef.current) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      const front = ctxRef.current!;
      const draw = bctxRef.current!; // 🔁 dibujamos en el back buffer
      const back = backCanvasRef.current!;
      const w = parent.clientWidth,
        h = parent.clientHeight;

      const dt = Math.min(0.03, (now - last) / 1000);
      last = now;

      fpsAccum += 1 / dt;
      fpsFrames++;
      if (now - lastAdapt > 700) {
        const avg = fpsAccum / fpsFrames;
        fpsAccum = 0;
        fpsFrames = 0;
        lastAdapt = now;
        const base = baseTargetForArea();
        if (avg < 52) curTarget = Math.max(60, Math.floor(curTarget * 0.92));
        else if (avg > 65) curTarget = Math.min(base, Math.floor(curTarget * 1.06));
      }

      const baseNow = baseTargetForArea();
      if (curTarget < baseNow) curTarget = Math.min(baseNow, curTarget + 8);

      while (particles.length < curTarget) makeParticle();
      if (particles.length > curTarget) particles.length = curTarget;

      draw.clearRect(0, 0, w, h);

      for (let i = 0; i < sparkles.length; i++) {
        const s = sparkles[i];
        s.phase += 0.003 * s.speed;
        const alpha = s.intensity * (0.3 + 0.4 * (0.5 + Math.sin(now * 0.0008 + s.phase) * 0.5));
        const g = draw.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 4);
        const a1 = Math.floor(alpha * 255)
          .toString(16)
          .padStart(2, "0");
        const a2 = Math.floor(alpha * 0.5 * 255)
          .toString(16)
          .padStart(2, "0");
        g.addColorStop(0, `${s.color}${a1}`);
        g.addColorStop(0.5, `${s.color}${a2}`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        draw.fillStyle = g;
        draw.beginPath();
        draw.arc(s.x, s.y, s.r * 4, 0, Math.PI * 2);
        draw.fill();
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]!;
        p.age += dt;
        const sway = Math.sin((p.age + i) * 0.5) * 0.25 * p.wobble;
        p.x += p.vx + sway;
        p.y += p.vy;
        p.rot += p.vr;

        if (direction === "up") {
          if (p.y < -60 * p.scale) p.y = h + 60 * p.scale;
        } else {
          if (p.y > h + 60 * p.scale) p.y = -60 * p.scale;
        }
        if (p.x < -60) p.x = w + 60;
        if (p.x > w + 60) p.x = -60;

        if (p.type === "goldDust") drawDust(draw, p);
        else if (p.type === "lightOrb") drawOrb(draw, p);
        else if (p.type === "flower") drawSprite(draw, spriteCache.current.get(p.spriteKey)!, p.x, p.y, p.rot, p.scale);
        else if (p.type === "heart") drawSprite(draw, spriteCache.current.get(p.spriteKey)!, p.x, p.y, p.rot, p.scale);
      }

      // 👉 present: copiamos del back al front en UNA sola operación
      front.clearRect(0, 0, w, h);
      front.drawImage(back, 0, 0, w, h);

      rafRef.current = requestAnimationFrame(loop);
    }

    const visHandler = () => {
      pausedRef.current = document.visibilityState !== "visible";
    };
    document.addEventListener("visibilitychange", visHandler);
    canvas.addEventListener("pointerdown", onPointer, { passive: true });

    // orden estable
    primeSpritePools();
    seedSparkles();
    rafRef.current = requestAnimationFrame(loop);
    seedInitialGradual();

    return () => {
      cancelAnimationFrame(rafRef.current);
      rszObserver.disconnect();
      document.removeEventListener("visibilitychange", visHandler);
      canvas.removeEventListener("pointerdown", onPointer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [density, speed, size, heartsRatio, direction]);

  const css = useMemo(
    () => `
    .yf-container{
      position:fixed; inset:0; width:100dvw; height:100dvh; overflow:hidden;
      touch-action:manipulation; background:#fff4c2; isolation:isolate;
    }
    .yf-bg,.yf-vignette{position:absolute; inset:0; pointer-events:none;}
    .yf-bg{
      background: linear-gradient(130deg,#fff9db, #ffe7a4 25%, #ffd97a 50%, #ffcc80 75%, #ffb74d);
      animation: yfShift 16s ease-in-out infinite alternate;
      will-change: transform, background-position;
      transform: translateZ(0);
    }
    @keyframes yfShift{
      0%{background-position:0% 0%; transform: scale(1.02);}
      100%{background-position:100% 100%; transform: scale(1.04);}
    }
    .yf-vignette{
      background:
        radial-gradient(60% 60% at 50% 50%, rgba(255,215,0,0.08), rgba(255,215,0,0.02) 60%, transparent 85%),
        radial-gradient(120% 120% at 50% 50%, transparent 60%, rgba(0,0,0,0.08) 100%);
      mix-blend-mode: multiply;
      will-change: opacity;
      transform: translateZ(0);
    }
    .yf-msg{
      position:absolute; inset:0; display:grid; place-items:center; pointer-events:none;
      padding:clamp(8px,2vw,24px); text-align:center;
    }
    .yf-msg span{
      font-family: "Playfair Display","Georgia","Times New Roman",serif,-apple-system,system-ui,Arial,sans-serif;
      font-weight: 600; font-style: italic;
      font-size: clamp(22px, 5.8vw, 42px); line-height: 1.4; letter-spacing: 0.02em;
      max-width: min(85dvw, 800px); padding: clamp(16px, 3vw, 24px);

      color: #1a1a1a;
      text-shadow: 0 1px 0 rgba(255,255,255,0.8), 0 2px 4px rgba(0,0,0,0.25), 0 4px 12px rgba(0,0,0,0.15);

      background: linear-gradient(135deg, rgba(255,255,255,0.15) 0%, rgba(255,248,220,0.12) 50%, rgba(255,255,255,0.08) 100%);
      backdrop-filter: blur(8px) saturate(1.1);
      border: 1px solid rgba(255,255,255,0.25);
      border-radius: 20px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.4);

      text-align:center; text-wrap: balance;
      animation: messageGlow 4s ease-in-out infinite alternate;
    }
    @keyframes messageGlow{
      0%{ box-shadow: 0 8px 32px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.4), 0 0 20px rgba(255,215,0,0.1); }
      100%{ box-shadow: 0 12px 40px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.5), 0 0 30px rgba(255,215,0,0.2); }
    }
    @supports (padding: env(safe-area-inset-bottom)){
      .yf-container{ padding-bottom: env(safe-area-inset-bottom); padding-top: env(safe-area-inset-top); }
    }
    @media (prefers-reduced-motion: reduce){
      .yf-bg{ animation:none; }
      .yf-msg span{ animation:none; }
    }
  `,
    []
  );

  return (
    <div ref={containerRef} className="yf-container">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="yf-bg" />
      <div className="yf-vignette" />
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          display: "block",
          transform: "translateZ(0)",
          willChange: "transform, opacity",
          backfaceVisibility: "hidden",
          contain: "paint",
        }}
      />
      {showMsg && message ? (
        <div className="yf-msg">
          <span>{message}</span>
        </div>
      ) : null}
    </div>
  );
}
