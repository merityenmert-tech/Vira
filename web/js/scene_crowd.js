/* ============================================================
   VIRA · seyirciler (tribünler, kenar kalabalığı, bayraklar, flaşlar, reklam panoları)
   ============================================================ */
(function () {
  "use strict";
  const S = window.Scenery;

  const SHIRTS = [0xff3d3d, 0x2f7bff, 0xffd34d, 0x29ff9c, 0xffffff, 0xff2d78, 0xb02dff, 0xff8a30, 0x29e7ff, 0x1a1a22, 0xe8e8f0, 0x9cff4a];
  const SKINS = [0xf1c8a4, 0xd9a47a, 0xb07850, 0x8a5a3a, 0x5e3b27, 0xe9b98f, 0xc58c63];

  let personGeos = null;
  function getPersonGeos() {
    if (personGeos) return personGeos;
    const parts = [];
    const m = new THREE.Matrix4();
    // gövde
    const torso = new THREE.BoxGeometry(0.46, 0.9, 0.3); torso.translate(0, 0.45, 0);
    parts.push(torso);
    // kollar (hafif havaya kalkık)
    for (const sg of [-1, 1]) {
      const arm = new THREE.BoxGeometry(0.13, 0.55, 0.13);
      m.makeRotationZ(sg * -0.45);
      arm.applyMatrix4(m);
      arm.translate(sg * 0.33, 0.78, 0);
      parts.push(arm);
    }
    const body = U.mergeGeometries(parts);
    const head = new THREE.IcosahedronGeometry(0.17, 0); head.translate(0, 1.08, 0);
    const headG = U.mergeGeometries([head]);
    personGeos = { body, head: headG };
    return personGeos;
  }

  function crowdMaterial() {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = S.U.uTime; sh.uniforms.uCheer = S.U.uCheer;
      sh.vertexShader = sh.vertexShader
        .replace("void main() {", "uniform float uTime; uniform float uCheer;\nvoid main() {")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 ip = instanceMatrix[3].xyz;
            float ph = fract(sin(dot(ip, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            float spd = 4.0 + ph * 5.0;
            float hop = max(0.0, sin(uTime * spd + ph * 40.0));
            float on = step(0.3, fract(ph * 7.31 + floor(uTime * 0.25 + ph * 5.0) * 0.37));
            transformed.y += hop * hop * 0.24 * uCheer * (0.3 + 0.7 * on);
            transformed.x += sin(uTime * 2.0 + ph * 30.0) * 0.035 * uCheer;
          #endif`);
    };
    m.customProgramCacheKey = () => "viraCrowd";
    return m;
  }

  /* kalabalık: items -> iki InstancedMesh (gövde + kafa) */
  function makeCrowd(group, people) {
    if (!people.length) return;
    const g = getPersonGeos();
    const bodyMat = crowdMaterial();
    const headMat = crowdMaterial();
    const body = new THREE.InstancedMesh(g.body, bodyMat, people.length);
    const head = new THREE.InstancedMesh(g.head, headMat, people.length);
    const d = S.dummy;
    const col = new THREE.Color();
    people.forEach((p, i) => {
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(0, p.ry, 0);
      d.scale.set(p.s, p.s * p.h, p.s);
      d.updateMatrix();
      body.setMatrixAt(i, d.matrix);
      head.setMatrixAt(i, d.matrix);
      col.set(p.shirt).multiplyScalar(p.light);
      body.setColorAt(i, col);
      col.set(p.skin).multiplyScalar(0.9);
      head.setColorAt(i, col);
    });
    body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true;
    body.instanceColor.needsUpdate = true; head.instanceColor.needsUpdate = true;
    body.computeBoundingSphere(); head.computeBoundingSphere();
    // animasyon yüzünden sınırı biraz büyüt
    body.boundingSphere.radius += 2; head.boundingSphere.radius += 2;
    group.add(body, head);
  }

  /* kamera flaşları */
  function makeFlashes(group, positions) {
    if (!positions.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const ph = new Float32Array(positions.length / 3);
    for (let i = 0; i < ph.length; i++) ph[i] = Math.random();
    geo.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
    const mat = new THREE.PointsMaterial({
      map: S.glowTexture(), color: 0xffffff, size: 3.4, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = S.U.uTime;
      sh.vertexShader = sh.vertexShader
        .replace("void main() {", "attribute float aPh; uniform float uTime; varying float vB;\nvoid main() {")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n float f = fract(uTime * (0.22 + aPh * 0.3) + aPh * 9.0); vB = step(0.965, f);");
      sh.fragmentShader = sh.fragmentShader
        .replace("void main() {", "varying float vB;\nvoid main() {")
        .replace("#include <map_particle_fragment>", "#include <map_particle_fragment>\n diffuseColor.a *= vB;");
    };
    mat.customProgramCacheKey = () => "viraFlash";
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    group.add(pts);
  }

  /* dalgalanan bayraklar */
  function makeFlags(group, flags) {
    if (!flags.length) return;
    const geo = new THREE.PlaneGeometry(1.7, 1.05, 8, 1);
    geo.translate(0.85, 0, 0);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, color: 0xffffff });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = S.U.uTime;
      sh.vertexShader = sh.vertexShader
        .replace("void main() {", "uniform float uTime;\nvoid main() {")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float wv = sin(position.x * 3.2 - uTime * 7.0 + instanceMatrix[3].x * 0.7) * 0.2 * position.x;
          transformed.z += wv;
          transformed.y += sin(position.x * 2.0 - uTime * 5.0) * 0.05 * position.x;`);
    };
    mat.customProgramCacheKey = () => "viraFlag";
    const mesh = new THREE.InstancedMesh(geo, mat, flags.length);
    const d = S.dummy, col = new THREE.Color();
    const poleGeos = [];
    flags.forEach((f, i) => {
      d.position.set(f.x, f.y, f.z); d.rotation.set(0, f.ry, 0); d.scale.set(f.s, f.s, f.s); d.updateMatrix();
      mesh.setMatrixAt(i, d.matrix);
      col.set(f.color); mesh.setColorAt(i, col);
      const pole = new THREE.CylinderGeometry(0.035, 0.05, f.y + 0.6, 5);
      pole.translate(f.x, (f.y + 0.6) / 2 - 0.5 + (f.base || 0), f.z);
      poleGeos.push(pole);
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    group.add(new THREE.Mesh(U.mergeGeometries(poleGeos), new THREE.MeshStandardMaterial({ color: 0xcfd3dd, roughness: 0.5, metalness: 0.6 })));
  }

  /* ------------------------------------------------------------
     Tribün
     ------------------------------------------------------------ */
  function standPalette(rng) {
    const a = SHIRTS[Math.floor(rng() * SHIRTS.length)];
    let b = SHIRTS[Math.floor(rng() * SHIRTS.length)];
    if (b === a) b = 0xffffff;
    return [a, b, 0xffffff];
  }

  function buildStand(ctx, st, acc) {
    const { samples, N, hw, wallDist, rng } = ctx;
    const s = samples[((st.i % N) + N) % N];
    const out = { x: s.nx * st.side, z: s.nz * st.side };
    const front = wallDist + 4.2;
    const W = st.width, rows = st.rows, rise = 0.85, depth = 0.95;
    const yaw = Math.atan2(out.x, out.z);
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const gx = s.x + out.x * front, gz = s.z + out.z * front;
    // yerel -> dünya
    const L2W = (lx, ly, lz) => ({ x: gx + lx * cos + lz * sin, y: ly, z: gz - lx * sin + lz * cos });

    const concreteParts = [], roofParts = [], lightPos = [];
    const concreteColor = ctx.theme === "ocean" ? 0xcfd3dc : ctx.theme === "desert" ? 0xb08060 : ctx.theme === "forest" ? 0x6a5a48 : 0x3a3d4c;
    const mkBox = (w, h, d, x, y, z, arr, color) => {
      const geo = new THREE.BoxGeometry(w, h, d); geo.translate(x, y, z);
      arr.push({ geo, color });
    };
    for (let r = 0; r < rows; r++) {
      mkBox(W, rise * (r + 1), depth, 0, (rise * (r + 1)) / 2, r * depth + depth / 2, concreteParts, r % 2 ? concreteColor : new THREE.Color(concreteColor).multiplyScalar(0.82));
    }
    const totalD = rows * depth, totalH = rows * rise;
    // yan duvarlar
    for (const sg of [-1, 1]) mkBox(0.4, totalH + 1.2, totalD + 0.6, sg * (W / 2 + 0.2), (totalH + 1.2) / 2, totalD / 2, concreteParts, concreteColor);
    mkBox(W, 1.1, 0.35, 0, totalH + 0.55, totalD + 0.1, concreteParts, concreteColor);       // arka duvar
    mkBox(W + 0.8, 1.0, 0.3, 0, 0.5, -0.15, concreteParts, new THREE.Color(concreteColor).multiplyScalar(0.7)); // ön korkuluk
    // çatı
    const roofY = totalH + 3.6;
    mkBox(W + 1.6, 0.35, totalD + 2.2, 0, roofY, totalD / 2 - 0.2, roofParts, 0x22252f);
    mkBox(W + 1.6, 0.12, 0.2, 0, roofY - 0.18, -1.2, roofParts, 0xffffff);
    for (const sg of [-1, 1]) for (const zz of [0.2, totalD + 0.3]) mkBox(0.35, roofY, 0.35, sg * (W / 2 - 0.3), roofY / 2, zz, roofParts, 0x2b2f3c);
    const nCol = Math.round(W / 9);
    for (let k = 1; k < nCol; k++) mkBox(0.3, roofY, 0.3, -W / 2 + (k * W) / nCol, roofY / 2, totalD + 0.3, roofParts, 0x2b2f3c);
    // çatı altı ışık şeritleri
    const strips = [];
    for (let k = 0; k < 4; k++) mkBox(W - 2, 0.1, 0.2, 0, roofY - 0.28, 0.6 + (k * totalD) / 4, strips, 0xffe6b8);

    const stdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.1 });
    const concrete = new THREE.Mesh(S.mergeColored(concreteParts.map((p) => ({ geo: p.geo, color: p.color }))), stdMat);
    const roof = new THREE.Mesh(S.mergeColored(roofParts.map((p) => ({ geo: p.geo, color: p.color }))), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 }));
    const lights = new THREE.Mesh(S.mergeColored(strips.map((p) => ({ geo: p.geo, color: p.color }))), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    for (const m of [concrete, roof, lights]) { m.position.set(gx, 0, gz); m.rotation.y = yaw; acc.add(m); }

    // seyirciler
    const pal = standPalette(rng);
    const people = [], flashes = [], flags = [];
    for (let r = 0; r < rows; r++) {
      const step = 0.86;
      const n = Math.floor((W - 1.6) / step);
      for (let k = 0; k < n; k++) {
        if (rng() < 0.07) continue;
        const lx = -((n - 1) * step) / 2 + k * step + (rng() - 0.5) * 0.12;
        const p = L2W(lx, rise * (r + 1), r * depth + depth * 0.5);
        const section = Math.floor((lx + W / 2) / 6);
        const useTeam = rng() < 0.62;
        const shirt = useTeam ? pal[(section + r % 2) % 3] : SHIRTS[Math.floor(rng() * SHIRTS.length)];
        people.push({
          x: p.x, y: p.y, z: p.z, ry: yaw + Math.PI + (rng() - 0.5) * 0.3,
          s: 0.9 + rng() * 0.22, h: 0.92 + rng() * 0.2,
          shirt, skin: SKINS[Math.floor(rng() * SKINS.length)],
          light: 0.55 + 0.45 * (1 - r / rows) * 0.6 + 0.12,
        });
        if (rng() < 0.05) { const f = L2W(lx, rise * (r + 1) + 2.0, r * depth + depth * 0.5); flashes.push(f.x, f.y, f.z); }
      }
    }
    // çatı önünde bayraklar
    const nFlag = Math.round(W / 7);
    for (let k = 0; k < nFlag; k++) {
      const lx = -W / 2 + 2 + (k * (W - 4)) / Math.max(1, nFlag - 1);
      const p = L2W(lx, roofY + 0.2, -1.0);
      flags.push({ x: p.x, y: roofY + 0.2, z: p.z, ry: yaw + Math.PI / 2 * 0 + Math.PI / 2 * (k % 2 ? 1 : 1), s: 1.2, color: pal[k % 3], base: 0 });
    }
    // projektör direkleri
    const masts = [];
    for (const sg of [-1, 1]) {
      const p = L2W(sg * (W / 2 + 2.5), 0, totalD + 1.5);
      const h = totalH + 9;
      const geo = new THREE.CylinderGeometry(0.22, 0.3, h, 6); geo.translate(p.x, h / 2, p.z);
      masts.push(geo);
      const lampPos = L2W(sg * (W / 2 + 2.5) - sg * 0.0, h, totalD + 1.5 - 0.8);
      lightPos.push(lampPos.x, lampPos.y, lampPos.z);
    }
    acc.add(new THREE.Mesh(U.mergeGeometries(masts), new THREE.MeshStandardMaterial({ color: 0x2b2f3c, roughness: 0.5, metalness: 0.7 })));
    S.glowPoints(acc, lightPos, 0xfff0d0, 16, false);
    // ışıklı bölge: tribünün önüne yumuşak ışık havuzu
    const poolTex = S.canvasTex(64, 64, (g) => {
      const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      grd.addColorStop(0, "rgba(255,230,190,.5)"); grd.addColorStop(1, "rgba(255,200,140,0)");
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(W + 20, 28), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.8 }));
    pool.rotation.x = -Math.PI / 2; pool.rotation.z = yaw;
    const pc = L2W(0, 0.07, -8);
    pool.position.set(pc.x, 0.07, pc.z);
    pool.renderOrder = 2;
    acc.add(pool);

    makeCrowd(acc, people);
    makeFlashes(acc, flashes);
    makeFlags(acc, flags);
    return { i: st.i, side: st.side, halfLen: W / 2 + 3 };
  }

  /* ------------------------------------------------------------
     Kenar kalabalığı: virajların dış tarafında çitin arkasında
     ------------------------------------------------------------ */
  function buildRoadsideFans(ctx, acc, count, taken) {
    const { samples, N, wallDist, rng } = ctx;
    // viraj adayları
    const cand = [];
    for (let i = 0; i < N; i += 3) {
      const c = samples[i].curve;
      if (c > 0.011) cand.push(i);
    }
    const chosen = [];
    for (let tries = 0; tries < 80 && chosen.length < count && cand.length; tries++) {
      const i = cand[Math.floor(rng() * cand.length)];
      if (chosen.some((j) => Math.min(Math.abs(i - j), N - Math.abs(i - j)) < N * 0.07)) continue;
      if (taken.some((t) => Math.min(Math.abs(i - t.i), N - Math.abs(i - t.i)) < N * 0.05)) continue;
      chosen.push(i);
    }
    const people = [], fencePos = [], flags = [], flashes = [];
    const pal = standPalette(rng);
    for (const ci of chosen) {
      const s = samples[ci], sN = samples[(ci + 6) % N];
      const inside = Math.sign(-sN.tx * s.tz + sN.tz * s.tx) || 1; // yaklaşık iç taraf (normal ile hizalı)
      const dotN = sN.tx * s.nx + sN.tz * s.nz;
      const outside = dotN > 0 ? -1 : 1;
      let placed = 0;
      for (let k = -7; k <= 7; k++) {
        const sm = samples[(((ci + k * 1) % N) + N) % N];
        for (let row = 0; row < 3; row++) {
          const off = wallDist + 2.2 + row * 1.05;
          for (let q = 0; q < 2; q++) {
            if (rng() < 0.12) continue;
            const along = (q - 0.5) * 1.1 + (rng() - 0.5) * 0.5;
            const x = sm.x + sm.nx * off * outside + sm.tx * along;
            const z = sm.z + sm.nz * off * outside + sm.tz * along;
            if (!S.canPlace(ctx, x, z, wallDist + 1.2)) continue;
            const useTeam = rng() < 0.55;
            people.push({
              x, y: row * 0.22, z, ry: Math.atan2(-sm.nx * outside, -sm.nz * outside) + (rng() - 0.5) * 0.5,
              s: 0.95 + rng() * 0.18, h: 0.95 + rng() * 0.15,
              shirt: useTeam ? pal[Math.floor(rng() * 3)] : SHIRTS[Math.floor(rng() * SHIRTS.length)],
              skin: SKINS[Math.floor(rng() * SKINS.length)], light: 0.8 + rng() * 0.2,
            });
            placed++;
            if (rng() < 0.05) flashes.push(x, 2.2, z);
          }
        }
        if (k % 3 === 0) {
          const fx = sm.x + sm.nx * (wallDist + 1.3) * outside, fz = sm.z + sm.nz * (wallDist + 1.3) * outside;
          fencePos.push(fx, fz);
        }
      }
      // bayraklar
      for (let k = -5; k <= 5; k += 5) {
        const sm = samples[(((ci + k) % N) + N) % N];
        const x = sm.x + sm.nx * (wallDist + 6.5) * outside, z = sm.z + sm.nz * (wallDist + 6.5) * outside;
        if (S.canPlace(ctx, x, z, wallDist + 3)) flags.push({ x, y: 5.2, z, ry: Math.atan2(sm.tx, sm.tz) + Math.PI / 2, s: 1.6, color: pal[(k + 5) % 3] });
      }
      taken.push({ i: ci });
    }
    makeCrowd(acc, people);
    makeFlashes(acc, flashes);
    makeFlags(acc, flags);

    // çit (zincir örgü)
    if (chosen.length) {
      const pos = [], uv = [], idx = [];
      chosen.forEach((ci) => {
        const s0 = samples[ci], sN = samples[(ci + 6) % N];
        const outside = (sN.tx * s0.nx + sN.tz * s0.nz) > 0 ? -1 : 1;
        let prev = null, vAcc = 0;
        for (let k = -7; k <= 7; k++) {
          const sm = samples[(((ci + k) % N) + N) % N];
          const off = (wallDist + 1.25) * outside;
          const x = sm.x + sm.nx * off, z = sm.z + sm.nz * off;
          const base = pos.length / 3;
          pos.push(x, 0, z, x, 1.5, z);
          uv.push(vAcc, 0, vAcc, 1);
          if (prev !== null) {
            const a = prev, b = a + 1, c = base, d = base + 1;
            idx.push(a, c, b, b, c, d);
            vAcc += 2.2 / 1.5;
          }
          prev = base;
          if (k === 7) prev = null;
        }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const tex = S.canvasTex(64, 64, (g) => {
        g.clearRect(0, 0, 64, 64);
        g.strokeStyle = "rgba(210,215,225,.85)"; g.lineWidth = 2;
        for (let i = -64; i < 128; i += 16) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke();
          g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke();
        }
      });
      const fence = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.8 }));
      fence.renderOrder = 1;
      acc.add(fence);
    }
  }

  /* ------------------------------------------------------------
     Reklam panoları
     ------------------------------------------------------------ */
  const ADS = [
    ["VIRA", "#ff2d78", "#3d0f45"], ["NITRO", "#29e7ff", "#07213a"], ["TURBO", "#ffd34d", "#3a2a07"], ["HIZ", "#3dffa8", "#06301f"],
    ["GECE", "#b44dff", "#220a40"], ["ALEV", "#ff8a30", "#3a1707"], ["KUPA", "#ffffff", "#1a1c2a"], ["MOTOR", "#ff4d4d", "#340a0a"],
  ];
  function buildAds(ctx, acc, skipRanges) {
    const { samples, N, wallDist } = ctx;
    const tex = S.canvasTex(1024, 256, (g, w, h) => {
      const cw = w / 4, ch = h / 2;
      ADS.forEach((a, i) => {
        const x = (i % 4) * cw, y = Math.floor(i / 4) * ch;
        const grd = g.createLinearGradient(x, y, x + cw, y + ch);
        grd.addColorStop(0, a[2]); grd.addColorStop(1, "#05060f");
        g.fillStyle = grd; g.fillRect(x, y, cw, ch);
        g.fillStyle = a[1]; g.fillRect(x, y + ch - 7, cw, 7);
        g.font = '900 italic 62px "Segoe UI", Arial, sans-serif';
        g.textAlign = "center"; g.textBaseline = "middle";
        g.shadowColor = a[1]; g.shadowBlur = 16; g.fillStyle = "#fff";
        g.fillText(a[0], x + cw / 2, y + ch / 2 - 4);
        g.shadowBlur = 0;
      });
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 4 });
    const pos = [], uv = [], idx = [];
    let n = 0;
    const step = 3;
    for (const side of [1, -1]) {
      for (let i = 0; i < N; i += step) {
        const j = (i + step) % N;
        if (skipRanges.some((r) => (r.side === side) && Math.min(Math.abs(i - r.i), N - Math.abs(i - r.i)) < r.len)) continue;
        const a = samples[i], b = samples[j];
        const off = wallDist + 0.42;
        const ax = a.x + a.nx * off * side, az = a.z + a.nz * off * side;
        const bx = b.x + b.nx * off * side, bz = b.z + b.nz * off * side;
        const cell = (n++) % ADS.length;
        const u0 = (cell % 4) / 4, u1 = u0 + 0.25, v0 = 1 - (Math.floor(cell / 4) + 1) / 2, v1 = v0 + 0.5;
        const base = pos.length / 3;
        pos.push(ax, 0.35, az, bx, 0.35, bz, bx, 1.85, bz, ax, 1.85, az);
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false, color: 0xcccccc }));
    acc.add(m);
  }

  /* ------------------------------------------------------------
     Dışa açılan: tüm seyirci sistemi
     ------------------------------------------------------------ */
  S.addSpectators = function (ctx) {
    const { samples, N, wallDist, rng } = ctx;
    const acc = new THREE.Group();
    ctx.group.add(acc);
    const standCount = { city: 4, harbor: 4, forest: 3, ocean: 4, desert: 3 }[ctx.theme] || 3;
    const spots = [];

    // ana tribün: start/bitiş çizgisi, + taraf
    spots.push({ i: Math.round(N * 0.004), side: 1, width: 46, rows: 11 });
    // diğer düzlükler
    const cands = [];
    for (let k = 0; k < 24; k++) {
      const i = Math.floor((N * (k + 0.5)) / 24);
      let maxC = 0;
      for (let q = -14; q <= 14; q += 2) maxC = Math.max(maxC, samples[(((i + q) % N) + N) % N].curve);
      if (maxC < 0.0065) cands.push(i);
    }
    for (const i of cands) {
      if (spots.length >= standCount + 1) break;
      if (spots.some((s) => Math.min(Math.abs(i - s.i), N - Math.abs(i - s.i)) < N * 0.14)) continue;
      if (Math.min(i, N - i) < N * 0.08) continue;
      const side = rng() < 0.5 ? 1 : -1;
      const W = 30 + Math.floor(rng() * 8), rows = 8 + Math.floor(rng() * 3);
      const sm = samples[i];
      const off = wallDist + 4.2 + (rows * 0.95) / 2;
      const x = sm.x + sm.nx * off * side, z = sm.z + sm.nz * off * side;
      if (!S.canPlace(ctx, x, z, wallDist + 3.5)) continue;
      spots.push({ i, side, width: W, rows });
    }
    const built = spots.map((st) => buildStand(ctx, st, acc));
    ctx.standRanges = built.map((b) => ({ i: b.i, side: b.side, len: Math.round(b.halfLen / 2.2) + 2 }));
    const taken = built.map((b) => ({ i: b.i }));
    buildRoadsideFans(ctx, acc, ctx.theme === "forest" ? 6 : 7, taken);
    buildAds(ctx, acc, ctx.standRanges);
    return built;
  };
})();
