/* ============================================================
   VIRA · fx  (bloom composer, particles, skid marks)
   ============================================================ */
(function () {
  "use strict";

  const FX = {};

  /* ------------------------------------------------------------
     Fullscreen post-processing composer
     ------------------------------------------------------------ */
  FX.makeComposer = function (renderer, opts = {}) {
    const quality = opts.quality || "auto";

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadScene = new THREE.Scene();
    const quad = new THREE.Mesh(quadGeo, null);
    quadScene.add(quad);

    const isWebGL2 = renderer.capabilities.isWebGL2;
    const rtType = isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;

    let W = 1, H = 1, scale = 1;
    let sceneRT, brightRT, blurA, blurB;

    const brightMat = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, uThreshold: { value: 0.72 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tScene; uniform float uThreshold; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(tScene, vUv).rgb;
          float l = max(c.r, max(c.g, c.b));
          float k = smoothstep(uThreshold, uThreshold + 0.55, l);
          gl_FragColor = vec4(c * k, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });

    const blurMat = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2(1, 1) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tSrc; uniform vec2 uDir; uniform vec2 uRes; varying vec2 vUv;
        void main(){
          vec2 px = uDir / uRes;
          vec3 c = texture2D(tSrc, vUv).rgb * 0.227;
          c += texture2D(tSrc, vUv + px * 1.3846).rgb * 0.3162;
          c += texture2D(tSrc, vUv - px * 1.3846).rgb * 0.3162;
          c += texture2D(tSrc, vUv + px * 3.2308).rgb * 0.0702;
          c += texture2D(tSrc, vUv - px * 3.2308).rgb * 0.0702;
          gl_FragColor = vec4(c, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });

    const finalMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null }, tBloom: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uBloom: { value: 0.9 },
        uAberration: { value: 0.35 },
        uVignette: { value: 0.6 },
        uGrain: { value: 0.03 },
        uExposure: { value: 1.08 },
        uSpeed: { value: 0 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `
        uniform sampler2D tScene, tBloom;
        uniform vec2 uRes;
        uniform float uTime, uBloom, uAberration, uVignette, uGrain, uExposure, uSpeed;
        varying vec2 vUv;
        vec3 aces(vec3 x){
          const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14;
          return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);
        }
        void main(){
          vec2 centered = vUv - 0.5;
          float r2 = dot(centered, centered);
          float ab = uAberration * (0.0015 + r2 * 0.012) * (0.5 + uSpeed);
          vec3 col;
          col.r = texture2D(tScene, vUv + centered * ab).r;
          col.g = texture2D(tScene, vUv).g;
          col.b = texture2D(tScene, vUv - centered * ab).b;
          vec3 bloom = texture2D(tBloom, vUv).rgb;
          col += bloom * uBloom;
          // speed radial blur
          float sp = clamp(uSpeed - 0.35, 0.0, 1.0);
          if (sp > 0.01) {
            vec3 acc = vec3(0.0);
            for (int i = 1; i <= 3; i++) {
              float k = float(i) / 3.0 * 0.022 * sp;
              acc += texture2D(tScene, vUv - centered * k).rgb;
            }
            col = mix(col, acc / 3.0, sp * 0.5);
          }
          col *= uExposure;
          col = aces(col);
          float vig = smoothstep(0.98, 0.28, length(centered) * 1.3);
          col *= mix(1.0, vig, uVignette);
          float n = fract(sin(dot(vUv * uRes + uTime * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
          col += (n - 0.5) * uGrain;
          col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthTest: false, depthWrite: false,
    });

    const c = {
      params: finalMat.uniforms,
      quality,
      enabled: true,
      setSize(w, h, renderScale) {
        W = Math.max(1, Math.floor(w));
        H = Math.max(1, Math.floor(h));
        scale = renderScale || 1;
        const rw = Math.max(1, Math.floor(W * scale));
        const rh = Math.max(1, Math.floor(H * scale));
        if (sceneRT) { sceneRT.dispose(); brightRT.dispose(); blurA.dispose(); blurB.dispose(); }
        const samples = quality === "high" ? 4 : quality === "low" ? 0 : (isWebGL2 ? 2 : 0);
        sceneRT = new THREE.WebGLRenderTarget(rw, rh, { type: rtType, samples, depthBuffer: true });
        brightRT = new THREE.WebGLRenderTarget(Math.floor(rw / 3), Math.floor(rh / 3), { type: rtType, depthBuffer: false });
        blurA = new THREE.WebGLRenderTarget(Math.floor(rw / 3), Math.floor(rh / 3), { type: rtType, depthBuffer: false });
        blurB = new THREE.WebGLRenderTarget(Math.floor(rw / 3), Math.floor(rh / 3), { type: rtType, depthBuffer: false });
        finalMat.uniforms.uRes.value.set(W, H);
        blurMat.uniforms.uRes.value.set(brightRT.width, brightRT.height);
      },
      get rt() { return sceneRT; },
      render(scene, camera, time) {
        if (!sceneRT) return;
        finalMat.uniforms.uTime.value = time || 0;
        renderer.setRenderTarget(sceneRT);
        renderer.clear();
        renderer.render(scene, camera);

        if (quality !== "low") {
          quad.material = brightMat;
          brightMat.uniforms.tScene.value = sceneRT.texture;
          renderer.setRenderTarget(brightRT);
          renderer.render(quadScene, quadCam);

          quad.material = blurMat;
          for (let i = 0; i < 2; i++) {
            blurMat.uniforms.tSrc.value = i === 0 ? brightRT.texture : blurA.texture;
            blurMat.uniforms.uDir.value.set(1, 0);
            renderer.setRenderTarget(blurA);
            renderer.render(quadScene, quadCam);
            blurMat.uniforms.tSrc.value = blurA.texture;
            blurMat.uniforms.uDir.value.set(0, 1);
            renderer.setRenderTarget(blurB);
            renderer.render(quadScene, quadCam);
          }
        }

        finalMat.uniforms.tScene.value = sceneRT.texture;
        finalMat.uniforms.tBloom.value = quality === "low" ? brightRT.texture : blurB.texture;
        finalMat.uniforms.uBloom.value = quality === "low" ? 0 : 0.9;
        quad.material = finalMat;
        renderer.setRenderTarget(null);
        renderer.render(quadScene, quadCam);
      },
    };
    return c;
  };

  /* ------------------------------------------------------------
     Particles
     ------------------------------------------------------------ */
  function circleTexture(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
    const c = U.canvas(64, 64), g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.45, "rgba(255,255,255,.5)");
    grd.addColorStop(1, outer);
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  FX.makeParticles = function (scene, max = 480) {
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const size = new Float32Array(max);
    const alpha = new Float32Array(max);
    const vel = new Float32Array(max * 3);
    const life = new Float32Array(max);
    const maxLife = new Float32Array(max);
    const grow = new Float32Array(max);
    const drag = new Float32Array(max);
    const grav = new Float32Array(max);
    let cursor = 0;
    let aliveCount = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: circleTexture() }, uScale: { value: 1 } },
      vertexShader: `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        uniform float uScale;
        varying vec3 vColor; varying float vAlpha;
        void main(){
          vColor = aColor; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale * (240.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D tMap; varying vec3 vColor; varying float vAlpha;
        void main(){
          vec4 tex = texture2D(tMap, gl_PointCoord);
          float a = tex.a * vAlpha;
          if (a < 0.012) discard;
          gl_FragColor = vec4(vColor, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 5;
    scene.add(points);

    const spawn = (x, y, z, vx, vy, vz, r, g, b, sz, lf, gr, dg, gv) => {
      const i = cursor;
      cursor = (cursor + 1) % max;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
      size[i] = sz; alpha[i] = 1; life[i] = lf; maxLife[i] = lf;
      grow[i] = gr; drag[i] = dg; grav[i] = gv;
      aliveCount = Math.min(aliveCount + 1, max);
    };

    return {
      points,
      material: mat,
      nitro(x, y, z, dx, dz, color) {
        const c = new THREE.Color(color);
        for (let i = 0; i < 2; i++) {
          spawn(x + (Math.random() - 0.5) * 0.25, y + Math.random() * 0.12, z + (Math.random() - 0.5) * 0.25,
            -dx * (6 + Math.random() * 5) + (Math.random() - 0.5) * 1.4,
            0.5 + Math.random() * 1.2,
            -dz * (6 + Math.random() * 5) + (Math.random() - 0.5) * 1.4,
            c.r * (0.7 + Math.random() * 0.3), c.g * (0.6 + Math.random() * 0.4), c.b,
            0.5 + Math.random() * 0.5, 0.28 + Math.random() * 0.2, 1.6, 2.2, 0.5);
        }
      },
      sparks(x, y, z, nx, nz, n = 6) {
        for (let i = 0; i < n; i++) {
          spawn(x, y + Math.random() * 0.3, z,
            nx * (2 + Math.random() * 4) + (Math.random() - 0.5) * 5,
            1.5 + Math.random() * 3.5,
            nz * (2 + Math.random() * 4) + (Math.random() - 0.5) * 5,
            1.0, 0.55 + Math.random() * 0.3, 0.1,
            0.28 + Math.random() * 0.2, 0.4 + Math.random() * 0.4, 0.4, 1.2, -9.8);
        }
      },
      smoke(x, y, z, n = 2) {
        for (let i = 0; i < n; i++) {
          const v = 0.45 + Math.random() * 0.25;
          spawn(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2,
            v, v, v * 1.1,
            0.6 + Math.random() * 0.6, 0.7 + Math.random() * 0.5, 1.8, 1.6, 0.2);
        }
      },
      confetti(x, y, z, color) {
        const c = new THREE.Color(color);
        for (let i = 0; i < 8; i++) {
          spawn(x + (Math.random() - 0.5) * 3, y + Math.random() * 2, z + (Math.random() - 0.5) * 3,
            (Math.random() - 0.5) * 8, 4 + Math.random() * 6, (Math.random() - 0.5) * 8,
            c.r, c.g, c.b, 0.3, 1.6 + Math.random(), 0.1, 0.8, -6);
        }
      },
      update(dt) {
        for (let i = 0; i < max; i++) {
          if (life[i] <= 0) { alpha[i] = 0; continue; }
          life[i] -= dt;
          const k = Math.max(life[i], 0) / maxLife[i];
          alpha[i] = k;
          const dr = Math.exp(-drag[i] * dt);
          vel[i * 3] *= dr;
          vel[i * 3 + 1] = vel[i * 3 + 1] * dr + grav[i] * dt;
          vel[i * 3 + 2] *= dr;
          pos[i * 3] += vel[i * 3] * dt;
          pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
          pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          if (pos[i * 3 + 1] < 0.03) { pos[i * 3 + 1] = 0.03; vel[i * 3 + 1] *= -0.4; }
          size[i] += grow[i] * dt;
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aColor.needsUpdate = true;
        geo.attributes.aSize.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true;
      },
    };
  };

  /* ------------------------------------------------------------
     Skid marks
     ------------------------------------------------------------ */
  FX.makeSkids = function (scene, maxSeg = 500) {
    const verts = maxSeg * 6;
    const pos = new Float32Array(verts * 3);
    const birth = new Float32Array(verts).fill(-100);
    const intensity = new Float32Array(verts);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aBirth", new THREE.BufferAttribute(birth, 1));
    geo.setAttribute("aInt", new THREE.BufferAttribute(intensity, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uFade: { value: 9.0 } },
      vertexShader: `
        attribute float aBirth; attribute float aInt;
        varying float vAlpha;
        uniform float uTime, uFade;
        void main(){
          float age = uTime - aBirth;
          vAlpha = aInt * clamp(1.0 - age / uFade, 0.0, 1.0) * step(0.0, age);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying float vAlpha;
        void main(){
          if (vAlpha < 0.01) discard;
          gl_FragColor = vec4(0.01, 0.01, 0.015, vAlpha * 0.7);
        }`,
      transparent: true, depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    scene.add(mesh);

    let cursor = 0;
    let lastL = null, lastR = null;

    const writeQuad = (ax, az, bx, bz, cx, cz, dx, dz, inten, time) => {
      const i = cursor;
      cursor = (cursor + 1) % maxSeg;
      const v = i * 6;
      const P = pos, B = birth, I = intensity;
      const y = 0.045;
      const set = (o, x, z) => { P[(v + o) * 3] = x; P[(v + o) * 3 + 1] = y; P[(v + o) * 3 + 2] = z; B[v + o] = time; I[v + o] = inten; };
      set(0, ax, az); set(1, bx, bz); set(2, cx, cz);
      set(3, bx, bz); set(4, dx, dz); set(5, cx, cz);
      geo.attributes.position.updateRange.offset = v * 3;
      geo.attributes.position.updateRange.count = 18;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aBirth.updateRange.offset = v;
      geo.attributes.aBirth.updateRange.count = 6;
      geo.attributes.aBirth.needsUpdate = true;
      geo.attributes.aInt.updateRange.offset = v;
      geo.attributes.aInt.updateRange.count = 6;
      geo.attributes.aInt.needsUpdate = true;
    };

    return {
      mesh,
      update(time) { mat.uniforms.uTime.value = time; },
      // add a wheel trail segment between previous and current contact point
      wheel(x, z, side, isDrift, time) {
        const prev = side > 0 ? lastR : lastL;
        const cur = { x, z };
        if (side > 0) lastR = cur; else lastL = cur;
        if (!prev) return;
        const dx = x - prev.x, dz = z - prev.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.25 || len > 4) return;
        const nx = -dz / len * 0.16, nz = dx / len * 0.16;
        writeQuad(
          prev.x - nx, prev.z - nz, prev.x + nx, prev.z + nz,
          x + nx, z + nz, x - nx, z - nz,
          isDrift ? 1 : 0.14, time
        );
      },
      breakTrail() { lastL = null; lastR = null; },
    };
  };

  window.FX = FX;
})();
