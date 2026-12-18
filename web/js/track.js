/* ============================================================
   VIRA · track  (procedural city circuit + scenery)
   ============================================================ */
(function () {
  "use strict";

  const HALF_WIDTH = 8.5;      // road half width (m)
  const CURB_W = 1.25;
  const SHOULDER_W = 3.2;
  const WALL_EXTRA = 3.0;      // wall distance beyond road edge

  /* ------------------------------------------------------------
     Track layouts (control points, metres, closed loop)
     ------------------------------------------------------------ */
  const TRACKS = {
    liman: {
      name: "LİMAN DEVRESİ",
      sub: "Rıhtım sokakları · gün batımı",
      theme: "harbor",
      seed: 77,
      points: [
        [0, -120], [-60, -120], [-115, -90], [-145, -35], [-145, 30],
        [-115, 90], [-60, 130], [0, 150], [45, 118], [85, 142],
        [140, 118], [170, 60], [150, 0], [110, -60], [55, -100],
      ],
      glow: "rgba(255,120,40,.4)",
    },
    sehir: {
      name: "ŞEHİR MEYDANI",
      sub: "Gökdelenler arasında gece yarışı",
      theme: "city",
      seed: 1234,
      points: [
        [10, -170], [-45, -140], [-50, -90], [-95, -65], [-140, -85],
        [-175, -40], [-160, 20], [-120, 35], [-110, 80], [-70, 100],
        [-40, 60], [-45, 20], [-25, 8], [0, 0], [10, 80],
        [50, 120], [110, 110], [130, 60], [115, 10], [70, -15],
        [65, -70], [110, -105], [80, -160],
      ],
      glow: "rgba(160,60,255,.4)",
    },
    orman: {
      name: "ORMAN RALLİSİ",
      sub: "Çam ormanı · ay ışığı · dar virajlar",
      theme: "forest", seed: 311, halfWidth: 7.6,
      points: [[0,-140],[70,-150],[130,-115],[155,-55],[120,-5],[70,10],[85,60],[140,90],[135,150],[75,175],[15,145],[-35,170],[-95,160],[-135,110],[-110,55],[-60,35],[-80,-15],[-140,-35],[-165,-95],[-115,-140],[-55,-125]],
      glow: "rgba(61,255,168,.4)",
    },
    okyanus: {
      name: "OKYANUS SAHİLİ",
      sub: "Sahil yolu · gün batımı · uzun düzlükler",
      theme: "ocean", seed: 522, halfWidth: 8.8,
      points: [[0,-175],[95,-180],[195,-155],[245,-90],[225,-15],[160,25],[175,95],[140,160],[55,190],[-40,180],[-115,150],[-175,90],[-195,10],[-170,-70],[-115,-130],[-55,-168]],
      glow: "rgba(41,231,255,.4)",
    },
    col: {
      name: "ÇÖL FIRTINASI",
      sub: "Kızıl kumlar · mesa kayalıkları · keskin dönüşler",
      theme: "desert", seed: 733, halfWidth: 8.0,
      points: [[0,-200],[120,-205],[230,-190],[275,-130],[240,-70],[155,-60],[105,-20],[135,35],[225,45],[270,105],[235,175],[130,195],[20,180],[-60,135],[-65,65],[-135,30],[-220,50],[-270,0],[-190,-140],[-100,-175]],
      glow: "rgba(255,160,60,.4)",
    },
  };

  /* ------------------------------------------------------------
     Textures
     ------------------------------------------------------------ */
  function asphaltTexture() {
    const W = 1024, H = 1024;             // across 17m x along 20m
    const c = U.canvas(W, H), g = c.getContext("2d");
    g.fillStyle = "#24252e";
    g.fillRect(0, 0, W, H);
    // grain
    for (let i = 0; i < 26000; i++) {
      const x = Math.random() * W, y = Math.random() * H;
      const v = 30 + Math.random() * 40;
      g.fillStyle = `rgba(${v + 8},${v + 6},${v + 16},${0.16 + Math.random() * 0.24})`;
      g.fillRect(x, y, 1 + Math.random() * 2.2, 1 + Math.random() * 2.2);
    }
    // faint tire wear bands
    for (const u of [0.26, 0.74]) {
      const grd = g.createLinearGradient((u - 0.09) * W, 0, (u + 0.09) * W, 0);
      grd.addColorStop(0, "rgba(0,0,0,0)");
      grd.addColorStop(0.5, "rgba(0,0,0,0.16)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect((u - 0.09) * W, 0, 0.18 * W, H);
    }
    // cracks
    g.strokeStyle = "rgba(10,10,14,.5)";
    for (let i = 0; i < 22; i++) {
      g.lineWidth = 0.6 + Math.random();
      g.beginPath();
      let x = Math.random() * W, y = Math.random() * H;
      g.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 90;
        y += (Math.random() - 0.2) * 60;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // edge lines
    g.fillStyle = "rgba(232,236,244,.92)";
    g.fillRect(0.028 * W, 0, 0.011 * W, H);
    g.fillRect((1 - 0.039) * W, 0, 0.011 * W, H);
    // centre dash (tile = 20 m -> 8 m dash)
    g.fillRect(W / 2 - 0.004 * W, 0, 0.008 * W, H * 0.42);
    // grime over markings
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(18,18,24,${Math.random() * 0.3})`;
      g.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    return U.texFromCanvas(c, { aniso: 8 });
  }

  function curbTexture() {
    const c = U.canvas(64, 128), g = c.getContext("2d");
    g.fillStyle = "#d8d8dc"; g.fillRect(0, 0, 64, 128);
    g.fillStyle = "#d03a30"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(20,16,18,${Math.random() * 0.25})`;
      g.fillRect(Math.random() * 64, Math.random() * 128, 2, 2);
    }
    return U.texFromCanvas(c, { aniso: 4 });
  }

  function wallTexture(base) {
    const c = U.canvas(512, 128), g = c.getContext("2d");
    g.fillStyle = base || "#565a66"; g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 4000; i++) {
      const v = 60 + Math.random() * 50;
      g.fillStyle = `rgba(${v},${v},${v + 8},${Math.random() * 0.3})`;
      g.fillRect(Math.random() * 512, Math.random() * 128, 2, 2);
    }
    g.fillStyle = "rgba(20,20,26,.5)";
    g.fillRect(0, 0, 512, 4);
    g.fillRect(0, 62, 512, 3);
    // grime + faded tags
    for (let i = 0; i < 5; i++) {
      g.fillStyle = `hsla(${Math.random() * 360},70%,60%,${0.06 + Math.random() * 0.08})`;
      g.beginPath();
      g.ellipse(Math.random() * 512, 70 + Math.random() * 40, 30 + Math.random() * 50, 8 + Math.random() * 12, Math.random(), 0, Math.PI * 2);
      g.fill();
    }
    return U.texFromCanvas(c, { aniso: 4 });
  }

  function facadeTexture(base, lit, seed) {
    const rng = U.rng(seed);
    const W = 256, H = 512;
    const c = U.canvas(W, H), g = c.getContext("2d");
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    // subtle facade noise
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${rng() * 0.12})`;
      g.fillRect(rng() * W, rng() * H, 2, 2);
    }
    const cols = 6, rows = 14;
    const cw = W / cols, ch = H / rows;
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const px = x * cw + cw * 0.22, py = y * ch + ch * 0.2;
        const ww = cw * 0.56, wh = ch * 0.52;
        const r = rng();
        if (r < lit) {
          const warm = rng() < 0.75;
          const a = 0.55 + rng() * 0.45;
          g.fillStyle = warm ? `rgba(255,214,150,${a})` : `rgba(170,220,255,${a})`;
        } else {
          g.fillStyle = "rgba(8,10,18,.85)";
        }
        g.fillRect(px, py, ww, wh);
        if (r < lit) {
          g.fillStyle = "rgba(255,255,255,.18)";
          g.fillRect(px, py, ww, wh * 0.18);
        }
      }
    }
    for (let y = 0; y < rows; y++) {
      g.fillStyle = "rgba(0,0,0,.22)";
      g.fillRect(0, y * ch | 0, W, 1.5);
    }
    return U.texFromCanvas(c, { aniso: 4 });
  }

  function glowTexture() {
    const c = U.canvas(128, 128), g = c.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.25, "rgba(255,240,210,.55)");
    grd.addColorStop(1, "rgba(255,200,150,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
  }

  function poolTexture() {
    const c = U.canvas(128, 128), g = c.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,200,130,.55)");
    grd.addColorStop(0.5, "rgba(255,170,90,.18)");
    grd.addColorStop(1, "rgba(255,150,60,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
  }

  function neonTexture(text, color, opts = {}) {
    const W = opts.w || 512, H = opts.h || 160;
    const c = U.canvas(W, H), g = c.getContext("2d");
    g.clearRect(0, 0, W, H);
    g.font = `900 italic ${opts.size || 92}px "Segoe UI", Arial, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = color; g.shadowBlur = 26;
    g.fillStyle = color;
    g.fillText(text, W / 2, H / 2);
    g.shadowBlur = 10;
    g.fillStyle = "rgba(255,255,255,.92)";
    g.font = `900 italic ${(opts.size || 92) - 2}px "Segoe UI", Arial, sans-serif`;
    g.fillText(text, W / 2, H / 2);
    return U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  }

  function gantryTexture() {
    const W = 1024, H = 160;
    const c = U.canvas(W, H), g = c.getContext("2d");
    g.fillStyle = "rgba(10,10,20,.92)"; g.fillRect(0, 0, W, H);
    // checkers
    const sz = 20;
    for (let x = 0; x < W; x += sz) for (let y = 0; y < 2; y++) {
      if (((x / sz) + y) % 2 === 0) { g.fillStyle = "#e8e8ee"; g.fillRect(x, y * sz, sz, sz); }
    }
    for (let x = 0; x < W; x += sz) for (let y = 0; y < 2; y++) {
      if (((x / sz) + y) % 2 === 0) { g.fillStyle = "#e8e8ee"; g.fillRect(x, H - sz * 2 + y * sz, sz, sz); }
    }
    g.font = '900 italic 84px "Segoe UI", Arial, sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "#ff2d78"; g.shadowBlur = 30;
    g.fillStyle = "#fff";
    g.fillText("V I R A", W / 2, H / 2 + 2);
    return U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  }

  /* ------------------------------------------------------------
     Extra city dressing
     ------------------------------------------------------------ */
  function addSkyline(group, samples, N, rng, theme) {
    let cx = 0, cz = 0;
    for (const s of samples) { cx += s.x; cz += s.z; }
    cx /= N; cz /= N;
    const tex = facadeTexture("#0a0c15", 0.14, theme === "city" ? 901 : 902);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.5,
      roughness: 1, metalness: 0,
    });
    const geos = [];
    const count = 46;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng() * 0.12;
      const r = U.range(rng, 240, 430);
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const w = U.range(rng, 16, 42), d = U.range(rng, 16, 42), h = U.range(rng, 26, 130);
      const geo = new THREE.BoxGeometry(w, h, d);
      geo.translate(x, h / 2 - 2, z);
      geos.push(geo);
    }
    group.add(new THREE.Mesh(U.mergeGeometries(geos), mat));
  }

  function addOverpass(group, samples, N, t) {
    const s = samples[Math.floor(t * N)];
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x232532, roughness: 0.8, metalness: 0.25 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 9), mat);
    deck.position.y = 7.6;
    g.add(deck);
    for (const sgn of [1, -1]) {
      const par = new THREE.Mesh(new THREE.BoxGeometry(36, 1.0, 0.4), mat);
      par.position.set(0, 8.7, sgn * 4.3);
      g.add(par);
    }
    for (const [px, pz] of [[-16, -3], [-16, 3], [16, -3], [16, 3]]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7, 1.6), mat);
      pil.position.set(px, 3.5, pz);
      g.add(pil);
    }
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(35, 0.16, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x29e7ff, toneMapped: false })
    );
    strip.position.set(0, 6.8, 4.45);
    g.add(strip);
    g.position.set(s.x, 0, s.z);
    g.rotation.y = Math.atan2(s.tx, s.tz);
    group.add(g);
  }

  function addArchBanners(group, samples, N, wallDist) {
    const c = U.canvas(1024, 128), g = c.getContext("2d");
    g.clearRect(0, 0, 1024, 128);
    g.font = '900 italic 92px "Segoe UI", Arial, sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "#29e7ff"; g.shadowBlur = 28;
    g.fillStyle = "#29e7ff";
    g.fillText("V I R A   ·   G E C E   Y A R I Ş I", 512, 66);
    g.shadowBlur = 8;
    g.fillStyle = "rgba(255,255,255,.92)";
    g.font = '900 italic 88px "Segoe UI", Arial, sans-serif';
    g.fillText("V I R A   ·   G E C E   Y A R I Ş I", 512, 66);
    const tex = U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1a1c26, roughness: 0.6, metalness: 0.6 });
    for (const t of [0.1, 0.58]) {
      const s = samples[Math.floor(t * N)];
      const gg = new THREE.Group();
      for (const sgn of [1, -1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 7.4, 6), poleMat);
        pole.position.set(sgn * (wallDist + 0.9), 3.7, 0);
        gg.add(pole);
      }
      const banner = new THREE.Mesh(new THREE.PlaneGeometry((wallDist + 0.6) * 2, 2.1), mat);
      banner.position.y = 6.3;
      gg.add(banner);
      gg.position.set(s.x, 0, s.z);
      gg.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(gg);
    }
  }

  function addPitBuilding(group, samples, N, halfWidth) {
    const s = samples[8];
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x1b1d29, roughness: 0.8, metalness: 0.2 });
    const bld = new THREE.Mesh(new THREE.BoxGeometry(48, 6.5, 11), mat);
    bld.position.y = 3.25;
    g.add(bld);
    const doorMat = new THREE.MeshBasicMaterial({ color: 0xffe0b0, toneMapped: false });
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.4), doorMat);
      d.position.set(-18.5 + i * 7.4, 1.8, 5.56);
      g.add(d);
    }
    const roofStrip = new THREE.Mesh(new THREE.BoxGeometry(48, 0.22, 0.22), new THREE.MeshBasicMaterial({ color: 0xff2d78, toneMapped: false }));
    roofStrip.position.set(0, 6.6, 5.5);
    g.add(roofStrip);
    g.position.set(s.x - s.nx * (halfWidth + 10), 0, s.z - s.nz * (halfWidth + 10));
    g.rotation.y = Math.atan2(s.nx, s.nz);
    group.add(g);
  }

  function addEmbers(group, samples, N, rng) {
    const positions = [];
    for (let i = 0; i < 280; i++) {
      const s = samples[Math.floor(rng() * N)];
      const off = U.range(rng, -32, 32);
      positions.push(s.x + s.nx * off, U.range(rng, 0.5, 24), s.z + s.nz * off);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffb060, size: 0.55, transparent: true, opacity: 0.65,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    });
    group.add(new THREE.Points(geo, mat));
  }

  /* ------------------------------------------------------------
     Sky
     ------------------------------------------------------------ */
  function buildSky(theme) {
    const uniforms = {
      topColor: { value: new THREE.Color(theme === "harbor" ? 0x0b1030 : 0x120a2c) },
      midColor: { value: new THREE.Color(theme === "harbor" ? 0x2a2150 : 0x2a1245) },
      horizonColor: { value: new THREE.Color(theme === "harbor" ? 0xff6a2a : 0xff3d6e) },
      sunColor: { value: new THREE.Color(0xffd9a0) },
      sunDir: { value: new THREE.Vector3(-0.55, 0.12, -0.8).normalize() },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 topColor, midColor, horizonColor, sunColor, sunDir;
        varying vec3 vDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.08, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, h));
          col = mix(col, topColor, smoothstep(0.16, 0.6, h));
          // sun glow near horizon
          float sunAmt = pow(max(dot(d, normalize(sunDir)), 0.0), 9.0);
          col += sunColor * sunAmt * 0.9 * (1.0 - smoothstep(0.0, 0.4, h));
          float sunDisc = smoothstep(0.9985, 0.9995, dot(d, normalize(sunDir)));
          col += sunColor * sunDisc * 3.0;
          // stars
          vec3 sp = floor(d * 220.0);
          float st = hash(sp);
          float star = smoothstep(0.9965, 1.0, st) * smoothstep(0.05, 0.35, h);
          col += vec3(star) * 0.8;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), mat);
    sky.frustumCulled = false;
    return sky;
  }

  /* ------------------------------------------------------------
     Build
     ------------------------------------------------------------ */
  function build(scene, trackId, opts = {}) {
    const def = TRACKS[trackId] || TRACKS.liman;
    const rng = U.rng(def.seed);
    const HW = (def.halfWidth || HALF_WIDTH) * (opts.widthMul || 1);
    const theme = def.theme;
    const TH = Scenery.THEMES[theme];
    const group = new THREE.Group();
    scene.add(group);

    let pts = def.points.map((p) => new THREE.Vector3(p[0], 0, p[1]));
    if (opts.reverse) pts = pts.slice().reverse();

    const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.5);
    const approxLen = curve.getLength();
    const N = Math.round(approxLen / 2.2);
    const spaced = curve.getSpacedPoints(N); // N+1 points, last ~= first
    const samples = [];
    let dist = 0;
    for (let i = 0; i < N; i++) {
      const p = spaced[i];
      const pn = spaced[(i + 1) % N];
      const pp = spaced[(i - 1 + N) % N];
      const tx = pn.x - pp.x, tz = pn.z - pp.z;
      const tl = Math.hypot(tx, tz) || 1;
      const t = { x: tx / tl, z: tz / tl };
      const n = { x: -t.z, z: t.x }; // left normal
      const seg = Math.hypot(p.x - spaced[(i + 1) % N].x, p.z - spaced[(i + 1) % N].z);
      samples.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, nx: n.x, nz: n.z, dist, curve: 0 });
      dist += seg;
    }
    const length = dist;
    // curvature (radius at each sample)
    for (let i = 0; i < N; i++) {
      const a = samples[(i - 3 + N) % N], b = samples[i], c = samples[(i + 3) % N];
      const ang = Math.abs(U.wrapAngle(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x)));
      const ds = 6 * (length / N);
      samples[i].curve = ang / ds; // 1/radius
    }
    samples.forEach((s, i) => (s.dist = (i / N) * length));

    const wallDist = HW + SHOULDER_W + WALL_EXTRA;

    /* ---------------- road ribbons ---------------- */
    const asphaltTex = asphaltTexture();
    asphaltTex.repeat.set(1, 1);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTex, color: 0xffffff, roughness: 0.82, metalness: 0.18,
      envMapIntensity: 0.35,
    });

    const roadGeos = buildRibbon(samples, N, -HW, HW, 0, length / 20, 0.02, 1);
    const road = new THREE.Mesh(roadGeos, roadMat);
    road.receiveShadow = true;
    group.add(road);

    const curbTex = curbTexture();
    const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.9, metalness: 0.05 });
    curbTex.repeat.set(1, 1);
    const curbL = buildRibbon(samples, N, HW, HW + CURB_W, 0.02, length / 4, 0.05, 1);
    const curbR = buildRibbon(samples, N, -HW - CURB_W, -HW, 0.02, length / 4, 0.05, -1);
    const curbs = new THREE.Mesh(U.mergeGeometries([curbL, curbR]), curbMat);
    curbs.receiveShadow = true;
    group.add(curbs);

    const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x14151d, roughness: 0.95, metalness: 0.06 });
    const shL = buildRibbon(samples, N, HW + CURB_W, wallDist, 0.04, length / 10, 0.0, 1);
    const shR = buildRibbon(samples, N, -wallDist, -HW - CURB_W, 0.04, length / 10, 0.0, -1);
    group.add(new THREE.Mesh(U.mergeGeometries([shL, shR]), shoulderMat));

    /* ---------------- walls ---------------- */
    const wallTex = wallTexture(TH.wall.base);
    wallTex.repeat.set(length / 8, 1);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, metalness: 0.12 });
    const wallGeos = [];
    wallGeos.push(buildWall(samples, N, wallDist, 1.15, 1));
    wallGeos.push(buildWall(samples, N, -wallDist, 1.15, -1));
    const walls = new THREE.Mesh(U.mergeGeometries(wallGeos), wallMat);
    walls.receiveShadow = true;
    group.add(walls);

    // neon strip along wall top (emissive, warm)
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    stripMat.color.set(TH.wall.strip);
    const stripGeo = [];
    stripGeo.push(buildWallStrip(samples, N, wallDist, 1.16, 1));
    stripGeo.push(buildWallStrip(samples, N, -wallDist, 1.16, -1));
    const strips = new THREE.Mesh(U.mergeGeometries(stripGeo), stripMat);
    group.add(strips);

    /* ---------------- scenery ---------------- */
    const mask = Scenery.buildMask(samples, N, 300);
    const ground = Scenery.buildGround(group, mask, theme, TH.sky.dir);
    const ctx = {
      group, samples, N, length, hw: HW, wallDist, rng, theme, def, mask, ground,
      lowQuality: !!opts.lowQuality, hazardLevel: opts.hazards || 0, updaters: [],
    };
    if (theme === "city" || theme === "harbor") addBuildings(group, samples, N, wallDist, def, rng, ctx);
    addLamps(group, samples, N, HW, rng);
    addStartGantry(group, samples, N, HW, def);
    if (theme === "harbor") addHarborProps(group, samples, N, wallDist, rng);
    else if (theme === "city") addCityProps(group, samples, N, wallDist, rng);
    if (theme === "city" || theme === "harbor") addSkyline(group, samples, N, rng, theme);
    if (theme === "city") { addOverpass(group, samples, N, 0.22); addOverpass(group, samples, N, 0.68); }
    addArchBanners(group, samples, N, wallDist);
    addPitBuilding(group, samples, N, HW);
    if (theme === "city" || theme === "harbor") addEmbers(group, samples, N, rng);
    const hazards = Scenery.dress(ctx);
    addBillboards(group, samples, N, wallDist, rng);

    /* ---------------- sky ---------------- */
    const sky = Scenery.buildSky(theme);
    group.add(sky);

/* ---------------- minimap ---------------- */
    const xs = samples.map((s) => s.x), zs = samples.map((s) => s.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const span = Math.max(maxX - minX, maxZ - minZ) || 1;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const minimap = {
      points: samples.map((s) => ({ x: (s.x - cx) / span, y: (s.z - cz) / span })),
    };

    /* ---------------- helpers ---------------- */
    const nearest = (x, z, hint) => {
      let bestI = -1, bestD = Infinity;
      const scan = (i) => {
        const s = samples[((i % N) + N) % N];
        const dx = x - s.x, dz = z - s.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; bestI = ((i % N) + N) % N; }
      };
      if (hint === undefined || hint < 0) {
        for (let i = 0; i < N; i += 3) scan(i);
        for (let i = bestI - 3; i <= bestI + 3; i++) scan(i);
      } else {
        const W = 30;
        for (let i = hint - W; i <= hint + W; i++) scan(i);
        if (bestD > 220 * 220) { // lost: full scan
          for (let i = 0; i < N; i += 2) scan(i);
        }
      }
      const s = samples[bestI];
      const lateral = (x - s.x) * s.nx + (z - s.z) * s.nz;
      return { i: bestI, t: bestI / N, lateral, sample: s, dist: Math.sqrt(bestD) };
    };

    const sampleAt = (t) => {
      t = ((t % 1) + 1) % 1;
      const fi = t * N;
      const i0 = Math.floor(fi) % N, i1 = (i0 + 1) % N, f = fi - Math.floor(fi);
      const a = samples[i0], b = samples[i1];
      return {
        x: U.lerp(a.x, b.x, f), z: U.lerp(a.z, b.z, f),
        tx: U.lerp(a.tx, b.tx, f), tz: U.lerp(a.tz, b.tz, f),
        nx: U.lerp(a.nx, b.nx, f), nz: U.lerp(a.nz, b.nz, f),
        curve: a.curve,
      };
    };

    return {
      id: trackId, name: def.name, sub: def.sub, theme: def.theme,
      group, samples, N, length, halfWidth: HW, wallDist,
      nearest, sampleAt, minimap, sky,
      fog: TH.fog, light: TH.light, sunDir: TH.sky.dir, zones: hazards.zones, obstacles: hazards.obstacles,
      zoneAt: (i, lateral) => {
        for (const z of hazards.zones) {
          if (i >= z.i0 && i <= z.i1 && Math.abs(lateral - z.c) < z.hw) return z.type;
        }
        return null;
      },
      collideObstacles: (car) => collideObstacles(hazards, car, samples),
      update: (t, dt) => {
        Scenery.U.uTime.value = t;
        if (hazards.padTex) hazards.padTex.offset.y -= dt * 1.6;
        for (const f of ctx.updaters) f(t, dt);
      },
      startPoint: sampleAt(0),
    };
  }

  /* ------------------------------------------------------------
     Geometry helpers
     ------------------------------------------------------------ */
  function buildRibbon(samples, N, u0, u1, y, vScale, lift, side) {
    const pos = [], nor = [], uv = [];
    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const x0 = s.x + s.nx * u0, z0 = s.z + s.nz * u0;
      const x1 = s.x + s.nx * u1, z1 = s.z + s.nz * u1;
      pos.push(x0, y + lift, z0, x1, y + lift, z1);
      nor.push(0, 1, 0, 0, 1, 0);
      const v = (i / N) * vScale;
      uv.push(0, v, 1, v);
    }
    const idx = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (side > 0) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const nonIndexed = g.toNonIndexed();
    return nonIndexed;
  }

  function buildWall(samples, N, off, height, side) {
    const pos = [], nor = [], uv = [];
    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const x = s.x + s.nx * off, z = s.z + s.nz * off;
      pos.push(x, 0, z, x, height, z);
      const n = side > 0 ? [-s.nx, 0, -s.nz] : [s.nx, 0, s.nz];
      nor.push(n[0], n[1], n[2], n[0], n[1], n[2]);
      const v = (i / N) * 1;
      uv.push(v, 0, v, 1);
    }
    const idx = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (side > 0) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g.toNonIndexed();
  }

  function buildWallStrip(samples, N, off, y, side) {
    const pos = [], nor = [], uv = [];
    const h = 0.08;
    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const x = s.x + s.nx * off, z = s.z + s.nz * off;
      pos.push(x, y, z, x, y + h, z);
      const n = side > 0 ? [-s.nx, 0, -s.nz] : [s.nx, 0, s.nz];
      nor.push(n[0], n[1], n[2], n[0], n[1], n[2]);
      uv.push(0, 0, 1, 0);
    }
    const idx = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (side > 0) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g.toNonIndexed();
  }

  function extendShoulder(samples, N, wallDist, width, y, group) {
    const pos = [], nor = [], uv = [];
    const add = (off0, off1, side) => {
      for (let i = 0; i <= N; i++) {
        const s = samples[i % N];
        const x0 = s.x + s.nx * off0, z0 = s.z + s.nz * off0;
        const x1 = s.x + s.nx * off1, z1 = s.z + s.nz * off1;
        pos.push(x0, y, z0, x1, y, z1);
        nor.push(0, 1, 0, 0, 1, 0);
        uv.push(0, 0, 1, 0);
      }
      const base = pos.length / 3 - (N + 1) * 2;
      for (let i = 0; i < N; i++) {
        const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
        if (side > 0) idxPush(a, c, b, b, c, d); else idxPush(a, b, c, b, d, c);
      }
    };
    const idxArr = [];
    const idxPush = (...v) => idxArr.push(...v);
    add(wallDist, wallDist + width, 1);
    add(-wallDist - width, -wallDist, -1);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idxArr);
    const mat = new THREE.MeshStandardMaterial({ color: 0x0c0d14, roughness: 1, metalness: 0, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  /* ------------------------------------------------------------
     Buildings (merged per material)
     ------------------------------------------------------------ */
  function addBuildings(group, samples, N, wallDist, def, rng, ctx) {
    const city = def.theme === "city";
    const palettes = city
      ? [["#151826", 0.34, 11], ["#1a1424", 0.3, 22], ["#101a22", 0.28, 33]]
      : [["#161420", 0.3, 44], ["#1a1612", 0.26, 55], ["#12161f", 0.32, 66]];
    const materials = palettes.map(([base, lit, seed]) => {
      const tex = facadeTexture(base, lit, seed);
      return new THREE.MeshStandardMaterial({
        map: tex, emissiveMap: tex, emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.55, roughness: 0.92, metalness: 0.05,
        color: 0xffffff,
      });
    });
    // collections of raw geometry per material
    const posArr = materials.map(() => []);
    const norArr = materials.map(() => []);
    const uvArr = materials.map(() => []);

    const placed = [];
    const antGeos = [], beaconPos = [];
    const step = 14;
    const minGap = 14;

    const farEnough = (x, z, radius) => {
      for (let i = 0; i < N; i += 4) {
        const s = samples[i];
        const d = Math.hypot(x - s.x, z - s.z);
        if (d < radius) return false;
      }
      return true;
    };
    const noOverlap = (x, z, r) => {
      for (const p of placed) if (Math.hypot(x - p.x, z - p.z) < r + p.r + minGap) return false;
      return true;
    };

    const addBox = (mi, w, h, d, x, y, z, rotY) => {
      // 4 sides + top, uvs scaled to world metres
      const cos = Math.cos(rotY), sin = Math.sin(rotY);
      const corner = (lx, lz) => [x + lx * cos - lz * sin, z + lx * sin + lz * cos];
      const hw = w / 2, hd = d / 2;
      const faces = [
        { a: [-hw, hd], b: [hw, hd], n: [0, 1], len: w },   // +z
        { a: [hw, hd], b: [hw, -hd], n: [1, 0], len: d },   // +x
        { a: [hw, -hd], b: [-hw, -hd], n: [0, -1], len: w },// -z
        { a: [-hw, -hd], b: [-hw, hd], n: [-1, 0], len: d },// -x
      ];
      const P = posArr[mi], NO = norArr[mi], UVa = uvArr[mi];
      const pushV = (px, py, pz, nx, ny, nz, u, v) => {
        P.push(px, py, pz); NO.push(nx, ny, nz); UVa.push(u, v);
      };
      for (const f of faces) {
        const [ax, az] = corner(f.a[0], f.a[1]);
        const [bx, bz] = corner(f.b[0], f.b[1]);
        const nx = f.n[0] * cos - f.n[1] * sin;
        const nz = f.n[0] * sin + f.n[1] * cos;
        const uRep = Math.max(1, Math.round(f.len / 16));
        const vRep = Math.max(1, Math.round(h / 30));
        // two triangles
        pushV(ax, y, az, nx, 0, nz, 0, 0);
        pushV(ax, y + h, az, nx, 0, nz, 0, vRep);
        pushV(bx, y, bz, nx, 0, nz, uRep, 0);
        pushV(bx, y, bz, nx, 0, nz, uRep, 0);
        pushV(ax, y + h, az, nx, 0, nz, 0, vRep);
        pushV(bx, y + h, bz, nx, 0, nz, uRep, vRep);
      }
      // roof is skipped: the camera never rises above the buildings
    };

    for (let i = 0; i < N; i += step) {
      const s = samples[i];
      for (const side of [1, -1]) {
        if (rng() < 0.3) continue;
        const off = wallDist + U.range(rng, 12, 46);
        const x = s.x + s.nx * off * side;
        const z = s.z + s.nz * off * side;
        const w = U.range(rng, 10, city ? 26 : 20);
        const d = U.range(rng, 10, city ? 26 : 20);
        const h = city ? U.range(rng, 20, 95) : U.range(rng, 12, 55);
        const r = Math.hypot(w, d) / 2;
        if (!farEnough(x, z, wallDist + 6 + r)) continue;
        if (!noOverlap(x, z, r)) continue;
        placed.push({ x, z, r });
        const mi = Math.floor(rng() * materials.length);
        const rotY = Math.atan2(s.nz * side, s.nx * side) + (rng() - 0.5) * 0.3;
        addBox(mi, w, h, d, x, 0, z, rotY);
        if (rng() < 0.55) {
          const th = U.range(rng, 6, 18);
          addBox(mi, w * 0.62, th, d * 0.62, x, h, z, rotY);
          if (rng() < 0.65) {
            const ah = U.range(rng, 8, 20);
            const ag = new THREE.CylinderGeometry(0.16, 0.3, ah, 5); ag.translate(x, h + th + ah / 2, z);
            antGeos.push(ag); beaconPos.push(x, h + th + ah, z);
          }
        }
      }
    }

    const geos = materials.map((m, mi) => {
      if (!posArr[mi].length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(posArr[mi], 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(norArr[mi], 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uvArr[mi], 2));
      const mesh = new THREE.Mesh(g, m);
      mesh.castShadow = false; mesh.receiveShadow = false;
      group.add(mesh);
      return mesh;
    });

    // neon signs on buildings, facing the track
    const neonWords = city
      ? ["VIRA", "NITRO", "GECE", "TURBO", "HIZ", "NEON"]
      : ["LİMAN", "VIRA", "RİHTIM", "GECE", "HIZ", "SÖKAK"];
    const neonColors = ["#ff3d6e", "#29e7ff", "#ffb020", "#b44dff", "#3dffa8"];
    let signCount = 0;
    const seen = placed.filter(() => rng() < 0.34).slice(0, city ? 12 : 8);
    for (const b of seen) {
      // find nearest sample to face the sign toward the road
      let best = 0, bd = Infinity;
      for (let i = 0; i < N; i += 6) {
        const s = samples[i]; const d = Math.hypot(b.x - s.x, b.z - s.z);
        if (d < bd) { bd = d; best = i; }
      }
      const s = samples[best];
      const dirX = s.x - b.x, dirZ = s.z - b.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      const yaw = Math.atan2(dirX / len, dirZ / len);
      const word = neonWords[signCount % neonWords.length];
      const color = neonColors[signCount % neonColors.length];
      signCount++;
      const tex = neonTexture(word, color, { size: 84 });
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.4), mat);
      sign.position.set(b.x + (dirX / len) * (b.r + 0.5), U.range(rng, 8, 22), b.z + (dirZ / len) * (b.r + 0.5));
      sign.rotation.y = yaw;
      group.add(sign);
    }

    if (antGeos.length) group.add(new THREE.Mesh(U.mergeGeometries(antGeos), new THREE.MeshStandardMaterial({ color: 0x20232e, roughness: 0.6, metalness: 0.6 })));
    Scenery.glowPoints(group, beaconPos, 0xff3030, 9, true);
    return placed;
  }

  /* ------------------------------------------------------------
     Street lamps + light pools
     ------------------------------------------------------------ */
  function addLamps(group, samples, N, halfWidth, rng) {
    const glowTex = glowTexture();
    const poolTex = poolTexture();
    const lampPositions = [];
    const step = 16; // every ~35 m
    for (let i = 0; i < N; i += step) {
      const s = samples[i];
      const side = ((i / step) | 0) % 2 === 0 ? 1 : -1;
      const off = halfWidth + 2.0;
      lampPositions.push({
        x: s.x + s.nx * off * side, z: s.z + s.nz * off * side,
        nx: s.nx * side, nz: s.nz * side,
      });
    }

    // poles (merged) + emissive heads
    const poleGeo = [];
    const headGeo = [];
    const poolGeo = [];
    const poolPos = [], poolNor = [], poolUv = [];
    const glowPos = [];
    const m = new THREE.Matrix4();
    for (const l of lampPositions) {
      const h = 7;
      const pole = new THREE.CylinderGeometry(0.09, 0.13, h, 5);
      m.makeTranslation(l.x, h / 2, l.z);
      poleGeo.push(U.applyMatrix(pole, m));
      const head = new THREE.BoxGeometry(1.0, 0.16, 0.34);
      m.makeTranslation(l.x - l.nx * 0.6, h - 0.1, l.z - l.nz * 0.6);
      headGeo.push(U.applyMatrix(head, m));
      glowPos.push(l.x - l.nx * 0.6, h - 0.15, l.z - l.nz * 0.6);
      // ground light pool quad
      const r = 7.5;
      const px = l.x - l.nx * 0.6, pz = l.z - l.nz * 0.6;
      const v0 = poolPos.length / 3;
      poolPos.push(px - r, 0.05, pz - r, px + r, 0.05, pz - r, px + r, 0.05, pz + r, px - r, 0.05, pz + r);
      poolNor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      poolUv.push(0, 0, 1, 0, 1, 1, 0, 1);
      poolGeo.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    }
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1d26, roughness: 0.6, metalness: 0.7 });
    group.add(new THREE.Mesh(U.mergeGeometries(poleGeo), poleMat));
    const headMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
    group.add(new THREE.Mesh(U.mergeGeometries(headGeo), headMat));

    const poolG = new THREE.BufferGeometry();
    poolG.setAttribute("position", new THREE.Float32BufferAttribute(poolPos, 3));
    poolG.setAttribute("normal", new THREE.Float32BufferAttribute(poolNor, 3));
    poolG.setAttribute("uv", new THREE.Float32BufferAttribute(poolUv, 2));
    poolG.setIndex(poolGeo);
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    });
    const pools = new THREE.Mesh(poolG, poolMat);
    pools.renderOrder = 2;
    group.add(pools);

    // glow points
    const gG = new THREE.BufferGeometry();
    gG.setAttribute("position", new THREE.Float32BufferAttribute(glowPos, 3));
    const gM = new THREE.PointsMaterial({
      map: glowTex, color: 0xffc98a, size: 5.5, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    });
    group.add(new THREE.Points(gG, gM));
  }

  /* ------------------------------------------------------------
     Start gantry
     ------------------------------------------------------------ */
  function addStartGantry(group, samples, N, halfWidth) {
    const HALF_WIDTH = halfWidth;
    const s = samples[0];
    const span = halfWidth + 2.5;
    const g = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1a1c28, roughness: 0.5, metalness: 0.7 });
    const pillar = new THREE.BoxGeometry(0.6, 7.5, 0.6);
    const p1 = new THREE.Mesh(pillar, pillarMat); p1.position.set(span, 3.75, 0);
    const p2 = new THREE.Mesh(pillar, pillarMat); p2.position.set(-span, 3.75, 0);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 0.6, 0.7, 0.7), pillarMat);
    beam.position.set(0, 7.2, 0);
    g.add(p1, p2, beam);
    const bannerTex = gantryTexture();
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(span * 2 - 1, 2.4),
      new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide, toneMapped: false })
    );
    banner.position.set(0, 5.7, 0.15);
    g.add(banner);
    // start lights
    const lights = [];
    const lightGeo = new THREE.SphereGeometry(0.24, 10, 8);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x2a0a0a, toneMapped: false });
      const l = new THREE.Mesh(lightGeo, mat);
      l.position.set((i - 1) * 1.6, 4.2, 0.2);
      g.add(l);
      lights.push(mat);
    }
    g.position.set(s.x, 0, s.z);
    g.rotation.y = Math.atan2(-s.tx, -s.tz);
    group.add(g);
    group.userData.startLights = lights;

    // checkered start strip on the road
    const cc = U.canvas(160, 20), cg = cc.getContext("2d");
    for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
      cg.fillStyle = (x + y) % 2 ? "#e8e8ee" : "#101018";
      cg.fillRect(x * 10, y * 10, 10, 10);
    }
    const stripTex = U.texFromCanvas(cc, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const startStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF_WIDTH * 2, 2.2),
      new THREE.MeshStandardMaterial({ map: stripTex, roughness: 0.7, metalness: 0.1 })
    );
    startStrip.rotation.x = -Math.PI / 2;
    startStrip.rotation.z = Math.atan2(s.tx, s.tz);
    startStrip.position.set(s.x, 0.035, s.z);
    group.add(startStrip);
  }

  /* ------------------------------------------------------------
     Grandstand
     ------------------------------------------------------------ */
  function addGrandstand(group, samples, N, halfWidth) {
    const s = samples[12];
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x191b26, roughness: 0.8, metalness: 0.3 });
    for (let i = 0; i < 4; i++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(30, 0.9 + i * 0.9, 2.4), mat);
      tier.position.set(0, (0.9 + i * 0.9) / 2, i * 2.4);
      g.add(tier);
    }
    // crowd dots
    const crowdC = U.canvas(256, 64), cg = crowdC.getContext("2d");
    cg.fillStyle = "#101018"; cg.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 700; i++) {
      cg.fillStyle = `hsla(${Math.random() * 360},60%,${40 + Math.random() * 30}%,${0.5 + Math.random() * 0.5})`;
      cg.fillRect(Math.random() * 256, Math.random() * 64, 2, 3);
    }
    const crowdTex = U.texFromCanvas(crowdC);
    crowdTex.repeat.set(4, 1);
    const crowd = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 7),
      new THREE.MeshBasicMaterial({ map: crowdTex, toneMapped: false })
    );
    crowd.position.set(0, 4.2, 5.6);
    crowd.rotation.y = Math.PI;
    g.add(crowd);
    // roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(31, 0.4, 11), mat);
    roof.position.set(0, 8.4, 3);
    g.add(roof);
    g.position.set(s.x + s.nx * (halfWidth + 7), 0, s.z + s.nz * (halfWidth + 7));
    g.rotation.y = Math.atan2(-s.nx, -s.nz);
    group.add(g);
  }

  /* ------------------------------------------------------------
     Billboards
     ------------------------------------------------------------ */
  function addBillboards(group, samples, N, wallDist, rng) {
    const c = U.canvas(512, 256), g = c.getContext("2d");
    const grd = g.createLinearGradient(0, 0, 512, 256);
    grd.addColorStop(0, "#1a0b33"); grd.addColorStop(0.55, "#3d0f45"); grd.addColorStop(1, "#7a1646");
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "rgba(255,255,255,.08)";
    for (let i = -4; i < 12; i++) {
      g.beginPath(); g.moveTo(i * 64, 256); g.lineTo(i * 64 + 128, 0); g.stroke();
    }
    g.font = '900 italic 96px "Segoe UI", Arial, sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "#ff2d78"; g.shadowBlur = 30;
    g.fillStyle = "#fff";
    g.fillText("VIRA", 256, 116);
    g.font = '700 30px "Segoe UI", Arial, sans-serif';
    g.shadowBlur = 12;
    g.fillStyle = "#ffd9a0";
    g.fillText("GECE YARIŞI", 256, 190);
    const tex = U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });

    const spots = [0.18, 0.47, 0.72];
    for (const t of spots) {
      const idx = Math.floor(t * N);
      const s = samples[idx];
      const side = rng() < 0.5 ? 1 : -1;
      const off = wallDist + 6;
      const bb = new THREE.Group();
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), mat);
      panel.position.y = 8;
      const postMat = new THREE.MeshStandardMaterial({ color: 0x14151c, roughness: 0.7 });
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6, 6), postMat);
      post.position.y = 3;
      bb.add(panel, post);
      bb.position.set(s.x + s.nx * off * side, 0, s.z + s.nz * off * side);
      bb.rotation.y = Math.atan2(-s.nx * side, -s.nz * side);
      group.add(bb);
    }
  }

  /* ------------------------------------------------------------
     Harbor props: cranes + containers
     ------------------------------------------------------------ */
  function addHarborProps(group, samples, N, wallDist, rng) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x1c2230, roughness: 0.6, metalness: 0.6 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3d3d, toneMapped: false });

    for (const t of [0.3, 0.62]) {
      const s = samples[Math.floor(t * N)];
      const side = 1;
      const g = new THREE.Group();
      const leg = new THREE.BoxGeometry(1, 26, 1);
      for (const [x, z] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) {
        const l = new THREE.Mesh(leg, metal); l.position.set(x, 13, z); g.add(l);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 5), metal); top.position.y = 26; g.add(top);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(22, 1, 2), metal); beam.position.set(4, 22, 0); g.add(beam);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), beaconMat);
      beacon.position.set(0, 27, 0); g.add(beacon);
      g.position.set(s.x + s.nx * (wallDist + 30) * side, 0, s.z + s.nz * (wallDist + 30) * side);
      g.rotation.y = Math.atan2(s.tx, s.tz);
      group.add(g);
    }

    // container stacks
    const colors = [0x1d5fa8, 0xa8481d, 0x1d7a4a, 0x7a1d5a, 0x8a8a1d];
    const containerGeos = colors.map(() => []);
    for (const t of [0.52, 0.56, 0.6]) {
      const s = samples[Math.floor(t * N)];
      for (let i = 0; i < 8; i++) {
        const side = rng() < 0.7 ? -1 : 1;
        const off = wallDist + U.range(rng, 8, 22);
        const x = s.x + s.nx * off * side + U.range(rng, -8, 8);
        const z = s.z + s.nz * off * side + U.range(rng, -8, 8);
        const ci = Math.floor(rng() * colors.length);
        const geo = new THREE.BoxGeometry(6, 2.6, 2.5);
        const m = new THREE.Matrix4();
        m.makeRotationY(rng() < 0.5 ? 0 : Math.PI / 2);
        m.setPosition(x, 1.3 + Math.floor(rng() * 2) * 2.6, z);
        containerGeos[ci].push(U.applyMatrix(geo, m));
      }
    }
    containerGeos.forEach((geos, i) => {
      if (!geos.length) return;
      const mat = new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.7, metalness: 0.4 });
      group.add(new THREE.Mesh(U.mergeGeometries(geos), mat));
    });
  }

  /* ------------------------------------------------------------
     City props: extra neon towers + traffic cones
     ------------------------------------------------------------ */
  function addCityProps(group, samples, N, wallDist, rng) {
    const coneGeo = [];
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff5a1a, roughness: 0.6, emissive: 0x883300, emissiveIntensity: 0.6 });
    for (let i = 0; i < N; i += 40) {
      const s = samples[i];
      const side = rng() < 0.5 ? 1 : -1;
      for (let k = 0; k < 3; k++) {
        const off = wallDist - 1.2 - k * 1.2;
        const m = new THREE.Matrix4();
        m.setPosition(s.x + s.nx * off * side, 0.35, s.z + s.nz * off * side);
        coneGeo.push(U.applyMatrix(new THREE.ConeGeometry(0.22, 0.7, 6), m));
      }
    }
    group.add(new THREE.Mesh(U.mergeGeometries(coneGeo), coneMat));

    // floating holographic rings as skyline landmarks
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x29e7ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, toneMapped: false });
    for (const t of [0.25, 0.7]) {
      const s = samples[Math.floor(t * N)];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(10, 0.35, 6, 40), ringMat);
      ring.position.set(s.x + s.nx * (wallDist + 34), 38, s.z + s.nz * (wallDist + 34));
      ring.rotation.x = Math.PI / 2.4;
      group.add(ring);
    }
  }

  function collideObstacles(hz, car, samples) {
    const obs = hz.obstacles;
    if (!obs.length) return null;
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const cx = car.x + fx * 0.9, cz = car.z + fz * 0.9;
    for (const o of obs) {
      if (o.hit && !o.soft) { /* sert engel: tekrar çarpabilir */ }
      if (o.hit && o.soft) continue;
      const dx = cx - o.x, dz = cz - o.z;
      if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue;
      const min = o.r + 1.0;
      const d2 = dx * dx + dz * dz;
      if (d2 > min * min) continue;
      const d = Math.sqrt(d2) || 0.01;
      const nx = dx / d, nz = dz / d;
      if (o.soft) {
        o.hit = true;
        const mesh = hz.coneMesh;
        if (mesh) {
          const m = new THREE.Matrix4();
          const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, o.ry, Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1)));
          m.compose(new THREE.Vector3(o.x - nx * 2.2, 0.28, o.z - nz * 2.2), q, new THREE.Vector3(1, 1, 1));
          mesh.setMatrixAt(o.idx, m); mesh.instanceMatrix.needsUpdate = true;
        }
        car.speed *= 0.95;
        return { soft: true, impact: 4, x: o.x, z: o.z, nx, nz };
      }
      car.x += nx * (min - d); car.z += nz * (min - d);
      const impact = Math.max(4, car.speed * 0.5);
      car.speed *= 0.55;
      car.latVel = U.clamp(car.latVel + nx * 4, -8, 8);
      return { soft: false, impact, x: o.x, z: o.z, nx, nz };
    }
    return null;
  }

  window.Track = { build, TRACKS, HALF_WIDTH };
})();
