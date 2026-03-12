import { useState, useRef, useEffect, useCallback } from "react";

const PRESETS = {
  marathon_green: {
    name: "MARATHON Green",
    dither: { enabled: true, type: "bayer", scale: 3, strength: 0.8 },
    scanlines: { enabled: true, gap: 2, opacity: 0.4, speed: 0 },
    glitch: { enabled: true, intensity: 0.15, blockSize: 8, speed: 0.5 },
    rgbShift: { enabled: true, amount: 3, angle: 0 },
    colorMap: { enabled: true, palette: "green_mono" },
    noise: { enabled: true, amount: 0.08, speed: 0.3 },
    pixelate: { enabled: false, size: 1 },
    vignette: { enabled: true, strength: 0.5 },
    crt: { enabled: false, curvature: 0 },
    blockGlitch: { enabled: false, count: 0, maxSize: 40 },
  },
  marathon_yellow: {
    name: "TRAXUS Yellow",
    dither: { enabled: true, type: "bayer", scale: 4, strength: 0.9 },
    scanlines: { enabled: true, gap: 3, opacity: 0.5, speed: 0.2 },
    glitch: { enabled: true, intensity: 0.3, blockSize: 12, speed: 0.8 },
    rgbShift: { enabled: false, amount: 0, angle: 0 },
    colorMap: { enabled: true, palette: "yellow_blue" },
    noise: { enabled: true, amount: 0.12, speed: 0.5 },
    pixelate: { enabled: true, size: 2 },
    vignette: { enabled: false, strength: 0 },
    crt: { enabled: false, curvature: 0 },
    blockGlitch: { enabled: true, count: 15, maxSize: 60 },
  },
  marathon_hud: {
    name: "UESC HUD",
    dither: { enabled: true, type: "atkinson", scale: 2, strength: 1.0, halftoneAngle: 0 },
    scanlines: { enabled: true, gap: 2, opacity: 0.3, speed: 0.1 },
    glitch: { enabled: true, intensity: 0.08, blockSize: 4, speed: 0.3 },
    rgbShift: { enabled: true, amount: 2, angle: 45 },
    colorMap: { enabled: true, palette: "red_cyan" },
    noise: { enabled: true, amount: 0.05, speed: 0.2 },
    pixelate: { enabled: false, size: 1 },
    vignette: { enabled: true, strength: 0.7 },
    crt: { enabled: true, curvature: 0.3 },
    blockGlitch: { enabled: false, count: 0, maxSize: 40 },
  },
  marathon_radar: {
    name: "MRTHN Radar",
    dither: { enabled: true, type: "halftone", scale: 3, strength: 1.0, halftoneAngle: 45 },
    scanlines: { enabled: true, gap: 1, opacity: 0.25, speed: 0.05 },
    glitch: { enabled: false, intensity: 0, blockSize: 8, speed: 0 },
    rgbShift: { enabled: false, amount: 0, angle: 0 },
    colorMap: { enabled: true, palette: "green_white" },
    noise: { enabled: true, amount: 0.1, speed: 0.4 },
    pixelate: { enabled: true, size: 2 },
    vignette: { enabled: true, strength: 0.8 },
    crt: { enabled: true, curvature: 0.5 },
    blockGlitch: { enabled: false, count: 0, maxSize: 40 },
  },
  marathon_colony: {
    name: "Colony Blueprint",
    dither: { enabled: true, type: "floyd", scale: 2, strength: 0.8, halftoneAngle: 0 },
    scanlines: { enabled: false, gap: 2, opacity: 0, speed: 0 },
    glitch: { enabled: true, intensity: 0.05, blockSize: 6, speed: 0.2 },
    rgbShift: { enabled: true, amount: 1, angle: 90 },
    colorMap: { enabled: true, palette: "blue_orange" },
    noise: { enabled: true, amount: 0.06, speed: 0.15 },
    pixelate: { enabled: false, size: 1 },
    vignette: { enabled: false, strength: 0 },
    crt: { enabled: false, curvature: 0 },
    blockGlitch: { enabled: true, count: 5, maxSize: 30 },
  },
};

const PALETTES = {
  green_mono: { name: "Green Mono", colors: [[0,30,0],[0,80,0],[0,160,0],[0,220,0],[120,255,80]] },
  yellow_blue: { name: "Yellow / Blue", colors: [[0,0,40],[0,0,180],[200,200,0],[255,255,0],[255,255,200]] },
  red_cyan: { name: "Red / Cyan", colors: [[20,0,0],[180,0,0],[255,60,60],[0,180,180],[200,255,255]] },
  green_white: { name: "Green / White", colors: [[0,20,0],[0,80,20],[0,160,40],[120,200,100],[200,255,200]] },
  blue_orange: { name: "Blue / Orange", colors: [[0,0,60],[0,40,180],[0,80,255],[200,120,0],[255,180,60]] },
  amber: { name: "Amber CRT", colors: [[10,5,0],[60,30,0],[160,80,0],[220,140,0],[255,200,60]] },
  purple_pink: { name: "Purple / Pink", colors: [[10,0,20],[60,0,80],[140,0,180],[200,0,200],[255,100,255]] },
  white_mono: { name: "White Mono", colors: [[0,0,0],[40,40,40],[100,100,100],[180,180,180],[255,255,255]] },
};

const BAYER4 = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
const BAYER2 = [[0,2],[3,1]];
const BAYER8 = (() => {
  const m = [];
  for (let y = 0; y < 8; y++) {
    m[y] = [];
    for (let x = 0; x < 8; x++) {
      const bit5 = ((x & 4) >> 2) | ((y & 4) >> 1);
      const bit34 = ((x & 2) >> 1) | (y & 2);
      const bit12 = (x & 1) | ((y & 1) << 1);
      m[y][x] = (bit5 << 4) | (bit34 << 2) | bit12;
    }
  }
  return m;
})();

function getDitherMatrix(type) {
  if (type === "ordered4") return { matrix: BAYER4, size: 4, max: 16 };
  if (type === "ordered2") return { matrix: BAYER2, size: 2, max: 4 };
  return { matrix: BAYER8, size: 8, max: 64 };
}

function findClosestColor(r, g, b, palette) {
  let minDist = Infinity, best = palette[0];
  for (const c of palette) {
    const dr = r - c[0], dg = g - c[1], db = b - c[2];
    const d = dr * dr + dg * dg + db * db;
    if (d < minDist) { minDist = d; best = c; }
  }
  return best;
}

function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
}

function hexToRgb(hex) {
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [0, 0, 0];
}

function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01, unit = "" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
      <span style={{ fontSize: 10, width: 72, flexShrink: 0, textTransform: "uppercase", letterSpacing: "0.06em", opacity: 0.55, fontFamily: "inherit" }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{ flex: 1, height: 3, accentColor: "#a3e635", cursor: "pointer" }} />
      <span style={{ fontSize: 10, width: 44, textAlign: "right", fontFamily: "inherit", color: "#a3e635" }}>
        {Number.isInteger(step) ? value : value.toFixed(2)}{unit}
      </span>
    </div>
  );
}

function EffectSection({ title, enabled, onToggle, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div style={{ borderBottom: "1px solid #161616", opacity: enabled ? 1 : 0.4, transition: "opacity 0.2s" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button onClick={() => onToggle(!enabled)} style={{
          display: "flex", alignItems: "center", gap: 8, width: "100%", textAlign: "left", padding: "7px 8px",
          fontSize: 11, textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 700,
          background: "none", border: "none", cursor: "pointer", color: enabled ? "#a3e635" : "#444", fontFamily: "inherit",
        }}>
          <span style={{ display: "inline-block", width: 10, height: 10, border: `1.5px solid ${enabled ? "#a3e635" : "#444"}`, background: enabled ? "#a3e635" : "transparent" }} />
          {title}
        </button>
        {enabled && (
          <button onClick={() => setOpen(!open)} style={{ color: "#444", background: "none", border: "none", cursor: "pointer", padding: "4px 10px", fontSize: 12, fontFamily: "inherit" }}>
            {open ? "−" : "+"}
          </button>
        )}
      </div>
      {open && enabled && <div style={{ padding: "0 8px 8px" }}>{children}</div>}
    </div>
  );
}

export default function App() {
  const canvasRef = useRef(null);
  const srcCanvasRef = useRef(null);
  const animRef = useRef(null);
  const fileRef = useRef(null);
  const imgRef = useRef(null);
  const vidRef = useRef(null);
  const timeR = useRef(0);
  const lastT = useRef(0);

  const [hasSource, setHasSource] = useState(false);
  const [sourceType, setSourceType] = useState(null);
  const [fileName, setFileName] = useState("");
  const [activePreset, setActivePreset] = useState("marathon_green");
  const [params, setParams] = useState(JSON.parse(JSON.stringify(PRESETS.marathon_green)));
  const [cSize, setCSize] = useState({ w: 800, h: 450 });
  const [showPanel, setShowPanel] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  const updateParam = useCallback((sec, key, val) => {
    setParams(p => ({ ...p, [sec]: { ...p[sec], [key]: val } }));
    setActivePreset("custom");
  }, []);

  const loadPreset = useCallback((key) => {
    setActivePreset(key);
    setParams(JSON.parse(JSON.stringify(PRESETS[key])));
  }, []);

  const handleFile = useCallback((file) => {
    if (!file) return;
    setFileName(file.name);
    const isVid = file.type.startsWith("video/");
    const isImg = file.type.startsWith("image/") || file.name.toLowerCase().endsWith(".svg");

    if (isImg) {
      vidRef.current = null;
      setSourceType("image");
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          imgRef.current = img;
          let w = img.naturalWidth, h = img.naturalHeight;
          const maxW = 1200, maxH = 800;
          if (w > maxW) { h = (h * maxW) / w; w = maxW; }
          if (h > maxH) { w = (w * maxH) / h; h = maxH; }
          setCSize({ w: Math.round(w), h: Math.round(h) });
          setHasSource(true);
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    } else if (isVid) {
      imgRef.current = null;
      setSourceType("video");
      const url = URL.createObjectURL(file);
      const vid = document.createElement("video");
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.preload = "auto";
      vid.onloadeddata = () => {
        vidRef.current = vid;
        let w = vid.videoWidth, h = vid.videoHeight;
        const maxW = 1200, maxH = 800;
        if (w > maxW) { h = (h * maxW) / w; w = maxW; }
        if (h > maxH) { w = (w * maxH) / h; h = maxH; }
        setCSize({ w: Math.round(w), h: Math.round(h) });
        setHasSource(true);
        vid.play().catch(() => {});
      };
      vid.src = url;
    }
  }, []);

  // --- RENDER ---
  const render = useCallback((ts) => {
    const dt = lastT.current ? ts - lastT.current : 16;
    lastT.current = ts;
    timeR.current += dt * 0.001;
    const t = timeR.current;

    const canvas = canvasRef.current;
    const src = srcCanvasRef.current;
    if (!canvas || !src) { animRef.current = requestAnimationFrame(render); return; }

    const { w, h } = cSize;
    canvas.width = w; canvas.height = h;
    src.width = w; src.height = h;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const sCtx = src.getContext("2d", { willReadFrequently: true });

    sCtx.fillStyle = "#000";
    sCtx.fillRect(0, 0, w, h);

    const vid = vidRef.current;
    const img = imgRef.current;
    if (vid && vid.readyState >= 2) {
      sCtx.drawImage(vid, 0, 0, w, h);
    } else if (img) {
      sCtx.drawImage(img, 0, 0, w, h);
    } else {
      const gr = sCtx.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, `hsl(${(t * 12) % 360},40%,10%)`);
      gr.addColorStop(1, `hsl(${(t * 12 + 180) % 360},30%,6%)`);
      sCtx.fillStyle = gr;
      sCtx.fillRect(0, 0, w, h);
      sCtx.strokeStyle = "rgba(163,230,53,0.06)";
      sCtx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) { sCtx.beginPath(); sCtx.moveTo(x, 0); sCtx.lineTo(x, h); sCtx.stroke(); }
      for (let y = 0; y < h; y += 32) { sCtx.beginPath(); sCtx.moveTo(0, y); sCtx.lineTo(w, y); sCtx.stroke(); }
      sCtx.fillStyle = "#a3e635";
      sCtx.font = `bold ${Math.min(w / 12, 56)}px monospace`;
      sCtx.textAlign = "center"; sCtx.textBaseline = "middle";
      sCtx.fillText("DROP FILE HERE", w / 2, h / 2 - 16);
      sCtx.fillStyle = "rgba(163,230,53,0.35)";
      sCtx.font = `${Math.min(w / 24, 20)}px monospace`;
      sCtx.fillText("or click IMPORT — image, video, svg", w / 2, h / 2 + 28);
    }

    // Pixelate
    if (params.pixelate.enabled && params.pixelate.size > 1) {
      const ps = Math.round(params.pixelate.size);
      const tmp = document.createElement("canvas");
      tmp.width = Math.ceil(w / ps); tmp.height = Math.ceil(h / ps);
      tmp.getContext("2d").drawImage(src, 0, 0, tmp.width, tmp.height);
      sCtx.imageSmoothingEnabled = false;
      sCtx.clearRect(0, 0, w, h);
      sCtx.drawImage(tmp, 0, 0, tmp.width, tmp.height, 0, 0, w, h);
      sCtx.imageSmoothingEnabled = true;
    }

    let iD = sCtx.getImageData(0, 0, w, h);
    let d = iD.data;

    // RGB Shift
    if (params.rgbShift.enabled && params.rgbShift.amount > 0) {
      const a = params.rgbShift.amount, ang = (params.rgbShift.angle * Math.PI) / 180;
      const dx = Math.round(Math.cos(ang) * a), dy = Math.round(Math.sin(ang) * a);
      const nd = new Uint8ClampedArray(d.length);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        nd[i] = d[(Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))) * 4];
        nd[i + 1] = d[i + 1];
        nd[i + 2] = d[(Math.min(h - 1, Math.max(0, y - dy)) * w + Math.min(w - 1, Math.max(0, x - dx))) * 4 + 2];
        nd[i + 3] = 255;
      }
      iD.data.set(nd); d = iD.data;
    }

    // Dither + Color
    if (params.dither.enabled || params.colorMap.enabled) {
      const pal = params.colorMap.enabled
        ? (params.colorMap.palette === "custom"
          ? (params.colorMap.customColors && params.colorMap.customColors.length >= 2 ? params.colorMap.customColors : null)
          : PALETTES[params.colorMap.palette]?.colors)
        : null;
      const sc = Math.max(1, Math.round(params.dither.scale));
      const str = params.dither.strength;
      const dtype = params.dither.type;
      const isOrdered = dtype === "bayer" || dtype === "ordered4" || dtype === "ordered2";
      const isErrorDiffusion = dtype === "floyd" || dtype === "atkinson";
      const isHalftone = dtype === "halftone";
      const isStipple = dtype === "stipple";

      // Floating point buffer for error diffusion
      let fb;
      if (isErrorDiffusion) {
        fb = new Float32Array(w * h * 3);
        for (let i = 0; i < w * h; i++) { fb[i*3] = d[i*4]; fb[i*3+1] = d[i*4+1]; fb[i*3+2] = d[i*4+2]; }
      }

      if (isOrdered && params.dither.enabled) {
        const { matrix: mt, size: ms, max: mm } = getDitherMatrix(dtype);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const thr = (mt[Math.floor(y / sc) % ms][Math.floor(x / sc) % ms] / mm - 0.5) * 255 * str;
          let r = Math.min(255, Math.max(0, d[i] + thr));
          let g = Math.min(255, Math.max(0, d[i+1] + thr));
          let b = Math.min(255, Math.max(0, d[i+2] + thr));
          if (pal) { const [cr,cg,cb] = findClosestColor(r,g,b,pal); d[i]=cr; d[i+1]=cg; d[i+2]=cb; }
          else { d[i]=r; d[i+1]=g; d[i+2]=b; }
        }
      } else if (isErrorDiffusion && params.dither.enabled) {
        // Floyd-Steinberg: 7/16, 3/16, 5/16, 1/16
        // Atkinson: 1/8 to 6 neighbors (spreads only 6/8 of error = more contrast)
        const isAtk = dtype === "atkinson";
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const fi = (y * w + x) * 3;
          let or = fb[fi], og = fb[fi+1], ob = fb[fi+2];
          let nr, ng, nb;
          if (pal) {
            [nr,ng,nb] = findClosestColor(Math.min(255,Math.max(0,or)),Math.min(255,Math.max(0,og)),Math.min(255,Math.max(0,ob)),pal);
          } else {
            nr = Math.round(or/255)*255; ng = Math.round(og/255)*255; nb = Math.round(ob/255)*255;
          }
          const er = (or - nr) * str, eg = (og - ng) * str, eb = (ob - nb) * str;
          const pi = (y * w + x) * 4;
          d[pi] = Math.min(255,Math.max(0,nr)); d[pi+1] = Math.min(255,Math.max(0,ng)); d[pi+2] = Math.min(255,Math.max(0,nb));
          if (isAtk) {
            const diffuse = (dx,dy,frac) => {
              const nx = x+dx, ny = y+dy;
              if (nx>=0 && nx<w && ny<h) { const ni=(ny*w+nx)*3; fb[ni]+=er*frac; fb[ni+1]+=eg*frac; fb[ni+2]+=eb*frac; }
            };
            diffuse(1,0,1/8); diffuse(2,0,1/8);
            diffuse(-1,1,1/8); diffuse(0,1,1/8); diffuse(1,1,1/8);
            diffuse(0,2,1/8);
          } else {
            const diffuse = (dx,dy,frac) => {
              const nx = x+dx, ny = y+dy;
              if (nx>=0 && nx<w && ny<h) { const ni=(ny*w+nx)*3; fb[ni]+=er*frac; fb[ni+1]+=eg*frac; fb[ni+2]+=eb*frac; }
            };
            diffuse(1,0,7/16); diffuse(-1,1,3/16); diffuse(0,1,5/16); diffuse(1,1,1/16);
          }
        }
      } else if (isHalftone && params.dither.enabled) {
        const dotR = sc * 2.5;
        const ang = (params.dither.halftoneAngle || 0) * Math.PI / 180;
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const rx = x * cosA + y * sinA, ry = -x * sinA + y * cosA;
          const cx = (Math.floor(rx / (dotR*2)) + 0.5) * dotR * 2;
          const cy = (Math.floor(ry / (dotR*2)) + 0.5) * dotR * 2;
          const dist = Math.sqrt((rx-cx)*(rx-cx) + (ry-cy)*(ry-cy));
          const lum = (d[i]*0.299 + d[i+1]*0.587 + d[i+2]*0.114) / 255;
          const threshold = lum * dotR * str;
          if (pal) {
            if (dist < threshold) {
              const [cr,cg,cb] = findClosestColor(d[i],d[i+1],d[i+2],pal);
              d[i]=cr; d[i+1]=cg; d[i+2]=cb;
            } else {
              d[i]=pal[0][0]; d[i+1]=pal[0][1]; d[i+2]=pal[0][2];
            }
          } else {
            const v = dist < threshold ? 255 : 0;
            d[i]=v; d[i+1]=v; d[i+2]=v;
          }
        }
      } else if (isStipple && params.dither.enabled) {
        // Random threshold dithering (stipple)
        const seed = 12345;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          // Deterministic pseudo-random per pixel for stable output
          const hash = Math.sin((x * 12.9898 + y * 78.233) * 43758.5453);
          const rnd = (hash - Math.floor(hash)) * 255 * str;
          let r = Math.min(255, Math.max(0, d[i] + (rnd - 127 * str)));
          let g = Math.min(255, Math.max(0, d[i+1] + (rnd - 127 * str)));
          let b = Math.min(255, Math.max(0, d[i+2] + (rnd - 127 * str)));
          if (pal) { const [cr,cg,cb] = findClosestColor(r,g,b,pal); d[i]=cr; d[i+1]=cg; d[i+2]=cb; }
          else { d[i]=r; d[i+1]=g; d[i+2]=b; }
        }
      } else if (pal) {
        // Color map only, no dither
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const [cr,cg,cb] = findClosestColor(d[i],d[i+1],d[i+2],pal);
          d[i]=cr; d[i+1]=cg; d[i+2]=cb;
        }
      }
    }

    // Glitch
    if (params.glitch.enabled && params.glitch.intensity > 0) {
      const int = params.glitch.intensity, bH = Math.max(1, Math.round(params.glitch.blockSize));
      const seed = Math.sin(t * params.glitch.speed * 10) * 10000;
      const nd = new Uint8ClampedArray(d.length); nd.set(d);
      for (let y = 0; y < h; y += bH) {
        const hash = Math.sin(seed + y * 0.1) * 43758.5453;
        const rnd = hash - Math.floor(hash);
        if (rnd > 1 - int) {
          const sh = Math.round((rnd - 0.5) * w * int * 0.5);
          for (let by = y; by < Math.min(y + bH, h); by++) for (let x = 0; x < w; x++) {
            const sx = Math.min(w - 1, Math.max(0, x + sh));
            const di = (by * w + x) * 4, si = (by * w + sx) * 4;
            nd[di] = d[si]; nd[di + 1] = d[si + 1]; nd[di + 2] = d[si + 2]; nd[di + 3] = 255;
          }
        }
      }
      iD.data.set(nd); d = iD.data;
    }

    // Block glitch
    if (params.blockGlitch.enabled && params.blockGlitch.count > 0) {
      const cnt = params.blockGlitch.count, mxS = params.blockGlitch.maxSize, seed = Math.floor(t * 3);
      for (let i = 0; i < cnt; i++) {
        const bx = Math.abs(Math.sin(seed * 13.37 + i * 7.77) * 43758.5453 % 1) * w;
        const by = Math.abs(Math.sin(seed * 17.31 + i * 11.13) * 43758.5453 % 1) * h;
        const bw = Math.abs(Math.sin(seed * 23.17 + i * 3.91) * 43758.5453 % 1) * mxS + 5;
        const bh = Math.abs(Math.sin(seed * 31.73 + i * 5.23) * 43758.5453 % 1) * mxS * 0.4 + 3;
        const sx = Math.abs(Math.sin(seed * 41.3 + i) * w * 0.3);
        for (let py = ~~by; py < Math.min(~~(by + bh), h); py++) for (let px = ~~bx; px < Math.min(~~(bx + bw), w); px++) {
          const spx = Math.min(w - 1, Math.max(0, ~~(sx + px - bx)));
          const di = (py * w + px) * 4, si = (py * w + spx) * 4;
          d[di] = d[si]; d[di + 1] = d[si + 1]; d[di + 2] = d[si + 2];
        }
      }
    }

    // Noise
    if (params.noise.enabled && params.noise.amount > 0) {
      const a = params.noise.amount * 255;
      for (let i = 0; i < d.length; i += 4) {
        const n = (Math.random() - 0.5) * a;
        d[i] = Math.min(255, Math.max(0, d[i] + n));
        d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
        d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
      }
    }

    ctx.putImageData(iD, 0, 0);

    // Scanlines
    if (params.scanlines.enabled && params.scanlines.opacity > 0) {
      const gap = Math.max(1, Math.round(params.scanlines.gap));
      const off = params.scanlines.speed > 0 ? (t * params.scanlines.speed * 50) % (gap * 2) : 0;
      ctx.fillStyle = `rgba(0,0,0,${params.scanlines.opacity})`;
      for (let y = 0; y < h; y += gap * 2) ctx.fillRect(0, y + off, w, gap);
    }

    // Vignette
    if (params.vignette.enabled && params.vignette.strength > 0) {
      const gr = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
      gr.addColorStop(0, "rgba(0,0,0,0)");
      gr.addColorStop(1, `rgba(0,0,0,${params.vignette.strength})`);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    }

    // CRT
    if (params.crt.enabled && params.crt.curvature > 0) {
      const c = params.crt.curvature * 0.05;
      ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(w / 2, h * c, w, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, h); ctx.quadraticCurveTo(w / 2, h - h * c, w, h); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(w * c, h / 2, 0, h); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w, 0); ctx.quadraticCurveTo(w - w * c, h / 2, w, h); ctx.closePath(); ctx.fill();
    }

    animRef.current = requestAnimationFrame(render);
  }, [cSize, hasSource, params]);

  useEffect(() => {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    lastT.current = 0;
    animRef.current = requestAnimationFrame(render);
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current); };
  }, [render]);

  const [exportUrl, setExportUrl] = useState(null);
  const [exportType, setExportType] = useState("png"); // "png" | "video"
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(5);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const recorderRef = useRef(null);
  const recChunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const recStartRef = useRef(0);

  const handleExportPng = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const url = c.toDataURL("image/png");
    try {
      const a = document.createElement("a");
      a.href = url; a.download = `marathon_${Date.now()}.png`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    } catch(e) {}
    setExportType("png");
    setExportUrl(url);
  }, []);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null; }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    recChunksRef.current = [];

    const stream = c.captureStream(30);
    // Try mp4 first, then webm
    const types = [
      "video/mp4;codecs=avc1",
      "video/mp4",
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ];
    let mimeType = "";
    for (const t of types) {
      if (MediaRecorder.isTypeSupported(t)) { mimeType = t; break; }
    }
    if (!mimeType) { alert("Video recording not supported in this browser"); return; }

    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recChunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setExportType("video");
      setExportUrl(url);
      setIsRecording(false);
      if (recTimerRef.current) { clearInterval(recTimerRef.current); recTimerRef.current = null; }
    };

    recorder.start(100); // collect data every 100ms
    recStartRef.current = Date.now();
    setIsRecording(true);
    setRecordElapsed(0);

    recTimerRef.current = setInterval(() => {
      const elapsed = (Date.now() - recStartRef.current) / 1000;
      setRecordElapsed(elapsed);
      if (elapsed >= recordSec) {
        stopRecording();
      }
    }, 100);
  }, [recordSec, stopRecording]);

  const bs = { padding: "5px 14px", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.1em", border: "1px solid #333", color: "#777", background: "none", cursor: "pointer", fontFamily: "inherit" };

  return (
    <div style={{ fontFamily: "'SF Mono','Fira Code','Consolas',monospace", background: "#0a0a0a", color: "#d4d4d4", height: "100vh", display: "flex", flexDirection: "column" }}
      onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFile(e.dataTransfer?.files?.[0]); }}
      onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
    >
      <style>{`
        @keyframes blink { 0%,100% { opacity: 1; } 50% { opacity: 0.2; } }
        @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.7; } }
      `}</style>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml,video/mp4,video/webm,video/ogg"
        style={{ position: "absolute", top: -9999, left: -9999, opacity: 0 }}
        onChange={(e) => { handleFile(e.target.files?.[0]); if (fileRef.current) fileRef.current.value = ""; }} />

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 16px", borderBottom: "1px solid #181818", background: "#0c0c0c", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ color: "#a3e635", fontSize: 14, fontWeight: 900, letterSpacing: "0.18em" }}>PROJECT</span>
          <span style={{ color: "#a3e635", fontSize: 14, fontWeight: 300, letterSpacing: "0.3em", opacity: 0.45 }}>MARATHON</span>
          <span style={{ fontSize: 9, color: "#333", letterSpacing: "0.08em" }}>GLITCH PROCESSOR v1.0</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {fileName && <span style={{ fontSize: 9, color: "#444", marginRight: 8 }}>{fileName} — {cSize.w}×{cSize.h}</span>}
          <button onClick={() => setShowPanel(!showPanel)} style={bs}>{showPanel ? "HIDE" : "PANEL"}</button>
          <button onClick={() => fileRef.current?.click()} style={{ ...bs, borderColor: "#a3e635", color: "#a3e635" }}>IMPORT</button>
          <button onClick={handleExportPng} style={{ ...bs, borderColor: "#a3e635", color: "#0a0a0a", background: "#a3e635", fontWeight: 700 }}>PNG</button>
          {!isRecording ? (
            <button onClick={startRecording} style={{ ...bs, borderColor: "#ef4444", color: "#ef4444" }}>
              ● REC {recordSec}s
            </button>
          ) : (
            <button onClick={stopRecording} style={{ ...bs, borderColor: "#ef4444", color: "#0a0a0a", background: "#ef4444", fontWeight: 700, animation: "pulse 1s infinite" }}>
              ■ {recordElapsed.toFixed(1)}s / {recordSec}s
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden", position: "relative" }}>
        {/* Export overlay */}
        {exportUrl && (
          <div style={{
            position: "absolute", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.92)",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12,
          }}>
            <div style={{ fontSize: 11, color: "#a3e635", textTransform: "uppercase", letterSpacing: "0.2em" }}>
              {exportType === "png" ? "Right-click → Save Image As" : "Right-click → Save Video As"}
            </div>
            {exportType === "png" ? (
              <img src={exportUrl} alt="export" style={{ maxWidth: "90%", maxHeight: "65vh", border: "1px solid #333", imageRendering: "pixelated" }} />
            ) : (
              <video src={exportUrl} controls loop autoPlay muted style={{ maxWidth: "90%", maxHeight: "65vh", border: "1px solid #333" }} />
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              {exportType === "video" && (
                <a href={exportUrl} download={`marathon_${Date.now()}.webm`} style={{
                  padding: "8px 24px", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.12em",
                  border: "1px solid #a3e635", color: "#0a0a0a", background: "#a3e635", cursor: "pointer",
                  fontFamily: "inherit", textDecoration: "none", fontWeight: 700,
                }}>Download Video</a>
              )}
              <button onClick={() => { setExportUrl(null); }} style={{
                padding: "8px 24px", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.12em",
                border: "1px solid #555", color: "#888", background: "none", cursor: "pointer", fontFamily: "inherit",
              }}>Close</button>
            </div>
          </div>
        )}
        {/* Recording indicator */}
        {isRecording && (
          <div style={{
            position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)", zIndex: 998,
            padding: "6px 16px", background: "rgba(239,68,68,0.9)", color: "#fff",
            fontSize: 11, fontFamily: "inherit", textTransform: "uppercase", letterSpacing: "0.15em",
            display: "flex", alignItems: "center", gap: 8, borderRadius: 2,
          }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#fff", animation: "blink 1s infinite" }} />
            Recording {recordElapsed.toFixed(1)}s / {recordSec}s
          </div>
        )}
        {isDragging && (
          <div style={{ position: "absolute", inset: 0, zIndex: 999, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
            <div style={{ color: "#a3e635", fontSize: 32, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase" }}>DROP FILE</div>
          </div>
        )}

        {/* Canvas */}
        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", overflow: "auto", padding: 12, background: "#050505" }}
          onClick={!hasSource ? () => fileRef.current?.click() : undefined}
        >
          <canvas ref={canvasRef} width={cSize.w} height={cSize.h}
            style={{ maxWidth: "100%", maxHeight: "calc(100vh - 52px)", imageRendering: "pixelated", border: "1px solid #151515", cursor: hasSource ? "default" : "pointer" }} />
          <canvas ref={srcCanvasRef} style={{ display: "none" }} />
        </div>

        {/* Panel */}
        {showPanel && (
          <div style={{ width: 276, borderLeft: "1px solid #181818", overflowY: "auto", flexShrink: 0, background: "#0c0c0c" }}>
            <div style={{ padding: 8, borderBottom: "1px solid #181818" }}>
              <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: "0.18em", color: "#444", marginBottom: 6, padding: "0 4px" }}>Presets</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
                {Object.entries(PRESETS).map(([k, p]) => (
                  <button key={k} onClick={() => loadPreset(k)} style={{
                    padding: "5px 7px", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.06em", textAlign: "left",
                    background: "none", cursor: "pointer", fontFamily: "inherit",
                    border: `1px solid ${activePreset === k ? "#a3e635" : "#1a1a1a"}`,
                    color: activePreset === k ? "#a3e635" : "#555",
                  }}>{p.name}</button>
                ))}
              </div>
            </div>

            <EffectSection title="Dither" enabled={params.dither.enabled} onToggle={v => updateParam("dither", "enabled", v)}>
              <div style={{ marginBottom: 6 }}>
                <div style={{ fontSize: 9, opacity: 0.4, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Ordered</div>
                <div style={{ display: "flex", gap: 3, marginBottom: 4 }}>
                  {[["bayer", "Bayer 8×8"], ["ordered4", "4×4"], ["ordered2", "2×2"]].map(([t, l]) => (
                    <button key={t} onClick={() => updateParam("dither", "type", t)} style={{
                      padding: "3px 8px", fontSize: 9, fontFamily: "inherit", cursor: "pointer", background: "none",
                      border: `1px solid ${params.dither.type === t ? "#a3e635" : "#282828"}`,
                      color: params.dither.type === t ? "#a3e635" : "#555",
                    }}>{l}</button>
                  ))}
                </div>
                <div style={{ fontSize: 9, opacity: 0.4, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Error Diffusion</div>
                <div style={{ display: "flex", gap: 3, marginBottom: 4 }}>
                  {[["floyd", "Floyd-Stein."], ["atkinson", "Atkinson"]].map(([t, l]) => (
                    <button key={t} onClick={() => updateParam("dither", "type", t)} style={{
                      padding: "3px 8px", fontSize: 9, fontFamily: "inherit", cursor: "pointer", background: "none",
                      border: `1px solid ${params.dither.type === t ? "#a3e635" : "#282828"}`,
                      color: params.dither.type === t ? "#a3e635" : "#555",
                    }}>{l}</button>
                  ))}
                </div>
                <div style={{ fontSize: 9, opacity: 0.4, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Pattern</div>
                <div style={{ display: "flex", gap: 3 }}>
                  {[["halftone", "Halftone"], ["stipple", "Stipple"]].map(([t, l]) => (
                    <button key={t} onClick={() => updateParam("dither", "type", t)} style={{
                      padding: "3px 8px", fontSize: 9, fontFamily: "inherit", cursor: "pointer", background: "none",
                      border: `1px solid ${params.dither.type === t ? "#a3e635" : "#282828"}`,
                      color: params.dither.type === t ? "#a3e635" : "#555",
                    }}>{l}</button>
                  ))}
                </div>
              </div>
              {(params.dither.type !== "floyd" && params.dither.type !== "atkinson") && (
                <Slider label="Scale" value={params.dither.scale} onChange={v => updateParam("dither", "scale", v)} min={1} max={8} step={1} />
              )}
              <Slider label="Strength" value={params.dither.strength} onChange={v => updateParam("dither", "strength", v)} min={0} max={1.5} />
              {params.dither.type === "halftone" && (
                <Slider label="Angle" value={params.dither.halftoneAngle || 0} onChange={v => updateParam("dither", "halftoneAngle", v)} min={0} max={90} step={1} unit="°" />
              )}
            </EffectSection>

            <EffectSection title="Color Map" enabled={params.colorMap.enabled} onToggle={v => updateParam("colorMap", "enabled", v)}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
                {Object.entries(PALETTES).map(([k, p]) => (
                  <button key={k} onClick={() => updateParam("colorMap", "palette", k)} style={{
                    display: "flex", alignItems: "center", gap: 4, padding: "3px 5px", fontSize: 8, fontFamily: "inherit", cursor: "pointer", background: "none",
                    border: `1px solid ${params.colorMap.palette === k ? "#a3e635" : "#1a1a1a"}`,
                    color: params.colorMap.palette === k ? "#a3e635" : "#555",
                  }}>
                    <span style={{ display: "flex", gap: 1.5 }}>
                      {p.colors.slice(0, 4).map((c, i) => <span key={i} style={{ width: 7, height: 7, display: "inline-block", background: `rgb(${c})` }} />)}
                    </span>
                    <span>{p.name}</span>
                  </button>
                ))}
                <button onClick={() => {
                  setParams(p => {
                    const cur = p.colorMap.customColors && p.colorMap.customColors.length >= 2
                      ? p.colorMap.customColors
                      : (PALETTES[p.colorMap.palette]?.colors || [[0,0,0],[255,255,255]]).map(c => [...c]);
                    return { ...p, colorMap: { ...p.colorMap, palette: "custom", customColors: cur } };
                  });
                  setActivePreset("custom");
                }} style={{
                  display: "flex", alignItems: "center", gap: 4, padding: "3px 5px", fontSize: 8, fontFamily: "inherit", cursor: "pointer", background: "none",
                  border: `1px solid ${params.colorMap.palette === "custom" ? "#a3e635" : "#1a1a1a"}`,
                  color: params.colorMap.palette === "custom" ? "#a3e635" : "#555",
                  gridColumn: "1 / -1",
                }}>
                  <span style={{ fontSize: 10 }}>+</span>
                  <span>Custom Palette</span>
                </button>
              </div>

              {params.colorMap.palette === "custom" && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 9, opacity: 0.4, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Custom Colors</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    {(params.colorMap.customColors || []).map((col, idx) => (
                      <div key={idx} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <input
                          type="color"
                          value={rgbToHex(col)}
                          onChange={(e) => {
                            const newColors = (params.colorMap.customColors || []).map(c => [...c]);
                            newColors[idx] = hexToRgb(e.target.value);
                            setParams(p => ({ ...p, colorMap: { ...p.colorMap, customColors: newColors } }));
                          }}
                          style={{ width: 28, height: 20, border: "1px solid #333", background: "#111", padding: 0, cursor: "pointer" }}
                        />
                        <span style={{ fontSize: 9, color: "#555", fontFamily: "inherit", flex: 1 }}>
                          {rgbToHex(col).toUpperCase()}
                        </span>
                        {(params.colorMap.customColors || []).length > 2 && (
                          <button onClick={() => {
                            const newColors = (params.colorMap.customColors || []).filter((_, i) => i !== idx);
                            setParams(p => ({ ...p, colorMap: { ...p.colorMap, customColors: newColors } }));
                          }} style={{ background: "none", border: "none", color: "#555", cursor: "pointer", fontFamily: "inherit", fontSize: 12, padding: "0 2px" }}>×</button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
                    <button onClick={() => {
                      const newColors = [...(params.colorMap.customColors || []), [128, 128, 128]];
                      setParams(p => ({ ...p, colorMap: { ...p.colorMap, customColors: newColors } }));
                    }} style={{
                      flex: 1, padding: "4px 0", fontSize: 9, fontFamily: "inherit", cursor: "pointer",
                      background: "none", border: "1px solid #282828", color: "#555", textTransform: "uppercase", letterSpacing: "0.08em",
                    }}>+ Add Color</button>
                    <button onClick={() => {
                      const src = PALETTES[Object.keys(PALETTES)[0]].colors;
                      setParams(p => ({ ...p, colorMap: { ...p.colorMap, customColors: src.map(c => [...c]) } }));
                    }} style={{
                      padding: "4px 8px", fontSize: 9, fontFamily: "inherit", cursor: "pointer",
                      background: "none", border: "1px solid #282828", color: "#555", textTransform: "uppercase", letterSpacing: "0.08em",
                    }}>Reset</button>
                  </div>
                </div>
              )}
            </EffectSection>

            <EffectSection title="Scanlines" enabled={params.scanlines.enabled} onToggle={v => updateParam("scanlines", "enabled", v)}>
              <Slider label="Gap" value={params.scanlines.gap} onChange={v => updateParam("scanlines", "gap", v)} min={1} max={8} step={1} />
              <Slider label="Opacity" value={params.scanlines.opacity} onChange={v => updateParam("scanlines", "opacity", v)} />
              <Slider label="Speed" value={params.scanlines.speed} onChange={v => updateParam("scanlines", "speed", v)} min={0} max={2} />
            </EffectSection>

            <EffectSection title="Glitch Shift" enabled={params.glitch.enabled} onToggle={v => updateParam("glitch", "enabled", v)}>
              <Slider label="Intensity" value={params.glitch.intensity} onChange={v => updateParam("glitch", "intensity", v)} />
              <Slider label="Block H" value={params.glitch.blockSize} onChange={v => updateParam("glitch", "blockSize", v)} min={1} max={40} step={1} />
              <Slider label="Speed" value={params.glitch.speed} onChange={v => updateParam("glitch", "speed", v)} min={0} max={3} />
            </EffectSection>

            <EffectSection title="Block Glitch" enabled={params.blockGlitch.enabled} onToggle={v => updateParam("blockGlitch", "enabled", v)}>
              <Slider label="Count" value={params.blockGlitch.count} onChange={v => updateParam("blockGlitch", "count", v)} min={0} max={50} step={1} />
              <Slider label="Max Size" value={params.blockGlitch.maxSize} onChange={v => updateParam("blockGlitch", "maxSize", v)} min={5} max={150} step={1} />
            </EffectSection>

            <EffectSection title="RGB Shift" enabled={params.rgbShift.enabled} onToggle={v => updateParam("rgbShift", "enabled", v)}>
              <Slider label="Amount" value={params.rgbShift.amount} onChange={v => updateParam("rgbShift", "amount", v)} min={0} max={20} step={1} />
              <Slider label="Angle" value={params.rgbShift.angle} onChange={v => updateParam("rgbShift", "angle", v)} min={0} max={360} step={1} unit="°" />
            </EffectSection>

            <EffectSection title="Noise" enabled={params.noise.enabled} onToggle={v => updateParam("noise", "enabled", v)}>
              <Slider label="Amount" value={params.noise.amount} onChange={v => updateParam("noise", "amount", v)} min={0} max={0.5} />
              <Slider label="Speed" value={params.noise.speed} onChange={v => updateParam("noise", "speed", v)} min={0} max={2} />
            </EffectSection>

            <EffectSection title="Pixelate" enabled={params.pixelate.enabled} onToggle={v => updateParam("pixelate", "enabled", v)}>
              <Slider label="Size" value={params.pixelate.size} onChange={v => updateParam("pixelate", "size", v)} min={1} max={16} step={1} />
            </EffectSection>

            <EffectSection title="Vignette" enabled={params.vignette.enabled} onToggle={v => updateParam("vignette", "enabled", v)}>
              <Slider label="Strength" value={params.vignette.strength} onChange={v => updateParam("vignette", "strength", v)} />
            </EffectSection>

            <EffectSection title="CRT Curve" enabled={params.crt.enabled} onToggle={v => updateParam("crt", "enabled", v)}>
              <Slider label="Curvature" value={params.crt.curvature} onChange={v => updateParam("crt", "curvature", v)} />
            </EffectSection>

            {/* Recording settings */}
            <div style={{ borderBottom: "1px solid #161616", padding: 8 }}>
              <div style={{ fontSize: 9, opacity: 0.4, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>Video Recording</div>
              <Slider label="Duration" value={recordSec} onChange={v => setRecordSec(v)} min={1} max={30} step={1} unit="s" />
              <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                {!isRecording ? (
                  <button onClick={startRecording} style={{
                    flex: 1, padding: "6px 0", fontSize: 10, fontFamily: "inherit", cursor: "pointer",
                    background: "none", border: "1px solid #ef4444", color: "#ef4444",
                    textTransform: "uppercase", letterSpacing: "0.1em",
                  }}>● Record {recordSec}s</button>
                ) : (
                  <button onClick={stopRecording} style={{
                    flex: 1, padding: "6px 0", fontSize: 10, fontFamily: "inherit", cursor: "pointer",
                    background: "#ef4444", border: "1px solid #ef4444", color: "#fff",
                    textTransform: "uppercase", letterSpacing: "0.1em",
                  }}>■ Stop ({recordElapsed.toFixed(1)}s)</button>
                )}
              </div>
              <div style={{ fontSize: 8, color: "#333", marginTop: 4 }}>Exports as WebM. Use PNG button for stills.</div>
            </div>

            <div style={{ padding: 8, borderTop: "1px solid #181818", fontSize: 8, color: "#282828", letterSpacing: "0.2em", textTransform: "uppercase" }}>
              UESC // Traxus Heavy Industries
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
