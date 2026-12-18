/* ============================================================
   VIRA · scenery core  (ground, water, sky, mountains, helpers)
   Her tema (liman, şehir, orman, okyanus, çöl) bu çekirdeği kullanır.
   ============================================================ */
(function () {
  "use strict";

  const S = {};
  // ortak zaman / coşku uniform'ları (animasyonlu seyirci, dalga, vb.)
  S.U = { uTime: { value: 0 }, uCheer: { value: 0.7 } };
  window.Scenery = S;

  const tmpObj = new THREE.Object3D();
  S.dummy = tmpObj;

  /* ------------------------------------------------------------
     Tema paletleri
     ------------------------------------------------------------ */
  S.THEMES = {
    harbor: {
      sky: { top: 0x0b1030, mid: 0x2a2150, hor: 0xff6a2a, sun: 0xffd9a0, dir: [-0.55, 0.12, -0.8], disc: 0.9995, clouds: 0.35, cloudCol: 0x4a2a55, stars: 1 },
      fog: { color: 0x1c1230, density: 0.0042 },
      light: { hemiSky: 0x4a5a99, hemiGround: 0x1a0f18, hemiInt: 0.85, amb: 0x2a2440, ambInt: 0.5, sun: 0xff8a4a, sunInt: 1.5 },
      ground: { landA: 0x14131c, landB: 0x1d1b27, sand: 0x3a2f2c, near: 0x17161e, water: true, shore: 100, shallow: 0x2c3f66, deep: 0x0a1230, scale: 0.05 },
      wall: { base: "#565a66", strip: 0xff7a30 },
    },
    city: {
      sky: { top: 0x120a2c, mid: 0x2a1245, hor: 0xff3d6e, sun: 0xffd9a0, dir: [-0.55, 0.12, -0.8], disc: 0.9995, clouds: 0.25, cloudCol: 0x4b1f5a, stars: 1 },
      fog: { color: 0x1a0e2a, density: 0.0042 },
      light: { hemiSky: 0x4a5a99, hemiGround: 0x1a0f18, hemiInt: 0.85, amb: 0x2a2440, ambInt: 0.5, sun: 0xff8a4a, sunInt: 1.5 },
      ground: { landA: 0x0d0c14, landB: 0x15131f, sand: 0x1a1824, near: 0x100f17, water: false, shore: 9999, scale: 0.04 },
      wall: { base: "#565a66", strip: 0xb44dff },
    },
    forest: {
      sky: { top: 0x040a1c, mid: 0x0d2340, hor: 0x2f6a8c, sun: 0xdcebff, dir: [0.35, 0.34, -0.85], disc: 0.9990, clouds: 0.55, cloudCol: 0x12304c, stars: 1.5 },
      fog: { color: 0x0e2133, density: 0.0072 },
      light: { hemiSky: 0x5b86c8, hemiGround: 0x14281a, hemiInt: 1.05, amb: 0x1d3050, ambInt: 0.7, sun: 0x9fc0ff, sunInt: 1.25 },
      ground: { landA: 0x0b1d10, landB: 0x143019, sand: 0x2b2a1b, near: 0x231d14, water: false, shore: 9999, scale: 0.06 },
      wall: { base: "#6b4a2c", strip: 0x3dffa8 },
    },
    ocean: {
      sky: { top: 0x0e1c46, mid: 0x6b3a7a, hor: 0xff8c4d, sun: 0xffe0a8, dir: [-0.3, 0.075, -0.95], disc: 0.9993, clouds: 0.85, cloudCol: 0xffa07a, stars: 0.6 },
      fog: { color: 0x7a4658, density: 0.0030 },
      light: { hemiSky: 0xffb48a, hemiGround: 0x2a3f60, hemiInt: 1.0, amb: 0x503050, ambInt: 0.55, sun: 0xffa060, sunInt: 1.9 },
      ground: { landA: 0x3a3a2a, landB: 0x4c4a35, sand: 0x8c7a5c, near: 0x504638, water: true, shore: 118, shallow: 0x2fa0a8, deep: 0x0b2f5c, scale: 0.05 },
      wall: { base: "#c9ccd6", strip: 0x29e7ff },
    },
    desert: {
      sky: { top: 0x16103a, mid: 0xa8465a, hor: 0xffa850, sun: 0xffe2b0, dir: [0.5, 0.09, -0.86], disc: 0.9994, clouds: 0.35, cloudCol: 0xff9a60, stars: 0.7 },
      fog: { color: 0x8a4a3c, density: 0.0030 },
      light: { hemiSky: 0xffa468, hemiGround: 0x5a3020, hemiInt: 1.0, amb: 0x5a3040, ambInt: 0.6, sun: 0xffa050, sunInt: 1.9 },
      ground: { landA: 0x8a5a36, landB: 0xa87440, sand: 0xc08a4c, near: 0x6a4630, water: false, shore: 9999, scale: 0.035 },
      wall: { base: "#a85a3a", strip: 0xffc04d },
    },
  };

  /* ------------------------------------------------------------
     Mesafe maskesi: her noktanın pistin en yakın noktasına uzaklığı.
     Hem yer/deniz gölgelendiricisi hem de yerleşim kontrolleri için.
     ------------------------------------------------------------ */
  S.buildMask = function (samples, N, maxD) {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < N; i++) {
      const s = samples[i];
      if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x;
      if (s.z < minZ) minZ = s.z; if (s.z > maxZ) maxZ = s.z;
    }
    const span = Math.max(maxX - minX, maxZ - minZ) + maxD * 2;
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const x0 = cx - span / 2, z0 = cz - span / 2;
    const R = 144;
    const cell = span / R;
    const data = new Uint8Array(R * R * 4);
    const sx = [], sz = [];
    for (let i = 0; i < N; i += 2) { sx.push(samples[i].x); sz.push(samples[i].z); }
    const M = sx.length;
    for (let j = 0; j < R; j++) {
      const z = z0 + (j + 0.5) * cell;
      for (let i = 0; i < R; i++) {
        const x = x0 + (i + 0.5) * cell;
        let best = 1e18;
        for (let k = 0; k < M; k++) {
          const dx = x - sx[k], dz = z - sz[k];
          const d = dx * dx + dz * dz;
          if (d < best) best = d;
        }
        const d = Math.min(Math.sqrt(best) / maxD, 1);
        const o = (j * R + i) * 4;
        data[o] = Math.round(d * 255); data[o + 1] = 0; data[o + 2] = 0; data[o + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, R, R, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    const mask = {
      R, span, x0, z0, cell, maxD, tex, data, cx, cz,
      distAt(x, z) {
        const i = Math.max(0, Math.min(R - 1, Math.floor((x - x0) / cell)));
        const j = Math.max(0, Math.min(R - 1, Math.floor((z - z0) / cell)));
        return (data[(j * R + i) * 4] / 255) * maxD;
      },
    };
    return mask;
  };

  /* ------------------------------------------------------------
     Zemin + deniz gölgelendiricisi
     ------------------------------------------------------------ */
  const NOISE_GLSL = `
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float vnoise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h21(i), h21(i+vec2(1.0,0.0)), f.x), mix(h21(i+vec2(0.0,1.0)), h21(i+vec2(1.0,1.0)), f.x), f.y);
    }
    float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
  `;

  S.buildGround = function (group, mask, theme, sunDir) {
    const g = S.THEMES[theme].ground;
    const sky = S.THEMES[theme].sky;
    const c = (hex) => new THREE.Color(hex);
    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        tMask: { value: mask.tex },
        uBounds: { value: new THREE.Vector3(mask.x0, mask.z0, mask.span) },
        uMaxD: { value: mask.maxD },
        uShore: { value: g.shore },
        uWater: { value: g.water ? 1 : 0 },
        uScale: { value: g.scale },
        cLandA: { value: c(g.landA) }, cLandB: { value: c(g.landB) }, cSand: { value: c(g.sand) }, cNear: { value: c(g.near) },
        cShallow: { value: c(g.shallow || 0) }, cDeep: { value: c(g.deep || 0) }, cSky: { value: c(sky.hor) },
        uSunDir: { value: new THREE.Vector3().fromArray(sunDir).normalize() },
        uSunCol: { value: c(sky.sun) },
        uTime: S.U.uTime,
        uTheme: { value: theme === "forest" ? 1 : theme === "desert" ? 2 : theme === "ocean" ? 3 : theme === "harbor" ? 4 : 0 },
      },
    ]);
    const mat = new THREE.ShaderMaterial({
      uniforms, fog: true,
      polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3,
      vertexShader: `
        varying vec3 vW;
        #include <fog_pars_vertex>
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D tMask; uniform vec3 uBounds; uniform float uMaxD, uShore, uWater, uScale, uTime, uTheme;
        uniform vec3 cLandA, cLandB, cSand, cNear, cShallow, cDeep, cSky, uSunDir, uSunCol;
        varying vec3 vW;
        ${NOISE_GLSL}
        #include <fog_pars_fragment>
        void main(){
          vec2 uv = (vW.xz - uBounds.xy) / uBounds.z;
          float d = texture2D(tMask, uv).r * uMaxD;
          float n = fbm(vW.xz * 0.011);
          float shoreD = uShore + (n - 0.5) * uShore * 0.55;
          vec3 col;
          if (uWater > 0.5 && d > shoreD) {
            float depth = smoothstep(shoreD, shoreD + 90.0, d);
            vec3 base = mix(cShallow, cDeep, depth);
            vec2 p = vW.xz; float t = uTime;
            vec3 nrm = normalize(vec3(
              sin(p.x*0.21 + t*1.1)*0.10 + sin(p.x*0.07 + p.y*0.11 - t*0.6)*0.16 + sin(p.y*0.37 + t*1.7)*0.05,
              1.0,
              cos(p.y*0.17 + t*0.9)*0.10 + cos(p.x*0.09 - p.y*0.06 + t*0.7)*0.16 + cos(p.x*0.31 - t*1.5)*0.05));
            vec3 V = normalize(cameraPosition - vW);
            vec3 Rf = reflect(-V, nrm);
            float spec = pow(max(dot(Rf, normalize(uSunDir)), 0.0), 70.0);
            float glitter = pow(max(dot(Rf, normalize(uSunDir)), 0.0), 8.0) * (0.5 + 0.5*sin(p.x*1.7 + p.y*2.3 + t*3.0));
            float fres = pow(1.0 - max(dot(V, nrm), 0.0), 3.0);
            col = mix(base, cSky * 0.8, fres * 0.75) + uSunCol * (spec * 2.4 + glitter * 0.16);
            float foam = smoothstep(shoreD + 7.0, shoreD, d) * (0.55 + 0.45*sin(d*0.8 - t*2.0 + n*12.0));
            col += vec3(foam * 0.42);
          } else {
            float f1 = fbm(vW.xz * uScale);
            float f2 = vnoise(vW.xz * uScale * 9.0);
            vec3 land = mix(cLandA, cLandB, smoothstep(0.25, 0.75, f1));
            land *= 0.85 + 0.3 * f2;
            if (uTheme > 0.5 && uTheme < 1.5) {          // orman: yosun / yaprak lekeleri
              land = mix(land, land * vec3(1.5, 1.4, 0.8), smoothstep(0.55, 0.8, vnoise(vW.xz*0.09)) * 0.6);
            } else if (uTheme > 1.5 && uTheme < 2.5) {    // çöl: kum dalgaları
              float rip = 0.5 + 0.5 * sin(vW.x*0.35 + vW.z*0.22 + f1*9.0);
              land *= 0.9 + 0.2 * rip;
            }
            float beach = smoothstep(shoreD - 16.0, shoreD - 2.0, d) * uWater;
            land = mix(land, cSand * (0.85 + 0.3 * f2), beach);
            float nearR = 1.0 - smoothstep(10.0, 38.0, d);
            land = mix(land, cNear * (0.8 + 0.4 * f2), nearR * 0.85);
            col = land;
          }
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200, 1, 1), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(mask.cx, -0.08, mask.cz);
    mesh.frustumCulled = false;
    mesh.renderOrder = -2;
    group.add(mesh);
    return { mesh, shore: g.shore, water: !!g.water };
  };

  /* ------------------------------------------------------------
     Gökyüzü
     ------------------------------------------------------------ */
  S.buildSky = function (theme) {
    const p = S.THEMES[theme].sky;
    const uniforms = {
      topColor: { value: new THREE.Color(p.top) },
      midColor: { value: new THREE.Color(p.mid) },
      horizonColor: { value: new THREE.Color(p.hor) },
      sunColor: { value: new THREE.Color(p.sun) },
      cloudCol: { value: new THREE.Color(p.cloudCol) },
      sunDir: { value: new THREE.Vector3().fromArray(p.dir).normalize() },
      uDisc: { value: p.disc },
      uClouds: { value: p.clouds },
      uStars: { value: p.stars },
      uFlash: { value: 0 },
      uTime: S.U.uTime,
    };
    const mat = new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 topColor, midColor, horizonColor, sunColor, sunDir, cloudCol;
        uniform float uDisc, uClouds, uStars, uFlash, uTime;
        varying vec3 vDir;
        ${NOISE_GLSL}
        float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.08, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.22, h));
          col = mix(col, topColor, smoothstep(0.16, 0.6, h));
          float sd = max(dot(d, normalize(sunDir)), 0.0);
          float sunAmt = pow(sd, 9.0);
          col += sunColor * sunAmt * 0.9 * (1.0 - smoothstep(0.0, 0.4, h));
          // bulutlar
          if (d.y > 0.015) {
            vec2 cp = d.xz / (d.y + 0.22) * 1.5 + vec2(uTime * 0.012, 0.0);
            float cl = fbm(cp * 1.3);
            cl = smoothstep(0.48, 0.86, cl) * smoothstep(0.015, 0.22, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
            vec3 cc = cloudCol * (0.55 + 1.1 * pow(sd, 3.0)) + horizonColor * 0.25 * (1.0 - h);
            col = mix(col, cc, cl * uClouds * 0.75);
          }
          float sunDisc = smoothstep(uDisc - 0.0009, uDisc + 0.0003, sd);
          col += sunColor * sunDisc * 3.0;
          vec3 sp = floor(d * 230.0);
          float st = hash3(sp);
          float star = smoothstep(0.9965, 1.0, st) * smoothstep(0.05, 0.35, h);
          col += vec3(star) * 0.8 * uStars;
          col += vec3(0.55, 0.62, 0.9) * uFlash * (0.4 + 0.6 * smoothstep(0.0, 0.5, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 24, 16), mat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    return sky;
  };

  /* ------------------------------------------------------------
     Uzak dağ silüetleri (halka)
     ------------------------------------------------------------ */
  S.addMountains = function (group, cx, cz, opts) {
    const SEG = 120;
    const pos = [], col = [], idx = [];
    const top = new THREE.Color(opts.top), bot = new THREE.Color(opts.bottom);
    const rng = U.rng(opts.seed || 5);
    const ph = [rng() * 6, rng() * 6, rng() * 6, rng() * 6];
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const wob = Math.sin(a * 3 + ph[0]) * 0.5 + Math.sin(a * 7 + ph[1]) * 0.3 + Math.sin(a * 17 + ph[2]) * 0.18 + Math.sin(a * 41 + ph[3]) * 0.08;
      const mesa = opts.mesa ? Math.min(1, Math.max(0, wob * 2.2 + 0.4)) : null;
      let h = opts.minH + (opts.maxH - opts.minH) * Math.max(0, (wob + 0.7) / 1.5);
      if (mesa !== null) h = opts.minH + (opts.maxH - opts.minH) * (mesa > 0.55 ? 0.95 : mesa * 0.5);
      const R = opts.radius + Math.sin(a * 5 + ph[1]) * 30;
      const x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
      pos.push(x, -6, z, x, h, z);
      col.push(bot.r, bot.g, bot.b, top.r, top.g, top.b);
    }
    for (let i = 0; i < SEG; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = -5;
    group.add(m);
    return m;
  };

  /* ------------------------------------------------------------
     Yerleşim yardımcıları
     ------------------------------------------------------------ */
  // pist-merkez çizgisine en az `minD` uzakta ve (varsa) kıyıdan en az `shoreMargin` içeride mi?
  S.canPlace = function (ctx, x, z, minD) {
    const d = ctx.mask.distAt(x, z);
    if (d < minD) return false;
    if (ctx.ground.water && d > ctx.ground.shore * 0.78) return false;
    return true;
  };

  // pistin yanında rastgele bir yer seç: {x,z,s,side,off}
  S.randomSpot = function (ctx, rng, offMin, offMax, tries) {
    for (let k = 0; k < (tries || 12); k++) {
      const s = ctx.samples[Math.floor(rng() * ctx.N)];
      const side = rng() < 0.5 ? 1 : -1;
      const off = ctx.wallDist + offMin + rng() * (offMax - offMin);
      const x = s.x + s.nx * off * side + (rng() - 0.5) * 6;
      const z = s.z + s.nz * off * side + (rng() - 0.5) * 6;
      if (S.canPlace(ctx, x, z, ctx.wallDist + offMin * 0.7)) return { x, z, s, side, off };
    }
    return null;
  };

  // birleştirilmiş geometri üretimi (vertex color destekli)
  S.mergeColored = function (parts) {
    // parts: [{geo, color:THREE.Color|hex, matrix?}]
    let total = 0;
    const flat = parts.map((p) => {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      if (p.matrix) g.applyMatrix4(p.matrix);
      total += g.attributes.position.count;
      return { g, c: new THREE.Color(p.color) };
    });
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    let o = 0;
    for (const { g, c } of flat) {
      const n = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      for (let i = 0; i < n; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
      o += n;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    out.setAttribute("color", new THREE.BufferAttribute(col, 3));
    out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return out;
  };

  // instancing yardımcısı: listeden InstancedMesh üret
  // items: [{x,y,z,ry,sx,sy,sz,color?}]
  S.instanced = function (geo, mat, items, opts = {}) {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
    const d = tmpObj;
    const col = new THREE.Color();
    items.forEach((it, i) => {
      d.position.set(it.x, it.y || 0, it.z);
      d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      d.scale.set(it.sx || 1, it.sy || it.sx || 1, it.sz || it.sx || 1);
      d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      if (it.color !== undefined) { col.set(it.color); mesh.setColorAt(i, col); }
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (opts.cast) mesh.castShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  };

  // parlayan nokta sprite'ları (ışık küreleri)
  let glowTex = null;
  S.glowTexture = function () {
    if (glowTex) return glowTex;
    const c = U.canvas(128, 128), g = c.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.25, "rgba(255,240,210,.55)");
    grd.addColorStop(1, "rgba(255,200,150,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    glowTex = U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
    return glowTex;
  };

  S.glowPoints = function (group, positions, color, size, blink) {
    if (!positions.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const ph = new Float32Array(positions.length / 3);
    for (let i = 0; i < ph.length; i++) ph[i] = (i * 1.618) % 1;
    geo.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
    const mat = new THREE.PointsMaterial({
      map: S.glowTexture(), color, size, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    });
    if (blink) {
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = S.U.uTime;
        sh.vertexShader = sh.vertexShader
          .replace("void main() {", "attribute float aPh; uniform float uTime; varying float vB;\nvoid main() {")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n vB = step(0.5, fract(uTime * 0.9 + aPh));");
        sh.fragmentShader = sh.fragmentShader
          .replace("void main() {", "varying float vB;\nvoid main() {")
          .replace("#include <map_particle_fragment>", "#include <map_particle_fragment>\n diffuseColor.a *= (0.12 + 0.88 * vB);");
      };
      mat.customProgramCacheKey = () => "glowblink";
    }
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
    return pts;
  };

  // ortak dokular
  S.canvasTex = function (w, h, draw, opts) {
    const c = U.canvas(w, h), g = c.getContext("2d");
    draw(g, w, h);
    return U.texFromCanvas(c, opts || {});
  };
})();
