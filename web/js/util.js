/* ============================================================
   VIRA · util helpers
   ============================================================ */
(function () {
  "use strict";

  const U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.damp = (a, b, lambda, dt) => U.lerp(a, b, 1 - Math.exp(-lambda * dt));
  U.smoothstep = (a, b, x) => {
    const t = U.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  U.wrapAngle = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };
  U.dampAngle = (a, b, lambda, dt) => a + U.wrapAngle(b - a) * (1 - Math.exp(-lambda * dt));

  // deterministic rng
  U.rng = (seed) => {
    let s = seed >>> 0;
    return () => {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.range = (rng, a, b) => a + (b - a) * rng();
  U.pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];

  U.formatTime = (sec) => {
    if (!isFinite(sec) || sec < 0) return "--:--.--";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const cs = Math.floor((sec * 100) % 100);
    return `${m}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  };

  U.canvas = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  };

  U.texFromCanvas = (canvas, opts = {}) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = opts.wrapS || THREE.RepeatWrapping;
    t.wrapT = opts.wrapT || THREE.RepeatWrapping;
    t.anisotropy = opts.aniso || 4;
    if (opts.srgb !== false) {
      if ("colorSpace" in t && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      else t.encoding = THREE.sRGBEncoding;
    }
    if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    t.needsUpdate = true;
    return t;
  };

  // simple value noise for canvas textures
  U.noise2 = (x, y, seed = 0) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };

  // localStorage helpers
  U.loadJSON = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? Object.assign({}, fallback, JSON.parse(raw)) : fallback;
    } catch (e) {
      return fallback;
    }
  };
  U.saveJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  };

  U.isTouch = () => "ontouchstart" in window || navigator.maxTouchPoints > 0;

  // merge a list of BufferGeometries that share a material into one
  U.mergeGeometries = (geos) => {
    const flat = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    let vcount = 0;
    for (const g of flat) vcount += g.attributes.position.count;
    const pos = new Float32Array(vcount * 3);
    const nor = new Float32Array(vcount * 3);
    const uv = new Float32Array(vcount * 2);
    let o = 0;
    for (const g of flat) {
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      const t = g.attributes.uv ? g.attributes.uv.array : new Float32Array((p.length / 3) * 2);
      pos.set(p, o * 3);
      nor.set(n, o * 3);
      uv.set(t, o * 2);
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return out;
  };

  // transform a geometry by a matrix, in place
  U.applyMatrix = (geo, m) => {
    geo.applyMatrix4(m);
    return geo;
  };

  window.U = U;
})();
