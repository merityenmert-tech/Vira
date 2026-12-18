/* ============================================================
   VIRA · tema dekorları 2 (çöl · liman · şehir) + işaretler + engeller/pedler
   ============================================================ */
(function () {
  "use strict";
  const S = window.Scenery;
  const rr = (rng, a, b) => a + (b - a) * rng();
  const lambertVC = (extra) => new THREE.MeshLambertMaterial(Object.assign({ color: 0xffffff, vertexColors: true }, extra || {}));

  /* ------------------------------------------------------------
     Çöl geometrileri
     ------------------------------------------------------------ */
  function cactusGeo() {
    const parts = [];
    const g = 0x2f7a3a, g2 = 0x3a8f46;
    const trunk = new THREE.CylinderGeometry(0.38, 0.45, 5.2, 8); trunk.translate(0, 2.6, 0);
    const cap = new THREE.SphereGeometry(0.38, 8, 5); cap.translate(0, 5.2, 0);
    parts.push({ geo: trunk, color: g }, { geo: cap, color: g });
    for (const [sg, h] of [[-1, 1.8], [1, 2.4]]) {
      const hor = new THREE.CylinderGeometry(0.26, 0.28, 1.1, 7); hor.rotateZ(Math.PI / 2); hor.translate(sg * 0.8, 2.0 + h * 0.2, 0);
      const up = new THREE.CylinderGeometry(0.24, 0.27, h, 7); up.translate(sg * 1.3, 2.0 + h * 0.2 + h / 2, 0);
      const c2 = new THREE.SphereGeometry(0.24, 7, 4); c2.translate(sg * 1.3, 2.0 + h * 0.2 + h, 0);
      parts.push({ geo: hor, color: g2 }, { geo: up, color: g2 }, { geo: c2, color: g2 });
    }
    return S.mergeColored(parts);
  }
  function mesaGeo() {
    const parts = [];
    const bands = [0x9a4a2a, 0xb85a32, 0xa04e2c, 0xc86a3a, 0x8a4228, 0xb85a32];
    let y = 0;
    for (let i = 0; i < bands.length; i++) {
      const h = 6 + (i % 3) * 2;
      const r0 = 1 - i * 0.045, r1 = 1 - (i + 1) * 0.045;
      const g = new THREE.CylinderGeometry(r1, r0, h, 10); g.translate(0, y + h / 2, 0); y += h;
      parts.push({ geo: g, color: bands[i] });
    }
    return S.mergeColored(parts);
  }
  function tentGeo() {
    const parts = [];
    const c = new THREE.ConeGeometry(3.6, 3.4, 8); c.translate(0, 3.4 / 2 + 1.6, 0);
    const cy = new THREE.CylinderGeometry(3.6, 3.6, 1.6, 8); cy.translate(0, 0.8, 0);
    parts.push({ geo: c, color: 0xe8d8b8 }, { geo: cy, color: 0xc84a3a });
    const pole = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 4); pole.translate(0, 6.0, 0); parts.push({ geo: pole, color: 0x3a2a1a });
    return S.mergeColored(parts);
  }
  function pyramidGeo() { const g = new THREE.ConeGeometry(1, 1, 4); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0); return g; }
  function columnGeo() {
    const parts = [];
    const c = new THREE.CylinderGeometry(0.8, 0.95, 6.5, 10); c.translate(0, 3.25, 0);
    const base = new THREE.BoxGeometry(2.4, 0.6, 2.4); base.translate(0, 0.3, 0);
    const cap = new THREE.BoxGeometry(2.2, 0.55, 2.2); cap.translate(0, 6.7, 0);
    parts.push({ geo: c, color: 0xd8c8a0 }, { geo: base, color: 0xc8b890 }, { geo: cap, color: 0xc8b890 });
    return S.mergeColored(parts);
  }

  S.dressDesert = function (ctx) {
    const { group, rng, samples, N, wallDist, ground } = ctx;
    const mob = ctx.lowQuality;
    S.addMountains(group, ctx.mask.cx, ctx.mask.cz, { radius: 820, minH: 30, maxH: 150, top: 0x5a2c30, bottom: 0x9a5a48, seed: 21, mesa: true });
    S.addMountains(group, ctx.mask.cx, ctx.mask.cz, { radius: 700, minH: 15, maxH: 60, top: 0x7a3a34, bottom: 0xa8664a, seed: 25 });

    // kaktüsler
    const cacti = [];
    S.scatterBand(ctx, rng, mob ? 110 : 220, wallDist + 4, wallDist + 70, (x, z) => {
      const s = rr(rng, 0.7, 1.5); cacti.push({ x, z, ry: rng() * 6.28, sx: s, sy: s * rr(rng, 0.8, 1.3), color: 0xffffff });
    });
    group.add(S.instanced(cactusGeo(), lambertVC(), cacti));

    // kayalar
    const rocks = [];
    S.scatterBand(ctx, rng, mob ? 90 : 180, wallDist + 3.5, wallDist + 90, (x, z) => {
      const s = rr(rng, 0.8, 4.2);
      rocks.push({ x, y: s * 0.22, z, ry: rng() * 6.28, sx: s, sy: s * 0.9, sz: s * rr(rng, 0.8, 1.3), color: [0x8a5a3a, 0x9a6a44, 0x7a4a30, 0xa87a50][Math.floor(rng() * 4)] });
    });
    group.add(S.instanced(S.geos.rock(6), new THREE.MeshLambertMaterial({ color: 0xffffff }), rocks));

    // kum tepeleri
    const dunes = [];
    S.scatterBand(ctx, rng, mob ? 30 : 60, 70, 280, (x, z) => {
      const s = rr(rng, 30, 70);
      dunes.push({ x, y: -s * 0.05, z, ry: rng() * 6.28, sx: s, sy: s * 0.13, sz: s * rr(rng, 0.5, 0.8), color: [0xc08a4c, 0xb87c44, 0xd09a5a, 0xa86e3c][Math.floor(rng() * 4)] });
    });
    group.add(S.instanced(new THREE.SphereGeometry(1, 14, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), dunes));

    // mesa'lar
    const mesas = [];
    S.scatterBand(ctx, rng, 14, 120, 280, (x, z) => {
      const s = rr(rng, 14, 34);
      mesas.push({ x, z, ry: rng() * 6.28, sx: s, sy: rr(rng, 0.9, 1.7), sz: s * rr(rng, 0.8, 1.4), color: 0xffffff });
    });
    group.add(S.instanced(mesaGeo(), lambertVC(), mesas));

    // piramitler (uzak)
    const pyr = [];
    S.scatterBand(ctx, rng, 3, 170, 280, (x, z) => { const s = rr(rng, 70, 130); pyr.push({ x, z, ry: rng() * 3, sx: s, sy: s * 0.85, sz: s, color: 0xc89a60 }); });
    group.add(S.instanced(pyramidGeo(), new THREE.MeshLambertMaterial({ color: 0xffffff }), pyr));

    // çadırlar + ateşler
    const tents = [], fires = [];
    for (let k = 0; k < 9; k++) {
      const sp = S.randomSpot(ctx, rng, 12, 52, 10);
      if (!sp) continue;
      const s = rr(rng, 0.8, 1.15);
      tents.push({ x: sp.x, z: sp.z, ry: rng() * 6.28, sx: s, sy: s, color: 0xffffff });
      fires.push(sp.x + 4.5, 1.2, sp.z);
    }
    group.add(S.instanced(tentGeo(), lambertVC({ emissive: 0x3a2008 }), tents));
    S.glowPoints(group, fires, 0xff8a3a, 12, false);

    // antik sütunlar
    const cols = [];
    for (let k = 0; k < 4; k++) {
      const sp = S.randomSpot(ctx, rng, 16, 70, 10);
      if (!sp) continue;
      for (let q = 0; q < 6; q++) {
        const broken = rng() < 0.4;
        cols.push({ x: sp.x + (q % 3) * 7 + rr(rng, -1, 1), z: sp.z + Math.floor(q / 3) * 7 + rr(rng, -1, 1), ry: rng() * 6, sx: 1, sy: broken ? rr(rng, 0.35, 0.7) : 1, color: 0xffffff });
      }
    }
    group.add(S.instanced(columnGeo(), lambertVC(), cols));

    // köy (kerpiç)
    S.addBlocks(ctx, {
      count: 10, palette: [["#b58a5a", 0.5, 91], ["#a77a4a", 0.45, 92], ["#c49a68", 0.5, 93]], w: [7, 12], d: [6, 10], h: [4, 8], off: [16, 60],
      cols: 3, rows: 2, repLen: 4, repH: 3.5, crown: 0.3, emissive: 0.8, gap: 8,
    });

    // toz bulutu
    const dust = [];
    for (let k = 0; k < (mob ? 140 : 300); k++) { const s = samples[Math.floor(rng() * N)]; dust.push(s.x + s.nx * rr(rng, -50, 50), rr(rng, 0.5, 12), s.z + s.nz * rr(rng, -50, 50)); }
    const dgeo = new THREE.BufferGeometry();
    dgeo.setAttribute("position", new THREE.Float32BufferAttribute(dust, 3));
    const dmat = new THREE.PointsMaterial({ map: S.glowTexture(), color: 0xe8b078, size: 2.6, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    dmat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = S.U.uTime;
      sh.vertexShader = sh.vertexShader.replace("void main() {", "uniform float uTime;\nvoid main() {")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.x += mod(uTime * 3.0 + position.z * 0.37, 60.0) - 30.0; transformed.y += sin(uTime + position.x) * 0.6;");
    };
    dmat.customProgramCacheKey = () => "viraDust";
    const dpts = new THREE.Points(dgeo, dmat); dpts.frustumCulled = false; group.add(dpts);
  };

  /* ------------------------------------------------------------
     LİMAN (ekstra): ambarlar, gemiler, fener, şamandıralar
     ------------------------------------------------------------ */
  S.dressHarbor = function (ctx) {
    const { group, rng, ground, wallDist } = ctx;
    const mob = ctx.lowQuality;
    S.addMountains(group, ctx.mask.cx, ctx.mask.cz, { radius: 980, minH: 8, maxH: 55, top: 0x1d1636, bottom: 0x3a2a4c, seed: 31 });
    S.addBlocks(ctx, {
      count: 8, palette: [["#2a2630", 0.3, 101], ["#33303a", 0.26, 102], ["#2c2a34", 0.3, 103]], w: [24, 40], d: [16, 24], h: [8, 13], off: [16, 54],
      roof: "pitch", roofCol: 0x24222c, cols: 6, rows: 3, repLen: 14, repH: 9, emissive: 0.7, gap: 12,
    });
    // gemiler
    const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2 });
    let n = 0;
    for (let k = 0; k < 400 && n < (mob ? 3 : 5); k++) {
      const x = ctx.mask.x0 + rng() * ctx.mask.span, z = ctx.mask.z0 + rng() * ctx.mask.span;
      const d = ctx.mask.distAt(x, z);
      if (d < ground.shore * 1.18 || d > ground.shore + 170) continue;
      const m = new THREE.Mesh(S.geos.ship(true), hullMat); m.position.set(x, -0.5, z); m.rotation.y = rng() * 6.28; group.add(m);
      S.glowPoints(group, [x, 31, z], 0xff5050, 10, true);
      n++;
    }
    // şamandıra
    const buoy = [];
    for (let k = 0; k < 400 && buoy.length < 30; k++) {
      const x = ctx.mask.x0 + rng() * ctx.mask.span, z = ctx.mask.z0 + rng() * ctx.mask.span;
      const d = ctx.mask.distAt(x, z);
      if (d > ground.shore * 1.05 && d < ground.shore + 110) buoy.push(x, 1.2, z);
    }
    S.glowPoints(group, buoy, 0x3dffa8, 6, true);
    let best = null;
    for (let k = 0; k < 200 && !best; k++) {
      const sp = S.randomSpot(ctx, rng, 30, ground.shore * 0.7, 6);
      if (sp && ctx.mask.distAt(sp.x, sp.z) > ground.shore * 0.5) best = sp;
    }
    if (best) S.addLighthouse(ctx, best);
    // varil yığınları
    const bar = [];
    S.scatterBand(ctx, rng, 40, wallDist + 5, wallDist + 40, (x, z) => bar.push({ x, y: 0.5, z, ry: rng() * 6, sx: 1, sy: 1, color: [0xc8201d, 0x1d5fa8, 0xd8a41d][Math.floor(rng() * 3)] }));
    group.add(S.instanced(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), new THREE.MeshLambertMaterial({ color: 0xffffff }), bar));
  };

  /* ------------------------------------------------------------
     ŞEHİR (ekstra): sokak ağaçları, parklar
     ------------------------------------------------------------ */
  S.dressCity = function (ctx) {
    const { group, rng, wallDist } = ctx;
    const mob = ctx.lowQuality;
    S.addMountains(group, ctx.mask.cx, ctx.mask.cz, { radius: 980, minH: 20, maxH: 90, top: 0x1c1030, bottom: 0x3a1c4a, seed: 41 });
    const trees = [];
    S.scatterBand(ctx, rng, mob ? 60 : 130, wallDist + 3.2, wallDist + 14, (x, z) => {
      const s = rr(rng, 0.45, 0.7);
      trees.push({ x, z, ry: rng() * 6, sx: s, sy: s, color: [0x3a7a52, 0x2f6a4a, 0x4a8a5a, 0xb0527a][Math.floor(rng() * 4)] });
    });
    group.add(S.instanced(S.geos.broad(), lambertVC({ emissive: 0x0a1a10 }), trees));
    // dalgalanan neon halkalar yerine ışıklı bantlar: parlayan nokta sıraları
    const lights = [];
    S.scatterBand(ctx, rng, 160, wallDist + 6, wallDist + 70, (x, z) => lights.push(x, rr(rng, 3, 9), z));
    S.glowPoints(group, lights, 0xff7acb, 7, true);
  };

  /* ------------------------------------------------------------
     Viraj uyarı levhaları (şevron)
     ------------------------------------------------------------ */
  S.addCornerSigns = function (ctx) {
    const { samples, N, wallDist, group } = ctx;
    const mk = (dir) => S.canvasTex(128, 128, (g) => {
      g.fillStyle = "#ffcc1a"; g.fillRect(0, 0, 128, 128);
      g.fillStyle = "#15161c"; g.fillRect(0, 0, 128, 8); g.fillRect(0, 120, 128, 8); g.fillRect(0, 0, 8, 128); g.fillRect(120, 0, 8, 128);
      g.strokeStyle = "#15161c"; g.lineWidth = 15; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath();
      if (dir < 0) { g.moveTo(84, 26); g.lineTo(42, 64); g.lineTo(84, 102); } else { g.moveTo(44, 26); g.lineTo(86, 64); g.lineTo(44, 102); }
      g.stroke();
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const texL = mk(-1), texR = mk(1);
    const A = { L: { pos: [], uv: [], idx: [] }, R: { pos: [], uv: [], idx: [] } };
    const post = [];
    let lastI = -100;
    for (let i = 0; i < N; i += 2) {
      const s = samples[i];
      if (s.curve < 0.0125) continue;
      if (i - lastI < 3) continue;
      lastI = i;
      const sN = samples[(i + 8) % N];
      const dotN = sN.tx * s.nx + sN.tz * s.nz;       // >0: sola dönüş (iç taraf = +n)
      const left = dotN > 0;
      const outside = left ? -1 : 1;
      const off = (wallDist + 1.6) * outside;
      const cx = s.x + s.nx * off, cz = s.z + s.nz * off;
      // levha: gelen araca bakar (normal = -tanjant); sol uç = +n, sağ uç = -n
      const hw2 = 0.95;
      const lx = cx + s.nx * hw2, lz = cz + s.nz * hw2, rx = cx - s.nx * hw2, rz = cz - s.nz * hw2;
      const T = left ? A.L : A.R;
      const b = T.pos.length / 3;
      T.pos.push(lx, 0.6, lz, rx, 0.6, rz, rx, 2.2, rz, lx, 2.2, lz);
      T.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      T.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      const pg = new THREE.CylinderGeometry(0.06, 0.06, 1.8, 5); pg.translate(cx, 0.9, cz); post.push(pg);
    }
    for (const key of ["L", "R"]) {
      const T = A[key];
      if (!T.pos.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(T.pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(T.uv, 2));
      geo.setIndex(T.idx);
      group.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: key === "L" ? texL : texR, side: THREE.DoubleSide, toneMapped: false, color: 0xdddddd })));
    }
    if (post.length) group.add(new THREE.Mesh(U.mergeGeometries(post), new THREE.MeshStandardMaterial({ color: 0x8a8e9a, roughness: 0.6, metalness: 0.6 })));
  };

  /* ------------------------------------------------------------
     Temalı kapı / tak
     ------------------------------------------------------------ */
  S.addGate = function (ctx, t, text, color, matColor) {
    const { samples, N, wallDist, group } = ctx;
    const s = samples[Math.floor(t * N) % N];
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: matColor, roughness: 0.8, metalness: 0.2 });
    const span = wallDist + 0.9;
    for (const sg of [-1, 1]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.4, 1.1), mat); pil.position.set(sg * span, 4.2, 0); g.add(pil);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.6, 1.3, 1.2), mat); beam.position.set(0, 8.7, 0); g.add(beam);
    const tex = S.canvasTex(1024, 128, (c) => {
      c.clearRect(0, 0, 1024, 128);
      c.font = '900 italic 84px "Segoe UI", Arial, sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      c.shadowColor = color; c.shadowBlur = 24; c.fillStyle = color; c.fillText(text, 512, 66);
      c.shadowBlur = 6; c.fillStyle = "#fff"; c.font = '900 italic 80px "Segoe UI", Arial, sans-serif'; c.fillText(text, 512, 66);
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(span * 2 - 1, 1.7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ban.position.set(0, 8.7, 0.65); g.add(ban);
    const ban2 = ban.clone(); ban2.position.z = -0.65; g.add(ban2);
    g.position.set(s.x, 0, s.z); g.rotation.y = Math.atan2(s.tx, s.tz);
    group.add(g);
  };

  /* ------------------------------------------------------------
     ZORLUK: hız pedleri, kaygan zeminler, kum, engeller
     cfg: {level 0..3, theme}
     ------------------------------------------------------------ */
  function ribbonQuad(samples, N, i0, i1, c0, c1, y, vPerM, pos, uv, idx) {
    const base = pos.length / 3;
    let dist = 0;
    for (let i = i0; i <= i1; i++) {
      const s = samples[i % N];
      pos.push(s.x + s.nx * c0, y, s.z + s.nz * c0, s.x + s.nx * c1, y, s.z + s.nz * c1);
      uv.push(0, dist * vPerM, 1, dist * vPerM);
      dist += 2.2;
    }
    const n = i1 - i0;
    for (let k = 0; k < n; k++) { const a = base + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }

  S.addHazards = function (ctx, cfg) {
    const { samples, N, length, hw, group } = ctx;
    const rng = U.rng((ctx.def.seed || 1) * 7 + 13);
    const level = cfg.level | 0;
    const theme = ctx.theme;
    const out = { zones: [], obstacles: [], padTex: null };
    const taken = [];
    const free = (t, gapM) => !taken.some((q) => Math.min(Math.abs(t - q), 1 - Math.abs(t - q)) * length < gapM);
    const pickT = (gapM, maxCurve) => {
      for (let k = 0; k < 60; k++) {
        const t = 0.07 + rng() * 0.85;
        if (!free(t, gapM)) continue;
        const i = Math.floor(t * N);
        let mc = 0; for (let q = -5; q <= 5; q += 2) mc = Math.max(mc, samples[(i + q + N) % N].curve);
        if (maxCurve !== undefined && mc > maxCurve) continue;
        taken.push(t);
        return t;
      }
      return null;
    };
    const scale = length / 1200;

    /* ---- hız pedleri (her zaman) ---- */
    const padPos = [], padUv = [], padIdx = [];
    const nPad = Math.max(2, Math.round((3 + level) * scale));
    for (let k = 0; k < nPad; k++) {
      const t = pickT(70, 0.006);
      if (t === null) continue;
      const i0 = Math.floor(t * N), i1 = i0 + 5;
      const c = rr(rng, -hw * 0.45, hw * 0.45);
      ribbonQuad(samples, N, i0, i1, c - 1.9, c + 1.9, 0.055, 1 / 2.6, padPos, padUv, padIdx);
      out.zones.push({ type: "boost", i0, i1, c, hw: 2.1 });
    }
    if (padPos.length) {
      const tex = S.canvasTex(64, 128, (g, w, h) => {
        g.fillStyle = "rgba(10,40,60,.55)"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "#3dffe0"; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round";
        g.shadowColor = "#29e7ff"; g.shadowBlur = 10;
        g.beginPath(); g.moveTo(10, 104); g.lineTo(32, 66); g.lineTo(54, 104); g.stroke();
        g.beginPath(); g.moveTo(10, 60); g.lineTo(32, 22); g.lineTo(54, 60); g.stroke();
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(padPos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(padUv, 2));
      geo.setIndex(padIdx);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.renderOrder = 2;
      group.add(m);
      out.padTex = tex;
    }

    /* ---- kaygan / kum alanları ---- */
    const kind = theme === "desert" ? "sand" : (theme === "forest" || theme === "ocean") ? "puddle" : "oil";
    const nSlick = Math.round((level === 0 ? 0 : 1 + level * 1.4) * scale);
    const slPos = [], slUv = [], slIdx = [];
    for (let k = 0; k < nSlick; k++) {
      const t = pickT(60);
      if (t === null) continue;
      const i0 = Math.floor(t * N), i1 = i0 + 6;
      const c = rr(rng, -hw * 0.5, hw * 0.5), half = rr(rng, 2.6, 3.6);
      ribbonQuad(samples, N, i0, i1, c - half, c + half, 0.05, 1 / 13, slPos, slUv, slIdx);
      out.zones.push({ type: kind === "sand" ? "sand" : "slick", i0, i1, c, hw: half });
    }
    if (slPos.length) {
      const tex = S.canvasTex(128, 128, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        const grd = g.createRadialGradient(64, 64, 6, 64, 64, 64);
        if (kind === "oil") { grd.addColorStop(0, "rgba(10,6,24,.92)"); grd.addColorStop(0.6, "rgba(40,16,70,.7)"); grd.addColorStop(0.85, "rgba(30,120,110,.35)"); grd.addColorStop(1, "rgba(0,0,0,0)"); }
        else if (kind === "puddle") { grd.addColorStop(0, "rgba(90,150,210,.65)"); grd.addColorStop(0.7, "rgba(60,110,170,.5)"); grd.addColorStop(1, "rgba(60,110,170,0)"); }
        else { grd.addColorStop(0, "rgba(232,180,100,.92)"); grd.addColorStop(0.7, "rgba(210,150,80,.75)"); grd.addColorStop(1, "rgba(200,140,70,0)"); }
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
        if (kind === "sand") { g.strokeStyle = "rgba(150,100,50,.5)"; g.lineWidth = 2; for (let y = 14; y < 120; y += 12) { g.beginPath(); g.moveTo(14, y); g.quadraticCurveTo(64, y - 10, 114, y); g.stroke(); } }
      }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(slPos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(slUv, 2));
      geo.setIndex(slIdx);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, color: kind === "puddle" ? 0x8fb4e0 : 0xffffff });
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 2; group.add(m);
    }

    /* ---- engeller ---- */
    const kindsByTheme = {
      harbor: ["cone", "barrel", "barrier"], city: ["cone", "barrier", "barrel"], forest: ["log", "rock", "cone"],
      ocean: ["cone", "barrel", "barrier"], desert: ["rock", "tire", "cone"],
    };
    const kinds = kindsByTheme[theme] || ["cone", "barrel"];
    const items = { cone: [], barrel: [], barrier: [], log: [], rock: [], tire: [] };
    const specs = {
      cone: { r: 0.55, soft: true }, barrel: { r: 0.7, soft: false }, barrier: { r: 1.25, soft: false },
      log: { r: 1.45, soft: false }, rock: { r: 1.15, soft: false }, tire: { r: 0.85, soft: false },
    };
    const nGroups = Math.round([0, 5, 9, 14][Math.min(3, level)] * scale);
    const addOb = (t, lat, kindName, ry) => {
      const i = Math.floor(t * N) % N, s = samples[i];
      const x = s.x + s.nx * lat, z = s.z + s.nz * lat;
      const sp = specs[kindName];
      const ob = { x, z, r: sp.r, soft: sp.soft, kind: kindName, i, lat, hit: false, idx: items[kindName].length, ry: ry === undefined ? Math.atan2(s.tx, s.tz) + (kindName === "barrier" ? 0 : rng() * 6) : ry };
      items[kindName].push({ x, y: 0, z, ry: ob.ry, sx: 1, sy: 1 });
      out.obstacles.push(ob);
    };
    for (let k = 0; k < nGroups; k++) {
      const t = pickT(36, 0.012);
      if (t === null) continue;
      const kindName = kinds[Math.floor(rng() * kinds.length)];
      const lat0 = rr(rng, -(hw - 2.2), hw - 2.2);
      const mode = rng();
      if (kindName === "cone" && mode < 0.6) {
        for (let q = 0; q < 5; q++) addOb(t + (q * 4.4) / length, lat0 + (q - 2) * 0.9, "cone");   // koni sırası
      } else if ((kindName === "barrier" || kindName === "rock" || kindName === "log") && level >= 2 && mode < 0.45) {
        const sg = rng() < 0.5 ? 1 : -1;                                                           // şikan
        addOb(t, -sg * (hw * 0.45), kindName);
        addOb(t + 22 / length, sg * (hw * 0.45), kindName);
      } else {
        addOb(t, lat0, kindName);
      }
    }
    // engel görselleri
    const mk = (name, geo, mat) => {
      if (!items[name].length) return;
      const mesh = S.instanced(geo, mat, items[name]);
      mesh.frustumCulled = false;
      group.add(mesh);
      out[name + "Mesh"] = mesh;
    };
    const coneG = S.mergeColored([
      { geo: new THREE.ConeGeometry(0.27, 0.78, 8).translate(0, 0.42, 0), color: 0xff6a1a },
      { geo: new THREE.CylinderGeometry(0.2, 0.22, 0.12, 8).translate(0, 0.62, 0), color: 0xffffff },
      { geo: new THREE.BoxGeometry(0.62, 0.05, 0.62).translate(0, 0.03, 0), color: 0x20222a },
    ]);
    mk("cone", coneG, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x552200 }));
    const barrelG = S.mergeColored([
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 1.0, 12).translate(0, 0.5, 0), color: 0xd8321d },
      { geo: new THREE.CylinderGeometry(0.475, 0.475, 0.16, 12).translate(0, 0.3, 0), color: 0xf2f2f2 },
      { geo: new THREE.CylinderGeometry(0.475, 0.475, 0.16, 12).translate(0, 0.72, 0), color: 0xf2f2f2 },
    ]);
    mk("barrel", barrelG, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x330a05 }));
    const barParts = [];
    for (let q = 0; q < 6; q++) barParts.push({ geo: new THREE.BoxGeometry(0.42, 0.85, 0.7).translate(-1.05 + q * 0.42, 0.42, 0), color: q % 2 ? 0xe8e8ee : 0xd8321d });
    mk("barrier", S.mergeColored(barParts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x220a0a }));
    mk("log", S.mergeColored([{ geo: new THREE.CylinderGeometry(0.55, 0.6, 3.2, 9).rotateZ(Math.PI / 2).translate(0, 0.6, 0), color: 0x6a4a2c }, { geo: new THREE.CylinderGeometry(0.2, 0.2, 3.3, 6).rotateZ(Math.PI / 2).translate(0, 0.62, 0), color: 0x8a6a44 }]), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mk("rock", S.geos.rock(17).scale(1.2, 1.2, 1.2).translate(0, 0.7, 0), new THREE.MeshLambertMaterial({ color: theme === "desert" ? 0x8a5a3a : 0x5a6470 }));
    const tireParts = [];
    for (let q = 0; q < 3; q++) tireParts.push({ geo: new THREE.TorusGeometry(0.5, 0.2, 6, 12).rotateX(Math.PI / 2).translate(0, 0.2 + q * 0.4, 0), color: q % 2 ? 0x15161c : 0x22242c });
    mk("tire", S.mergeColored(tireParts), new THREE.MeshLambertMaterial({ vertexColors: true }));
    return out;
  };

  /* ------------------------------------------------------------
     Dağıtıcı
     ------------------------------------------------------------ */
  S.dress = function (ctx) {
    ctx.updaters = ctx.updaters || [];
    S.addSpectators(ctx);
    S.addCornerSigns(ctx);
    switch (ctx.theme) {
      case "forest": S.dressForest(ctx); S.addGate(ctx, 0.36, "O R M A N   R A L L İ S İ", "#3dffa8", 0x4a3322); S.addGate(ctx, 0.82, "K A M P   B Ö L G E S İ", "#ffd34d", 0x4a3322); break;
      case "ocean": S.dressOcean(ctx); S.addGate(ctx, 0.36, "O K Y A N U S   S A H İ L İ", "#29e7ff", 0xe8e8f0); S.addGate(ctx, 0.82, "G Ü N   B A T I M I", "#ff9a5a", 0xe8e8f0); break;
      case "desert": S.dressDesert(ctx); S.addGate(ctx, 0.36, "Ç Ö L   F I R T I N A S I", "#ffc04d", 0x8a4a30); S.addGate(ctx, 0.82, "V A H A   G E Ç İ T İ", "#ff7a3a", 0x8a4a30); break;
      case "harbor": S.dressHarbor(ctx); S.addGate(ctx, 0.36, "L İ M A N   K A P I S I", "#ff9a3a", 0x2a2c3a); break;
      default: S.dressCity(ctx); S.addGate(ctx, 0.36, "Ş E H İ R   M E Y D A N I", "#b44dff", 0x2a2c3a); break;
    }
    return S.addHazards(ctx, { level: ctx.hazardLevel || 0 });
  };
})();
