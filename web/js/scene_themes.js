/* ============================================================
   VIRA · tema dekorları  (orman · okyanus)  + ortak yapılar
   ============================================================ */
(function () {
  "use strict";
  const S = window.Scenery;
  const rr = (rng, a, b) => a + (b - a) * rng();
  const M4 = new THREE.Matrix4();

  /* ------------------------------------------------------------
     Ortak doku / geometri yardımcıları
     ------------------------------------------------------------ */
  S.facadeTex = function (base, lit, seed, cols, rows, W, H) {
    const rng = U.rng(seed);
    W = W || 256; H = H || 512;
    return S.canvasTex(W, H, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${rng() * 0.12})`; g.fillRect(rng() * W, rng() * H, 2, 2); }
      const cw = W / cols, ch = H / rows;
      for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
        const px = x * cw + cw * 0.2, py = y * ch + ch * 0.2, ww = cw * 0.6, wh = ch * 0.55;
        const r = rng();
        if (r < lit) {
          const warm = rng() < 0.75, a = 0.6 + rng() * 0.4;
          g.fillStyle = warm ? `rgba(255,214,150,${a})` : `rgba(170,220,255,${a})`;
        } else g.fillStyle = "rgba(8,10,18,.85)";
        g.fillRect(px, py, ww, wh);
        if (r < lit) { g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(px, py, ww, wh * 0.18); }
      }
      for (let y = 0; y < rows; y++) { g.fillStyle = "rgba(0,0,0,.2)"; g.fillRect(0, (y * ch) | 0, W, 1.5); }
    }, { aniso: 4 });
  };

  // kutu ekle (yalnız yan yüzler) — pos/nor/uv dizilerine
  function pushBox(A, w, h, d, x, y, z, rotY, uRep, vRep) {
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const corner = (lx, lz) => [x + lx * cos - lz * sin, z + lx * sin + lz * cos];
    const hw = w / 2, hd = d / 2;
    const faces = [
      { a: [-hw, hd], b: [hw, hd], n: [0, 1], len: w }, { a: [hw, hd], b: [hw, -hd], n: [1, 0], len: d },
      { a: [hw, -hd], b: [-hw, -hd], n: [0, -1], len: w }, { a: [-hw, -hd], b: [-hw, hd], n: [-1, 0], len: d },
    ];
    for (const f of faces) {
      const [ax, az] = corner(f.a[0], f.a[1]), [bx, bz] = corner(f.b[0], f.b[1]);
      const nx = f.n[0] * cos - f.n[1] * sin, nz = f.n[0] * sin + f.n[1] * cos;
      const ur = uRep(f.len), vr = vRep(h);
      const v = [[ax, y, az, 0, 0], [ax, y + h, az, 0, vr], [bx, y, bz, ur, 0], [bx, y, bz, ur, 0], [ax, y + h, az, 0, vr], [bx, y + h, bz, ur, vr]];
      for (const q of v) { A.pos.push(q[0], q[1], q[2]); A.nor.push(nx, 0, nz); A.uv.push(q[3], q[4]); }
    }
  }
  // iki yüzlü çatı (kalkan) ekle
  function pushGable(A, w, d, y, roofH, x, z, rotY, over) {
    const cos = Math.cos(rotY), sin = Math.sin(rotY);
    const P = (lx, ly, lz) => [x + lx * cos - lz * sin, y + ly, z + lx * sin + lz * cos];
    const hw = w / 2 + over, hd = d / 2 + over;
    const tri = (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (const p of [a, b, c]) { A.pos.push(p[0], p[1], p[2]); A.nor.push(nx, ny, nz); A.uv.push(0, 0); }
    };
    // sırt x ekseni boyunca
    const e1 = P(-hw, 0, hd), e2 = P(hw, 0, hd), e3 = P(hw, 0, -hd), e4 = P(-hw, 0, -hd);
    const r1 = P(-hw, roofH, 0), r2 = P(hw, roofH, 0);
    tri(e1, e2, r2); tri(e1, r2, r1);       // +z yamacı
    tri(e3, e4, r1); tri(e3, r1, r2);       // -z yamacı
    tri(e4, e1, r1); tri(e2, e3, r2);       // kalkanlar
  }
  S.pushBox = pushBox; S.pushGable = pushGable;

  function arrToMesh(A, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(A.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(A.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(A.uv, 2));
    return new THREE.Mesh(g, mat);
  }
  const newA = () => ({ pos: [], nor: [], uv: [] });

  /* ------------------------------------------------------------
     Genel bina/ev yerleştirici
     cfg: {count, palette:[[base,lit,seed]], w:[a,b], d:[a,b], h:[a,b], off:[a,b],
           roof: 'flat'|'pitch', roofCol, cols, rows, repLen, repH, crown, antenna}
     ------------------------------------------------------------ */
  S.addBlocks = function (ctx, cfg) {
    const { group, rng } = ctx;
    const mats = cfg.palette.map(([base, lit, seed]) => {
      const tex = S.facadeTex(base, lit, seed, cfg.cols || 6, cfg.rows || 14);
      return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: cfg.emissive || 0.55, roughness: 0.92, metalness: 0.04 });
    });
    const wallA = mats.map(newA), roofA = newA(), antGeos = [], beacons = [];
    const placed = [];
    for (let k = 0; k < cfg.count * 4 && placed.length < cfg.count; k++) {
      const sp = S.randomSpot(ctx, rng, cfg.off[0], cfg.off[1], 4);
      if (!sp) continue;
      const w = rr(rng, cfg.w[0], cfg.w[1]), d = rr(rng, cfg.d[0], cfg.d[1]), h = rr(rng, cfg.h[0], cfg.h[1]);
      const r = Math.hypot(w, d) / 2;
      if (!S.canPlace(ctx, sp.x, sp.z, ctx.wallDist + 4 + r * 0.8)) continue;
      if (placed.some((p) => Math.hypot(p.x - sp.x, p.z - sp.z) < r + p.r + (cfg.gap || 8))) continue;
      placed.push({ x: sp.x, z: sp.z, r, s: sp.s, side: sp.side });
      const rotY = Math.atan2(sp.s.nz * sp.side, sp.s.nx * sp.side) + (rng() - 0.5) * 0.3;
      const mi = Math.floor(rng() * mats.length);
      const ur = (len) => Math.max(1, Math.round(len / (cfg.repLen || 16)));
      const vr = (hh) => Math.max(1, Math.round(hh / (cfg.repH || 30)));
      pushBox(wallA[mi], w, h, d, sp.x, 0, sp.z, rotY, ur, vr);
      let topY = h;
      if (cfg.roof === "pitch") pushGable(roofA, w, d, h, rr(rng, 1.6, 3.2), sp.x, sp.z, rotY, 0.35);
      if (cfg.crown && rng() < cfg.crown) {
        const th = rr(rng, 6, 18);
        pushBox(wallA[mi], w * 0.62, th, d * 0.62, sp.x, h, sp.z, rotY, ur, vr);
        topY = h + th;
      }
      if (cfg.antenna && rng() < cfg.antenna) {
        const ah = rr(rng, 8, 20);
        const g = new THREE.CylinderGeometry(0.16, 0.3, ah, 5); g.translate(sp.x, topY + ah / 2, sp.z);
        antGeos.push(g); beacons.push(sp.x, topY + ah, sp.z);
      }
    }
    wallA.forEach((A, i) => { if (A.pos.length) group.add(arrToMesh(A, mats[i])); });
    if (roofA.pos.length) group.add(arrToMesh(roofA, new THREE.MeshStandardMaterial({ color: cfg.roofCol || 0x3a2a24, roughness: 0.9 })));
    if (antGeos.length) group.add(new THREE.Mesh(U.mergeGeometries(antGeos), new THREE.MeshStandardMaterial({ color: 0x20232e, roughness: 0.6, metalness: 0.6 })));
    if (beacons.length) S.glowPoints(group, beacons, 0xff3030, 9, true);
    return placed;
  };

  /* ------------------------------------------------------------
     Ağaç geometrileri
     ------------------------------------------------------------ */
  function pineGeo() {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.2, 0.3, 3.2, 5); trunk.translate(0, 1.6, 0);
    parts.push({ geo: trunk, color: 0x4a3322 });
    [[2.5, 3.4, 2.7], [1.95, 3.2, 4.7], [1.35, 3.0, 6.7]].forEach(([r, h, y]) => {
      const c = new THREE.ConeGeometry(r, h, 7); c.translate(0, y + h / 2 - 0.4, 0);
      parts.push({ geo: c, color: 0xffffff });
    });
    return S.mergeColored(parts);
  }
  function broadleafGeo() {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.26, 0.4, 3.6, 5); trunk.translate(0, 1.8, 0);
    parts.push({ geo: trunk, color: 0x6a5238 });
    const c1 = new THREE.IcosahedronGeometry(2.7, 1); c1.scale(1, 0.85, 1); c1.translate(0, 5.6, 0);
    const c2 = new THREE.IcosahedronGeometry(1.8, 1); c2.translate(1.6, 4.5, 0.8);
    const c3 = new THREE.IcosahedronGeometry(1.7, 1); c3.translate(-1.5, 4.7, -0.7);
    parts.push({ geo: c1, color: 0xffffff }, { geo: c2, color: 0xffffff }, { geo: c3, color: 0xffffff });
    return S.mergeColored(parts);
  }
  function palmGeo() {
    const parts = [];
    const segs = 6, hgt = 9;
    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const g = new THREE.CylinderGeometry(0.2 - t * 0.06, 0.26 - t * 0.06, hgt / segs + 0.12, 6);
      g.translate(0, (hgt / segs) * (i + 0.5), 0);
      g.applyMatrix4(M4.makeTranslation(Math.sin(t * 1.6) * 1.1 * t, 0, 0));
      parts.push({ geo: g, color: i % 2 ? 0x8a6a44 : 0x7a5a3a });
    }
    const topX = Math.sin(1.6 * (segs - 1) / segs) * 1.1 * ((segs - 1) / segs) + 0.15;
    for (let f = 0; f < 9; f++) {
      const g = new THREE.BoxGeometry(0.75, 0.05, 4.4, 1, 1, 3);
      g.translate(0, 0, 2.2);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) { const z = pos.getZ(i); pos.setY(i, pos.getY(i) - (z * z) * 0.065); }
      g.computeVertexNormals();
      const m = new THREE.Matrix4().makeRotationY((f / 9) * Math.PI * 2 + (f % 2) * 0.2);
      g.applyMatrix4(m);
      g.translate(topX, hgt - 0.1, 0);
      parts.push({ geo: g, color: f % 3 ? 0x2f8a3a : 0x3aa04a });
    }
    const nut = new THREE.IcosahedronGeometry(0.28, 0); nut.translate(topX, hgt - 0.5, 0.2);
    parts.push({ geo: nut, color: 0x5a3a1a });
    return S.mergeColored(parts);
  }
  function rockGeo(seed) {
    const g = new THREE.DodecahedronGeometry(1, 0);
    const pos = g.attributes.position, rng = U.rng(seed);
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) * (0.8 + rng() * 0.4), pos.getY(i) * (0.55 + rng() * 0.3), pos.getZ(i) * (0.8 + rng() * 0.4));
    }
    g.computeVertexNormals();
    return g;
  }
  S.geos = { pine: pineGeo, broad: broadleafGeo, palm: palmGeo, rock: rockGeo };

  // bir bant boyunca rastgele yerleştirme (maske tabanlı)
  S.scatterBand = function (ctx, rng, n, dMin, dMax, fn) {
    const m = ctx.mask;
    let placed = 0;
    for (let tries = 0; tries < n * 14 && placed < n; tries++) {
      const x = m.x0 + rng() * m.span, z = m.z0 + rng() * m.span;
      const d = m.distAt(x, z);
      if (d < dMin || d > dMax) continue;
      if (ctx.ground.water && d > ctx.ground.shore * 0.78) continue;
      fn(x, z, d); placed++;
    }
  };

  const lambertVC = (extra) => new THREE.MeshLambertMaterial(Object.assign({ color: 0xffffff, vertexColors: true }, extra || {}));

  /* ------------------------------------------------------------
     ORMAN
     ------------------------------------------------------------ */
  S.dressForest = function (ctx) {
    const { group, rng, samples, N, wallDist } = ctx;
    const mob = ctx.lowQuality;
    // dağlar (sisli silüet)
    S.addMountains(group, ctx.mask.cx, ctx.mask.cz, { radius: 760, minH: 90, maxH: 230, top: 0x0a1626, bottom: 0x132b3f, seed: 3 });
    S.addMountains(group, ctx.mask.cx, ctx.mask.cz, { radius: 640, minH: 40, maxH: 120, top: 0x071120, bottom: 0x0f2436, seed: 9 });

    // çam ağaçları
    const pines = [], broads = [];
    const pcol = [0x0f3a1f, 0x17502b, 0x1d5a2e, 0x0c3a34, 0x2a6a36, 0x123f26];
    const bcol = [0x2f6a2a, 0x4a8a2c, 0x8aa232, 0xc06a22, 0x3a7a3a];
    const nNear = mob ? 360 : 640, nFar = mob ? 220 : 480;
    const place = (x, z) => {
      const sc = rr(rng, 0.8, 1.75);
      if (rng() < 0.78) pines.push({ x, z, ry: rng() * 6.28, sx: sc, sy: sc * rr(rng, 0.9, 1.35), color: pcol[Math.floor(rng() * pcol.length)] });
      else broads.push({ x, z, ry: rng() * 6.28, sx: sc * 0.95, sy: sc * rr(rng, 0.9, 1.2), color: bcol[Math.floor(rng() * bcol.length)] });
    };
    S.scatterBand(ctx, rng, nNear, wallDist + 5.5, wallDist + 55, (x, z) => place(x, z));
    S.scatterBand(ctx, rng, nFar, wallDist + 50, 230, (x, z) => place(x, z));
    const treeMat = lambertVC();
    // yaprak rengini instanceColor ile, gövde sabit: vertexColors * instanceColor ⇒ gövdeyi de boyar, bu yüzden parlaklık hafif tutulur
    const pm = S.instanced(pineGeo(), treeMat, pines);
    const bm = S.instanced(broadleafGeo(), treeMat, broads);
    group.add(pm, bm);

    // kayalar
    const rocks = [];
    S.scatterBand(ctx, rng, mob ? 60 : 130, wallDist + 3.5, wallDist + 60, (x, z) => {
      const s = rr(rng, 0.7, 3.2);
      rocks.push({ x, y: s * 0.25, z, ry: rng() * 6.28, sx: s, sy: s * 0.9, sz: s * rr(rng, 0.8, 1.3), color: [0x4a5560, 0x56606a, 0x3a4650][Math.floor(rng() * 3)] });
    });
    group.add(S.instanced(rockGeo(4), new THREE.MeshLambertMaterial({ color: 0xffffff }), rocks));

    // devrik kütükler
    const logs = [];
    S.scatterBand(ctx, rng, 40, wallDist + 4, wallDist + 36, (x, z) => {
      logs.push({ x, y: 0.4, z, ry: rng() * 3.14, rz: Math.PI / 2, sx: rr(rng, 0.7, 1.1), sy: rr(rng, 3, 6), sz: rr(rng, 0.7, 1.1), color: 0x5a4028 });
    });
    const logGeo = new THREE.CylinderGeometry(0.4, 0.45, 1, 7);
    group.add(S.instanced(logGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), logs));

    // kulübeler
    S.addBlocks(ctx, {
      count: 7, palette: [["#3a2616", 0.5, 71], ["#4a321c", 0.45, 72]], w: [6, 9], d: [5, 7], h: [3.2, 4.2], off: [12, 46],
      roof: "pitch", roofCol: 0x2c1e16, cols: 3, rows: 2, repLen: 4, repH: 3.2, emissive: 0.9, gap: 12,
    });

    // kamp ateşleri
    const fires = [], fireGeo = [];
    for (let k = 0; k < 6; k++) {
      const sp = S.randomSpot(ctx, rng, 10, 40, 10);
      if (!sp) continue;
      fires.push(sp.x, 1.3, sp.z);
      const c = new THREE.ConeGeometry(0.55, 1.5, 6); c.translate(sp.x, 0.75, sp.z); fireGeo.push(c);
      for (let q = 0; q < 5; q++) {
        const a = (q / 5) * 6.28;
        const lg = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 5); lg.rotateZ(Math.PI / 2); lg.rotateY(a);
        lg.translate(sp.x + Math.cos(a) * 0.6, 0.15, sp.z - Math.sin(a) * 0.6); fireGeo.push(lg);
      }
    }
    if (fireGeo.length) group.add(new THREE.Mesh(U.mergeGeometries(fireGeo), new THREE.MeshBasicMaterial({ color: 0xff7a22, toneMapped: false })));
    S.glowPoints(group, fires, 0xff8a3a, 14, false);

    // ateş böcekleri
    const ff = [];
    for (let k = 0; k < (mob ? 120 : 260); k++) {
      const sp = S.randomSpot(ctx, rng, 4, 55, 6);
      if (sp) ff.push(sp.x, rr(rng, 0.8, 5), sp.z);
    }
    if (ff.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(ff, 3));
      const ph = new Float32Array(ff.length / 3).map(() => rng() * 6.28);
      geo.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
      const mat = new THREE.PointsMaterial({ map: S.glowTexture(), color: 0xc8ff6a, size: 1.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = S.U.uTime;
        sh.vertexShader = sh.vertexShader
          .replace("void main() {", "attribute float aPh; uniform float uTime; varying float vB;\nvoid main() {")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.x += sin(uTime*0.6 + aPh*3.0)*1.4; transformed.y += sin(uTime*0.9 + aPh*5.0)*0.7; transformed.z += cos(uTime*0.5 + aPh*2.0)*1.4; vB = 0.5 + 0.5*sin(uTime*2.2 + aPh*9.0);");
        sh.fragmentShader = sh.fragmentShader
          .replace("void main() {", "varying float vB;\nvoid main() {")
          .replace("#include <map_particle_fragment>", "#include <map_particle_fragment>\n diffuseColor.a *= vB;");
      };
      mat.customProgramCacheKey = () => "viraFirefly";
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; group.add(pts);
    }

    // sis katmanları: yere yakın yumuşak sis levhaları
    const mistTex = S.canvasTex(128, 128, (g) => {
      const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      grd.addColorStop(0, "rgba(150,190,220,.28)"); grd.addColorStop(1, "rgba(150,190,220,0)");
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
    const mistGeo = [];
    for (let k = 0; k < 60; k++) {
      const s = samples[Math.floor(rng() * N)];
      const off = rr(rng, -22, 22);
      const g = new THREE.PlaneGeometry(rr(rng, 30, 60), rr(rng, 30, 60)); g.rotateX(-Math.PI / 2);
      g.translate(s.x + s.nx * off, rr(rng, 0.7, 2.2), s.z + s.nz * off);
      mistGeo.push(g);
    }
    const mist = new THREE.Mesh(U.mergeGeometries(mistGeo), new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.85 }));
    mist.renderOrder = 1; group.add(mist);
  };

  /* ------------------------------------------------------------
     OKYANUS
     ------------------------------------------------------------ */
  function sailboatGeo(seed) {
    const rng = U.rng(seed);
    const hull = new THREE.BoxGeometry(1.7, 0.9, 6); hull.translate(0, 0.45, 0);
    const pos = hull.attributes.position;
    for (let i = 0; i < pos.count; i++) { if (pos.getZ(i) > 2.9) pos.setX(i, pos.getX(i) * 0.1); }
    hull.computeVertexNormals();
    const mast = new THREE.CylinderGeometry(0.06, 0.08, 8.5, 5); mast.translate(0, 5.1, 0.3);
    const sailG = new THREE.BufferGeometry();
    sailG.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.3, 0.2, 0, 9.1, 0.28, 0, 1.3, -2.8], 3));
    sailG.setAttribute("normal", new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
    const sail2 = sailG.clone(); sail2.scale(-1, 1, 1);
    const jib = new THREE.BufferGeometry();
    jib.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.2, 0.5, 0, 8.6, 0.4, 0, 1.2, 2.9], 3));
    jib.setAttribute("normal", new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
    const hc = [0xe8e8f0, 0x1d5fa8, 0xa8201d, 0x1d7a4a][Math.floor(rng() * 4)];
    const sc = [0xffffff, 0xfff0d0, 0xffd0d0, 0xd0e8ff][Math.floor(rng() * 4)];
    const hullM = S.mergeColored([{ geo: hull, color: hc }, { geo: mast, color: 0xcfd3dd }]);
    const sailM = S.mergeColored([{ geo: sailG, color: sc }, { geo: sail2, color: sc }, { geo: jib, color: sc }]);
    return { hullM, sailM };
  }
  function yachtGeo(seed) {
    const hull = new THREE.BoxGeometry(3.2, 1.3, 14); hull.translate(0, 0.65, 0);
    const pos = hull.attributes.position;
    for (let i = 0; i < pos.count; i++) { if (pos.getZ(i) > 6) pos.setX(i, pos.getX(i) * 0.12); }
    hull.computeVertexNormals();
    const deck = new THREE.BoxGeometry(2.4, 1.1, 5.5); deck.translate(0, 1.85, -1.5);
    const top = new THREE.BoxGeometry(1.9, 0.8, 3); top.translate(0, 2.8, -1.8);
    return S.mergeColored([{ geo: hull, color: 0xf2f4fa }, { geo: deck, color: 0xe4e8f2 }, { geo: top, color: 0x20304a }]);
  }
  function shipGeo(withContainers) {
    const L = 120;
    const hull = new THREE.BoxGeometry(18, 9, L); hull.translate(0, 4.5, 0);
    const pos = hull.attributes.position;
    for (let i = 0; i < pos.count; i++) { if (pos.getZ(i) > L / 2 - 14) pos.setX(i, pos.getX(i) * 0.2); }
    hull.computeVertexNormals();
    const parts = [{ geo: hull, color: 0x2a2f3c }];
    const bridge = new THREE.BoxGeometry(14, 18, 10); bridge.translate(0, 18, -L / 2 + 12);
    parts.push({ geo: bridge, color: 0xdfe3ec });
    const funnel = new THREE.CylinderGeometry(2, 2.6, 8, 8); funnel.translate(0, 29, -L / 2 + 8);
    parts.push({ geo: funnel, color: 0xa8201d });
    if (withContainers) {
      const cols = [0x1d5fa8, 0xa8481d, 0x1d7a4a, 0x7a1d5a, 0x8a8a1d, 0xc0c4cc];
      for (let z = -L / 2 + 26; z < L / 2 - 20; z += 6.4) {
        for (let x = -6; x <= 6; x += 4.2) {
          for (let y = 0; y < 2 + ((x + z) % 3 > 1 ? 1 : 0); y++) {
            const c = new THREE.BoxGeometry(3.8, 2.6, 6); c.translate(x, 10.6 + y * 2.7, z);
            parts.push({ geo: c, color: cols[Math.abs(Math.floor(x * 3 + z)) % cols.length] });
          }
        }
      }
    }
    return S.mergeColored(parts);
  }
  S.geos.ship = shipGeo; S.geos.yacht = yachtGeo; S.geos.sailboat = sailboatGeo;

  S.addLighthouse = function (ctx, spot) {
    const { group } = ctx;
    const parts = [];
    for (let i = 0; i < 6; i++) {
      const r0 = 4.2 - i * 0.45, r1 = 4.2 - (i + 1) * 0.45;
      const g = new THREE.CylinderGeometry(r1, r0, 6, 12); g.translate(0, 3 + i * 6, 0);
      parts.push({ geo: g, color: i % 2 ? 0xc8201d : 0xf4f4f8 });
    }
    const gal = new THREE.CylinderGeometry(3.2, 3.2, 0.5, 12); gal.translate(0, 36.2, 0); parts.push({ geo: gal, color: 0x20232e });
    const roof = new THREE.ConeGeometry(2.8, 3.4, 12); roof.translate(0, 41.2, 0); parts.push({ geo: roof, color: 0xc8201d });
    const base = new THREE.CylinderGeometry(6, 6.6, 1.5, 10); base.translate(0, 0.75, 0); parts.push({ geo: base, color: 0x5a5e6a });
    const tower = new THREE.Mesh(S.mergeColored(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    tower.position.set(spot.x, 0, spot.z);
    group.add(tower);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 3.4, 10), new THREE.MeshBasicMaterial({ color: 0xfff2c0, toneMapped: false }));
    lamp.position.set(spot.x, 38.6, spot.z); group.add(lamp);
    // dönen ışık huzmesi
    const beamGeo = new THREE.ConeGeometry(9, 140, 12, 1, true); beamGeo.rotateZ(-Math.PI / 2); beamGeo.translate(70, 0, 0);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffeeb0, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(spot.x, 38.6, spot.z);
    group.add(beam);
    S.glowPoints(group, [spot.x, 38.6, spot.z], 0xfff0c0, 32, false);
    ctx.updaters.push((t) => { beam.rotation.y = t * 0.9; });
  };

  S.dressOcean = function (ctx) {
    const { group, rng, samples, N, wallDist, ground } = ctx;
    const mob = ctx.lowQuality;
    S.addMountains(group, ctx.mask.cx, ctx.mask.cz, { radius: 980, minH: 10, maxH: 70, top: 0x3a2a4a, bottom: 0x7a4658, seed: 12 });

    // palmiyeler
    const palms = [];
    const cap = mob ? 130 : 260;
    S.scatterBand(ctx, rng, cap, wallDist + 3.5, wallDist + 46, (x, z) => {
      const s = rr(rng, 0.85, 1.3);
      palms.push({ x, z, ry: rng() * 6.28, sx: s, sy: s * rr(rng, 0.9, 1.2), color: [0xffffff, 0xe8f0e0, 0xf4ffe8][Math.floor(rng() * 3)] });
    });
    S.scatterBand(ctx, rng, mob ? 40 : 90, wallDist + 46, ground.shore * 0.78, (x, z) => {
      const s = rr(rng, 0.8, 1.2);
      palms.push({ x, z, ry: rng() * 6.28, sx: s, sy: s, color: 0xffffff });
    });
    group.add(S.instanced(palmGeo(), lambertVC({ side: THREE.DoubleSide }), palms));

    // plaj kayaları
    const rocks = [];
    S.scatterBand(ctx, rng, 70, wallDist + 6, ground.shore * 0.95, (x, z) => {
      const s = rr(rng, 0.8, 3.4);
      rocks.push({ x, y: s * 0.2, z, ry: rng() * 6.28, sx: s, sy: s * 0.9, sz: s * rr(rng, 0.8, 1.3), color: [0x6a6258, 0x7a7266, 0x56504a][Math.floor(rng() * 3)] });
    });
    group.add(S.instanced(rockGeo(8), new THREE.MeshLambertMaterial({ color: 0xffffff }), rocks));

    // oteller / plaj evleri
    S.addBlocks(ctx, {
      count: 9, palette: [["#d8d4cc", 0.42, 81], ["#e8e0d0", 0.4, 82], ["#c8d4dc", 0.36, 83]], w: [16, 30], d: [12, 20], h: [18, 52], off: [26, 76],
      cols: 7, rows: 12, repLen: 14, repH: 28, crown: 0.4, antenna: 0.5, emissive: 0.6, gap: 14,
    });
    S.addBlocks(ctx, {
      count: 12, palette: [["#e9d9b8", 0.5, 84], ["#d8b98a", 0.5, 85]], w: [7, 11], d: [6, 9], h: [3.4, 5], off: [10, 44],
      roof: "pitch", roofCol: 0xa04a3a, cols: 3, rows: 2, repLen: 4, repH: 3.2, emissive: 0.9, gap: 8,
    });

    // plaj şemsiyeleri
    const ums = [], umPoles = [];
    S.scatterBand(ctx, rng, 60, ground.shore * 0.55, ground.shore * 0.86, (x, z) => {
      const col = [0xff3d3d, 0xffd34d, 0x29e7ff, 0xffffff, 0xff2d78][Math.floor(rng() * 5)];
      ums.push({ x, y: 2.2, z, sx: 1, sy: 1, color: col });
      umPoles.push({ x, y: 1.1, z, sx: 1, sy: 1 });
    });
    group.add(S.instanced(new THREE.ConeGeometry(1.6, 0.8, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), ums));
    group.add(S.instanced(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 5), new THREE.MeshLambertMaterial({ color: 0xd8d8e0 }), umPoles));

    // fener
    let best = null;
    for (let k = 0; k < 200 && !best; k++) {
      const sp = S.randomSpot(ctx, rng, 30, ground.shore * 0.7, 6);
      if (sp && ctx.mask.distAt(sp.x, sp.z) > ground.shore * 0.55) best = sp;
    }
    if (best) S.addLighthouse(ctx, best);

    // iskele
    let pier = null;
    for (let k = 0; k < 300 && !pier; k++) {
      const x = ctx.mask.x0 + rng() * ctx.mask.span, z = ctx.mask.z0 + rng() * ctx.mask.span;
      const d = ctx.mask.distAt(x, z);
      if (d > ground.shore * 0.72 && d < ground.shore * 0.8) pier = { x, z };
    }
    if (pier) {
      // en yakın pist örneğinden dışa doğru
      let bi = 0, bd = 1e9;
      for (let i = 0; i < N; i += 4) { const dd = Math.hypot(pier.x - samples[i].x, pier.z - samples[i].z); if (dd < bd) { bd = dd; bi = i; } }
      const dx = pier.x - samples[bi].x, dz = pier.z - samples[bi].z, l = Math.hypot(dx, dz) || 1;
      const dir = [dx / l, dz / l], len = 90;
      const ry = Math.atan2(dir[0], dir[1]);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, len), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9 }));
      deck.position.set(pier.x + dir[0] * len / 2, 1.1, pier.z + dir[1] * len / 2); deck.rotation.y = ry; group.add(deck);
      const posts = [], lamps = [];
      for (let q = 0; q <= len; q += 6) {
        for (const sg of [-1.8, 1.8]) {
          const g = new THREE.CylinderGeometry(0.18, 0.2, 3.2, 5);
          g.translate(sg * Math.cos(ry), 0, -sg * Math.sin(ry));
          g.translate(pier.x + dir[0] * q, 0.5, pier.z + dir[1] * q); posts.push(g);
        }
        lamps.push(pier.x + dir[0] * q + Math.cos(ry) * 1.9, 3.1, pier.z + dir[1] * q - Math.sin(ry) * 1.9);
      }
      group.add(new THREE.Mesh(U.mergeGeometries(posts), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 })));
      S.glowPoints(group, lamps, 0xffd9a0, 5.5, false);
    }

    // tekneler (suda)
    const boats = [];
    const sailCols = [0xffffff];
    const hullMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const sailMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x442a22 });
    const nBoats = mob ? 8 : 16;
    let placedBoats = 0;
    for (let k = 0; k < 400 && placedBoats < nBoats; k++) {
      const x = ctx.mask.x0 + rng() * ctx.mask.span, z = ctx.mask.z0 + rng() * ctx.mask.span;
      const d = ctx.mask.distAt(x, z);
      if (d < ground.shore * 1.12 || d > ground.shore + 150) continue;
      const g = new THREE.Group();
      if (rng() < 0.62) {
        const b = sailboatGeo(Math.floor(rng() * 1000));
        g.add(new THREE.Mesh(b.hullM, hullMat), new THREE.Mesh(b.sailM, sailMat));
      } else {
        const m = new THREE.Mesh(yachtGeo(), hullMat); g.add(m);
        S.glowPoints(g, [0, 3.6, -1.8], 0xfff0c0, 4, false);
      }
      g.position.set(x, -0.1, z); g.rotation.y = rng() * 6.28;
      group.add(g);
      boats.push({ g, ph: rng() * 6.28, y0: -0.1 });
      placedBoats++;
    }
    // uzak gemi
    for (let k = 0; k < 120; k++) {
      const x = ctx.mask.x0 + rng() * ctx.mask.span, z = ctx.mask.z0 + rng() * ctx.mask.span;
      const d = ctx.mask.distAt(x, z);
      if (d > ground.shore + 170 && d < ground.shore + 230) {
        const ship = new THREE.Mesh(shipGeo(true), hullMat); ship.position.set(x, -0.5, z); ship.rotation.y = rng() * 6.28; group.add(ship);
        S.glowPoints(group, [x, 34, z], 0xff5050, 12, true);
        break;
      }
    }
    ctx.updaters.push((t) => {
      for (const b of boats) { b.g.position.y = b.y0 + Math.sin(t * 1.1 + b.ph) * 0.18; b.g.rotation.z = Math.sin(t * 0.9 + b.ph) * 0.05; b.g.rotation.x = Math.sin(t * 0.7 + b.ph * 2) * 0.03; }
    });

    // şamandıralar (yanıp söner)
    const buoy = [];
    for (let k = 0; k < 400 && buoy.length < 36; k++) {
      const x = ctx.mask.x0 + rng() * ctx.mask.span, z = ctx.mask.z0 + rng() * ctx.mask.span;
      const d = ctx.mask.distAt(x, z);
      if (d > ground.shore * 1.1 && d < ground.shore + 120) buoy.push(x, 1.2, z);
    }
    S.glowPoints(group, buoy, 0xff3a3a, 6, true);
  };
})();
