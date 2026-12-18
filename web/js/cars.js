/* ============================================================
   VIRA · cars (procedural hypercar meshes + specs)
   ============================================================ */
(function () {
  "use strict";

  const DEFS = [
    {
      id: "kivilcim", name: "KIVILCIM GT", cls: "CADDE SINIFI", tier: 1,
      stats: { speed: 58, accel: 56, grip: 68 },
      topSpeed: 44, accel: 13.5, grip: 8.6, steer: 1.0, price: 0,
      colors: [0xff4d1a, 0x29e7ff, 0xe8e8f0, 0x111318],
      accent: 0xff7a30, shape: { len: 1, wid: 1, hgt: 1, wing: "gt" },
    },
    {
      id: "bora", name: "BORA R", cls: "CADDE SINIFI", tier: 1,
      stats: { speed: 63, accel: 64, grip: 72 },
      topSpeed: 46.5, accel: 15.5, grip: 9.0, steer: 1.0, price: 1800,
      colors: [0xffd34d, 0x2b6bff, 0xff2d4d, 0x15161c],
      accent: 0xffd34d, shape: { len: 0.92, wid: 1.07, hgt: 1.08, wing: "low" },
    },
    {
      id: "alev", name: "ALEV RS", cls: "SPOR SINIFI", tier: 2,
      stats: { speed: 74, accel: 70, grip: 63 },
      topSpeed: 51, accel: 16.5, grip: 8.1, steer: 0.95, price: 4500,
      colors: [0xb02dff, 0xffd34d, 0xff2d4d, 0x0e1018],
      accent: 0xb44dff, shape: { len: 1, wid: 1, hgt: 1, wing: "gt" },
    },
    {
      id: "kartal", name: "KARTAL RALLİ", cls: "RALLİ SINIFI", tier: 2,
      stats: { speed: 68, accel: 78, grip: 88 },
      topSpeed: 49, accel: 18, grip: 10.8, steer: 1.0, price: 6500,
      colors: [0xff7a1a, 0x2b6bff, 0xf0f0f4, 0x1a7a4a],
      accent: 0xff7a1a, shape: { len: 0.96, wid: 1.05, hgt: 1.2, wing: "big", scoop: true },
    },
    {
      id: "firtina", name: "FIRTINA S", cls: "SÜPER SINIFI", tier: 3,
      stats: { speed: 90, accel: 84, grip: 80 },
      topSpeed: 59, accel: 20, grip: 9.7, steer: 0.9, price: 12000,
      colors: [0x29ff9c, 0xff2d78, 0x2b6bff, 0xf0f0f4],
      accent: 0x29ff9c, shape: { len: 1, wid: 1, hgt: 1, wing: "gt" },
    },
    {
      id: "golge", name: "GÖLGE LM", cls: "DAYANIKLILIK SINIFI", tier: 4,
      stats: { speed: 96, accel: 88, grip: 84 },
      topSpeed: 64, accel: 20.5, grip: 10.2, steer: 0.88, price: 20000,
      colors: [0x1a1d2a, 0x29e7ff, 0xff2d4d, 0xe8e8f0],
      accent: 0x29e7ff, shape: { len: 1.1, wid: 1.0, hgt: 0.86, wing: "gt" },
    },
    {
      id: "simsek", name: "ŞİMŞEK Ω", cls: "HİPER SINIFI", tier: 5,
      stats: { speed: 100, accel: 100, grip: 96 },
      topSpeed: 70, accel: 24, grip: 11.5, steer: 0.85, price: 38000,
      colors: [0xffd34d, 0xff2d78, 0x29ff9c, 0xf0f0f4],
      accent: 0xffd34d, shape: { len: 1.08, wid: 1.05, hgt: 0.9, wing: "duck" },
    },
  ];

  /* ---- mağaza kataloğu (kozmetik) ---- */
  const CATALOG = {
    paint: [
      { id: "p_red", name: "KIRMIZI", price: 300, v: 0xd8201d }, { id: "p_blue", name: "KOBALT", price: 300, v: 0x1f4fd8 },
      { id: "p_green", name: "ZÜMRÜT", price: 350, v: 0x12a05a }, { id: "p_orange", name: "TURUNCU", price: 350, v: 0xff7a1a },
      { id: "p_pink", name: "PEMBE", price: 400, v: 0xff4da6 }, { id: "p_purple", name: "MOR", price: 400, v: 0x7a2bd8 },
      { id: "p_teal", name: "TURKUAZ", price: 450, v: 0x14c8b8 }, { id: "p_lime", name: "LİMON", price: 450, v: 0xb8f21a },
      { id: "p_white", name: "İNCİ BEYAZ", price: 600, v: 0xf6f6fa }, { id: "p_black", name: "MAT SİYAH", price: 600, v: 0x0b0c10 },
      { id: "p_gold", name: "ALTIN", price: 1500, v: 0xe0a82a }, { id: "p_sky", name: "GÖKYÜZÜ", price: 500, v: 0x5ab8ff },
    ],
    finish: [
      { id: "gloss", name: "PARLAK", price: 0 }, { id: "matte", name: "MAT", price: 600 }, { id: "pearl", name: "İNCİ", price: 1200 },
      { id: "candy", name: "KANDİ", price: 1000 }, { id: "chrome", name: "KROM", price: 2500 },
    ],
    rim: [
      { id: "klasik", name: "KLASİK 5 KOL", price: 0 }, { id: "turbo", name: "TURBO 7 KOL", price: 900 },
      { id: "disk", name: "DÜZ DİSK", price: 1400 }, { id: "cok", name: "ÇOK KOLLU", price: 1800 },
    ],
    rimcolor: [
      { id: "silver", name: "GÜMÜŞ", price: 0, v: 0x9aa3b8 }, { id: "white", name: "BEYAZ", price: 300, v: 0xf0f0f4 },
      { id: "black", name: "SİYAH", price: 400, v: 0x15161c }, { id: "red", name: "KIRMIZI", price: 500, v: 0xd8201d },
      { id: "blue", name: "MAVİ", price: 500, v: 0x2b6bff }, { id: "gold", name: "ALTIN", price: 700, v: 0xd8a41d },
      { id: "neon", name: "NEON YEŞİL", price: 800, v: 0x3dffa8 },
    ],
    neon: [
      { id: "auto", name: "ARAÇ RENGİ", price: 0, v: null }, { id: "cyan", name: "CAM GÖBEĞİ", price: 400, v: 0x29e7ff },
      { id: "pink", name: "PEMBE", price: 400, v: 0xff2d78 }, { id: "green", name: "YEŞİL", price: 400, v: 0x3dff6a },
      { id: "red", name: "KIRMIZI", price: 400, v: 0xff2a2a }, { id: "purple", name: "MOR", price: 500, v: 0xb44dff },
      { id: "white", name: "BEYAZ", price: 500, v: 0xffffff }, { id: "gold", name: "ALTIN", price: 600, v: 0xffc04d },
      { id: "rainbow", name: "GÖKKUŞAĞI", price: 3000, v: "rainbow" },
    ],
    flame: [
      { id: "default", name: "STANDART", price: 0, cols: [0x29e7ff, 0xff8a30] }, { id: "blue", name: "MAVİ-BEYAZ", price: 500, cols: [0x4d8cff, 0xffffff] },
      { id: "purple", name: "MOR", price: 600, cols: [0xb44dff, 0xff4dff] }, { id: "green", name: "ZEHİR YEŞİLİ", price: 600, cols: [0x3dff6a, 0xe8ffb0] },
      { id: "red", name: "ATEŞ KIRMIZI", price: 700, cols: [0xff2a2a, 0xffa030] }, { id: "gold", name: "ALTIN", price: 900, cols: [0xffc04d, 0xfff2b0] },
      { id: "rainbow", name: "GÖKKUŞAĞI", price: 2500, cols: "rainbow" },
    ],
    spoiler: [
      { id: "default", name: "STANDART", price: 0 }, { id: "none", name: "KANATSIZ", price: 0 }, { id: "low", name: "DÜŞÜK KANAT", price: 400 },
      { id: "gt", name: "GT KANAT", price: 1200 }, { id: "big", name: "DEV KANAT", price: 2000 }, { id: "duck", name: "ÇİFT KANAT", price: 3000 },
    ],
    kit: [
      { id: "std", name: "STANDART", price: 0 }, { id: "scoop", name: "ÇATI ALIĞI", price: 900 },
      { id: "wide", name: "GENİŞ GÖVDE", price: 2200 }, { id: "both", name: "ÇATI + GENİŞ", price: 2800 },
    ],
  };

  const matCache = null;

  function getMats(def, color, opts) {
    opts = opts || {};
    const mats = {
      paint: new THREE.MeshPhysicalMaterial({
        color, metalness: 0.72, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5,
      }),
      carbon: new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.45, metalness: 0.35 }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0x0a1322, metalness: 0.92, roughness: 0.06, transparent: true, opacity: 0.86,
        envMapIntensity: 2.2, side: THREE.DoubleSide,
      }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xdfe4ee, roughness: 0.14, metalness: 1 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.95 }),
      rim: new THREE.MeshStandardMaterial({ color: opts.rimColor !== undefined ? opts.rimColor : 0x9aa3b8, roughness: 0.28, metalness: 0.95 }),
      head: new THREE.MeshBasicMaterial({ color: 0xfff2d0, toneMapped: false }),
      tail: new THREE.MeshBasicMaterial({ color: 0xff2233, toneMapped: false }),
    };
    const P = mats.paint, f = opts.finish || "gloss";
    if (f === "matte") { P.metalness = 0.1; P.roughness = 0.78; P.clearcoat = 0; }
    else if (f === "chrome") { P.metalness = 1; P.roughness = 0.06; P.clearcoat = 0.3; P.envMapIntensity = 2.6; P.color.lerp(new THREE.Color(0xdfe4ee), 0.55); }
    else if (f === "pearl") { P.metalness = 0.5; P.roughness = 0.2; P.iridescence = 1; P.iridescenceIOR = 1.7; P.iridescenceThicknessRange = [200, 700]; }
    else if (f === "candy") { P.metalness = 0.95; P.roughness = 0.12; P.envMapIntensity = 2; P.color.multiplyScalar(0.8); }
    return mats;
  }

  /* superellipse ring loft */
  function loft(sections, K, material) {
    const pos = [], idx = [];
    const S = sections.length;
    for (let s = 0; s < S; s++) {
      const sec = sections[s];
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2;
        const c = Math.cos(a), si = Math.sin(a);
        const x = sec.w * Math.sign(c) * Math.pow(Math.abs(c), 0.55);
        const yr = Math.sign(si) * Math.pow(Math.abs(si), 0.55);
        const y = sec.y0 + (yr > 0 ? yr * sec.hTop : yr * sec.hBot);
        pos.push(x, y, sec.z);
      }
    }
    for (let s = 0; s < S - 1; s++) {
      for (let k = 0; k < K; k++) {
        const a = s * K + k, b = s * K + ((k + 1) % K);
        const c = a + K, d = b + K;
        idx.push(a, b, c, b, d, c);
      }
    }
    // caps
    const capFan = (ringStart, z, yc, front) => {
      const ci = pos.length / 3;
      pos.push(0, yc, z);
      for (let k = 0; k < K; k++) {
        const a = ringStart + k, b = ringStart + ((k + 1) % K);
        if (front) idx.push(ci, a, b);
        else idx.push(ci, b, a);
      }
    };
    const first = sections[0], last = sections[S - 1];
    capFan(0, first.z, first.y0 + first.hTop * 0.35, false);
    capFan((S - 1) * K, last.z, last.y0 + last.hTop * 0.4, true);

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }

  function profile(keys, t) {
    // keys sorted by t: [[t, value], ...]
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (t >= a[0] && t <= b[0]) {
        const f = (t - a[0]) / (b[0] - a[0]);
        const sm = f * f * (3 - 2 * f);
        return a[1] + (b[1] - a[1]) * sm;
      }
    }
    return keys[keys.length - 1][1];
  }

  function buildWheel(mats, radius, width, style) {
    style = style || "klasik";
    const pivot = new THREE.Group();     // steering
    const spin = new THREE.Group();      // rolling
    pivot.add(spin);

    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18, 1);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, mats.tire);
    spin.add(tire);

    const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 10, 1);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, mats.rim);
    spin.add(rim);

    if (style === "disk") {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.74, radius * 0.74, width + 0.05, 16).rotateZ(Math.PI / 2), mats.rim);
      spin.add(disc);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.08, 8).rotateZ(Math.PI / 2), mats.carbon);
      spin.add(hub);
    } else {
      const n = style === "turbo" ? 7 : style === "cok" ? 10 : 5;
      const th = style === "klasik" ? 0.05 : 0.032;
      for (let i = 0; i < n; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, radius * 1.15, th), mats.rim);
        spoke.rotation.x = (i / n) * Math.PI;
        spin.add(spoke);
      }
    }
    return { pivot, spin };
  }

  /**
   * build a car
   * opts: { color: number, lod: 0|1, brake: bool }
   */
  function build(def, opts = {}) {
    const color = opts.color !== undefined ? opts.color : def.colors[0];
    const lod = opts.lod || 0;
    const shp = def.shape || { len: 1, wid: 1, hgt: 1, wing: "gt" };
    const kit = opts.kit || "std";
    const mats = getMats(def, color, { finish: opts.finish, rimColor: opts.rimColor });
    const group = new THREE.Group();
    const K = lod ? 12 : 24;
    const S = lod ? 10 : 18;

    /* ---- main body ---- */
    const wKeys = [[-1, 0.72], [-0.75, 0.94], [-0.3, 0.98], [0.25, 0.94], [0.7, 0.86], [1, 0.7]];
    const topKeys = [[-1, 0.52], [-0.6, 0.56], [-0.2, 0.5], [0.35, 0.44], [0.7, 0.4], [1, 0.3]];
    const sections = [];
    for (let i = 0; i < S; i++) {
      const f = i / (S - 1);
      const z = -2.15 + f * 4.3;
      const t = z / 2.15;
      sections.push({
        z,
        w: profile(wKeys, t),
        y0: 0.17,
        hTop: profile(topKeys, t),
        hBot: 0.07,
      });
    }
    const body = loft(sections, K, mats.paint);
    body.castShadow = true;
    const shell = new THREE.Group();
    const widK = shp.wid * (kit === "wide" || kit === "both" ? 1.045 : 1);
    shell.scale.set(widK, shp.hgt, shp.len);
    group.add(shell);
    shell.add(body);

    /* ---- cabin canopy ---- */
    const cabKeys = [[-1, 0.12], [-0.5, 0.32], [0, 0.4], [0.5, 0.3], [1, 0.08]];
    const cabW = [[-1, 0.5], [-0.5, 0.64], [0.2, 0.62], [1, 0.42]];
    const cabSections = [];
    const CS = lod ? 6 : 12;
    for (let i = 0; i < CS; i++) {
      const f = i / (CS - 1);
      const z = -1.35 + f * 2.5;
      const t = (z + 1.35) / 2.5 * 2 - 1;
      cabSections.push({
        z, w: profile(cabW, t), y0: 0.56, hTop: profile(cabKeys, t) + 0.05, hBot: 0.02,
      });
    }
    const cabin = loft(cabSections, lod ? 8 : 16, mats.glass);
    shell.add(cabin);

    /* ---- details ---- */
    const detail = new THREE.Group();
    // splitter + diffuser
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.55), mats.carbon);
    splitter.position.set(0, 0.12, 2.0);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.42), mats.carbon);
    diffuser.position.set(0, 0.13, -2.05);
    detail.add(splitter, diffuser);
    // side skirts
    for (const sgn of [1, -1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.4), mats.carbon);
      skirt.position.set(sgn * 0.9, 0.14, -0.1);
      detail.add(skirt);
    }
    // headlights
    for (const sgn of [1, -1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.09), mats.head);
      hl.position.set(sgn * 0.42, 0.36, 2.06);
      hl.rotation.y = sgn * 0.18;
      detail.add(hl);
    }
    // tail light bar
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.06), mats.tail);
    tail.position.set(0, 0.52, -2.17);
    detail.add(tail);

    // spoiler
    let sp = opts.spoiler && opts.spoiler !== "default" ? opts.spoiler : shp.wing;
    const mkWing = (w, d, y, z, tilt) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), mats.carbon); m.position.set(0, y, z); m.rotation.x = tilt; detail.add(m); };
    const mkStrut = (h, y, z, x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.2), mats.carbon); m.position.set(x, y, z); detail.add(m); };
    if (sp === "low") { mkWing(1.5, 0.26, 0.64, -2.0, -0.04); }
    else if (sp === "gt") { mkWing(1.6, 0.34, 0.86, -1.9, -0.08); mkStrut(0.24, 0.72, -1.88, -0.55); mkStrut(0.24, 0.72, -1.88, 0.55); }
    else if (sp === "big") {
      mkWing(1.95, 0.5, 1.08, -1.95, -0.1); mkStrut(0.5, 0.82, -1.92, -0.6); mkStrut(0.5, 0.82, -1.92, 0.6);
      for (const sg of [-1, 1]) { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.56), mats.carbon); ep.position.set(sg * 0.98, 1.08, -1.95); detail.add(ep); }
    } else if (sp === "duck") {
      mkWing(1.7, 0.34, 0.86, -1.9, -0.08); mkWing(1.7, 0.3, 1.2, -1.95, -0.14);
      mkStrut(0.5, 0.95, -1.9, -0.6); mkStrut(0.5, 0.95, -1.9, 0.6);
    }
    // kit: çatı alığı + geniş çamurluk
    if (kit === "scoop" || kit === "both" || shp.scoop && kit === "std") {
      const sc = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.7), mats.paint); sc.position.set(0, 1.04, 0.15); detail.add(sc);
      const inlet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.06), mats.carbon); inlet.position.set(0, 1.05, 0.5); detail.add(inlet);
    }
    if (kit === "wide" || kit === "both") {
      for (const sg of [-1, 1]) for (const zz of [1.32, -1.32]) {
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 1.0), mats.carbon); fl.position.set(sg * 0.98, 0.34, zz); detail.add(fl);
      }
    }

    // mirrors
    if (!lod) {
      for (const sgn of [1, -1]) {
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.1), mats.paint);
        mir.position.set(sgn * 0.82, 0.55, 0.62);
        detail.add(mir);
      }
    }
    // exhausts
    for (const sgn of [1, -1]) {
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), mats.chrome);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(sgn * 0.32, 0.22, -2.2);
      detail.add(ex);
    }
    shell.add(detail);

    /* ---- wheels ---- */
    const r = 0.33;
    const wheels = [];
    for (const [x, z, front] of [[-0.93, 1.32, true], [0.93, 1.32, true], [-0.95, -1.32, false], [0.95, -1.32, false]]) {
      const w = buildWheel(mats, r, front ? 0.24 : 0.27, opts.rimStyle);
      w.pivot.position.set(x * widK, r, z * shp.len);
      w.isFront = front;
      wheels.push(w);
      group.add(w.pivot);
    }

    /* ---- ground fx ---- */
    const glowC = U.canvas(128, 128), gg = glowC.getContext("2d");
    const grd = gg.createRadialGradient(64, 64, 4, 64, 64, 64);
    const ac = new THREE.Color(def.accent);
    grd.addColorStop(0, "rgba(255,255,255,.85)");
    grd.addColorStop(0.55, "rgba(255,255,255,.22)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    gg.fillStyle = grd; gg.fillRect(0, 0, 128, 128);
    const glowTex = U.texFromCanvas(glowC, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
    const under = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9 * widK, 5.4 * shp.len),
      new THREE.MeshBasicMaterial({ map: glowTex, color: (typeof opts.neon === "number" ? opts.neon : def.accent), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    under.rotation.x = -Math.PI / 2;
    under.position.y = 0.05;
    under.renderOrder = 3;
    group.add(under);

    // headlight pool on the road
    const hlC = U.canvas(128, 128), hc = hlC.getContext("2d");
    const hgrd = hc.createLinearGradient(0, 128, 0, 0);
    hgrd.addColorStop(0, "rgba(255,240,200,.5)");
    hgrd.addColorStop(1, "rgba(255,240,200,0)");
    hc.fillStyle = hgrd; hc.fillRect(0, 0, 128, 128);
    const hlTex = U.texFromCanvas(hlC, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 9),
      new THREE.MeshBasicMaterial({ map: hlTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.06, 5.6);
    pool.renderOrder = 3;
    group.add(pool);

    return { group, wheels, mats, def, under, pool, paintColor: color };
  }

  window.Cars = { DEFS, CATALOG, build };
})();
