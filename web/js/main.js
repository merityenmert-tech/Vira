/* ============================================================
   VIRA · main  (game state, race logic, physics, HUD, UI)
   ============================================================ */
(function () {
  "use strict";

  /* ============================================================
     SAVE
     ============================================================ */
  const SAVE_KEY = "vira_save_v2";
  const LEGACY_CARS = ["kivilcim", "alev", "firtina"];
  const defaultSave = () => ({
    ver: 3,
    selectedCar: 0,
    selectedCarId: "kivilcim",
    owned: { kivilcim: true },
    owns: {},
    look: {},
    difficulty: 1,
    lastDaily: "",
    dailyStreak: 0,
    carColors: {},
    unlockedCars: [true, false, false],
    carLevels: {},
    credits: 1200,
    cups: {},
    wins: 0,
    bestLap: null,
    settings: { music: 55, sfx: 80, tilt: false, quality: "auto", shake: true },
  });
  let save = U.loadJSON(SAVE_KEY, defaultSave());
  save.settings = Object.assign(defaultSave().settings, save.settings || {});
  // Eski kayıtlar (v2) yeni sürüme kayıpsız taşınır: araçlar indeksten kimliğe çevrilir.
  if (save.ver !== 3) {
    const old = U.loadJSON(SAVE_KEY, {});
    save.owned = { kivilcim: true };
    (old.unlockedCars || []).forEach((u, i) => { if (u && LEGACY_CARS[i]) save.owned[LEGACY_CARS[i]] = true; });
    save.selectedCarId = LEGACY_CARS[old.selectedCar | 0] || "kivilcim";
    save.owns = {}; save.look = {}; save.difficulty = 1;
    save.ver = 3;
  }
  save.owned = save.owned || { kivilcim: true }; save.owned.kivilcim = true;
  save.owns = save.owns || {}; save.look = save.look || {}; save.carLevels = save.carLevels || {}; save.cups = save.cups || {};
  const isOwned = (i) => !!save.owned[Cars.DEFS[i].id];
  const setOwned = (i) => { save.owned[Cars.DEFS[i].id] = true; };
  const selIdx = () => Math.max(0, Cars.DEFS.findIndex((d) => d.id === save.selectedCarId));
  const setSel = (i) => { save.selectedCarId = Cars.DEFS[i].id; };
  const persist = () => U.saveJSON(SAVE_KEY, save);

  const DIFFS = [
    { id: 0, name: "KOLAY", ai: 0.88, rub: [0.93, 1.03], rew: 0.7 },
    { id: 1, name: "NORMAL", ai: 1.0, rub: [0.95, 1.06], rew: 1 },
    { id: 2, name: "ZOR", ai: 1.06, rub: [0.97, 1.09], rew: 1.5 },
    { id: 3, name: "EFSANE", ai: 1.12, rub: [0.98, 1.12], rew: 2.2 },
  ];
  const curDiff = () => DIFFS[U.clamp(save.difficulty | 0, 0, 3)];
  const THEME_TAG = { harbor: "LİMAN", city: "ŞEHİR", forest: "ORMAN", ocean: "OKYANUS", desert: "ÇÖL" };
  const CUPS = [
    { id: "cup1", name: "RIHTIM KUPASI", track: "liman", laps: 2, aiSkill: 0.78, reward: 700, diff: 1, hazards: 0, glow: "rgba(255,120,40,.4)", req: null },
    { id: "cup4", name: "ORMAN RALLİSİ", track: "orman", laps: 2, aiSkill: 0.82, reward: 950, diff: 2, hazards: 1, glow: "rgba(61,255,168,.4)", req: "cup1" },
    { id: "cup5", name: "OKYANUS SAHİLİ", track: "okyanus", laps: 2, aiSkill: 0.84, reward: 1000, diff: 2, hazards: 1, glow: "rgba(41,231,255,.4)", req: "cup1" },
    { id: "cup2", name: "MEYDAN KUPASI", track: "sehir", laps: 2, aiSkill: 0.88, reward: 1200, diff: 3, hazards: 1, glow: "rgba(160,60,255,.4)", req: "cup1" },
    { id: "cup6", name: "ÇÖL FIRTINASI", track: "col", laps: 2, aiSkill: 0.9, reward: 1500, diff: 3, hazards: 2, glow: "rgba(255,160,60,.4)", req: "cup2" },
    { id: "cup7", name: "YAĞMURLU ORMAN", track: "orman", reverse: true, weather: "rain", width: 0.94, laps: 3, aiSkill: 0.93, reward: 2200, diff: 4, hazards: 2, glow: "rgba(90,160,255,.4)", req: "cup4" },
    { id: "cup8", name: "GÜN BATIMI KORNİŞİ", track: "okyanus", reverse: true, laps: 3, aiSkill: 0.94, reward: 2300, diff: 4, hazards: 2, glow: "rgba(255,138,76,.4)", req: "cup5" },
    { id: "cup3", name: "USTALAR LİGİ", track: "liman", reverse: true, laps: 3, aiSkill: 0.95, reward: 2600, diff: 4, hazards: 2, width: 0.95, glow: "rgba(255,45,120,.4)", req: "cup2" },
    { id: "cup9", name: "ŞEHİR GECE TURU", track: "sehir", reverse: true, width: 0.92, laps: 3, aiSkill: 0.97, reward: 3600, diff: 5, hazards: 3, glow: "rgba(180,77,255,.4)", req: "cup3" },
    { id: "cup10", name: "ÇÖL ULTRA", track: "col", reverse: true, width: 0.92, laps: 3, aiSkill: 0.98, reward: 4200, diff: 5, hazards: 3, glow: "rgba(255,192,77,.4)", req: "cup6" },
  ];
  const cupById = (id) => CUPS.find((c) => c.id === id);

  /* ============================================================
     RENDERER / SCENES
     ============================================================ */
  const canvas = document.getElementById("game");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.outputEncoding = THREE.LinearEncoding;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1500);
  const clock = new THREE.Clock();
  let elapsed = 0;

  const qualitySetting = () => save.settings.quality || "auto";
  const isMobile = U.isTouch();
  const composerQuality = qualitySetting() === "low" ? "low" : qualitySetting() === "high" ? "high" : (isMobile ? "auto" : "high");
  const composer = FX.makeComposer(renderer, { quality: composerQuality });

  let perf = { scale: 1, frames: 0, acc: 0, timer: 0, maxScale: 1 };

  function applyQuality() {
    const q = qualitySetting();
    renderer.shadowMap.enabled = q !== "low";
    perf.maxScale = q === "low" ? 0.75 : q === "high" ? 1 : (isMobile ? 0.85 : 1);
    perf.scale = Math.min(perf.scale, perf.maxScale);
    resize();
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    composer.setSize(w, h, perf.scale);
  }
  window.addEventListener("resize", resize);

  /* ---------------- environment map ---------------- */
  function makeEnvMap() {
    const c = U.canvas(512, 256), g = c.getContext("2d");
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, "#0b1030");
    grd.addColorStop(0.42, "#3a1d55");
    grd.addColorStop(0.55, "#b03060");
    grd.addColorStop(0.62, "#ff7a30");
    grd.addColorStop(0.7, "#2a1435");
    grd.addColorStop(1, "#0a0a12");
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    // bright sun blob
    const sun = g.createRadialGradient(150, 150, 2, 150, 150, 50);
    sun.addColorStop(0, "rgba(255,240,200,1)");
    sun.addColorStop(0.3, "rgba(255,170,90,.8)");
    sun.addColorStop(1, "rgba(255,120,60,0)");
    g.fillStyle = sun; g.fillRect(0, 0, 512, 256);
    // neon accents
    for (const [x, y, col] of [[400, 180, "rgba(255,45,120,.8)"], [60, 190, "rgba(41,231,255,.55)"]]) {
      const r = g.createRadialGradient(x, y, 2, x, y, 40);
      r.addColorStop(0, col); r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r; g.fillRect(0, 0, 512, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromEquirectangular(tex).texture;
    pmrem.dispose();
    tex.dispose();
    return env;
  }
  const envMap = makeEnvMap();

  /* ============================================================
     SHOWROOM SCENE (menus / garage)
     ============================================================ */
  const showroom = { scene: new THREE.Scene(), angle: 0, car: null, carGroup: new THREE.Group(), locked: false, camMode: "menu" };
  (function initShowroom() {
    const s = showroom.scene;
    s.environment = envMap;
    s.fog = new THREE.FogExp2(0x07060f, 0.028);

    // backdrop sphere
    const c = U.canvas(64, 256), g = c.getContext("2d");
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, "#04040c");
    grd.addColorStop(0.55, "#120a24");
    grd.addColorStop(0.8, "#3d1030");
    grd.addColorStop(1, "#06040c");
    g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
    const bgTex = U.texFromCanvas(c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(120, 24, 16),
      new THREE.MeshBasicMaterial({ map: bgTex, side: THREE.BackSide, fog: false })
    );
    s.add(sphere);

    // glossy floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(70, 48),
      new THREE.MeshStandardMaterial({ color: 0x08080f, roughness: 0.28, metalness: 0.5, envMapIntensity: 0.7 })
    );
    floor.rotation.x = -Math.PI / 2;
    s.add(floor);

    // neon ring under car
    const rc = U.canvas(256, 256), rg = rc.getContext("2d");
    const ring = rg.createRadialGradient(128, 128, 70, 128, 128, 128);
    ring.addColorStop(0, "rgba(255,60,120,0)");
    ring.addColorStop(0.55, "rgba(255,60,120,.05)");
    ring.addColorStop(0.75, "rgba(255,90,60,.55)");
    ring.addColorStop(0.9, "rgba(255,45,120,.15)");
    ring.addColorStop(1, "rgba(255,45,120,0)");
    rg.fillStyle = ring; rg.fillRect(0, 0, 256, 256);
    const ringTex = U.texFromCanvas(rc, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, srgb: false });
    const ringMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.012;
    s.add(ringMesh);

    // lights
    const key = new THREE.SpotLight(0xffd9b0, 3.2, 60, 0.72, 0.55, 1.2);
    key.position.set(4, 12, 8);
    key.castShadow = renderer.shadowMap.enabled;
    key.shadow.mapSize.set(1024, 1024);
    s.add(key, key.target);
    const rim = new THREE.SpotLight(0x29e7ff, 2.4, 50, 0.85, 0.6, 1.4);
    rim.position.set(-8, 7, -9);
    s.add(rim);
    const rim2 = new THREE.SpotLight(0xff2d78, 2.2, 50, 0.9, 0.7, 1.4);
    rim2.position.set(9, 5, -6);
    s.add(rim2);
    s.add(new THREE.HemisphereLight(0x3a3a66, 0x0a0812, 0.5));
    s.add(showroom.carGroup);
  })();

  const showroomCam = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  showroomCam.position.set(0, 2.1, 8.4);

  function showCar(index, opts = {}) {
    const def = Cars.DEFS[index];
    let color = save.carColors[def.id] !== undefined ? save.carColors[def.id] : def.colors[0];
    if (opts.color !== undefined) color = opts.color;
    const look = carLook(def.id, opts.preview);
    showroom.locked = !isOwned(index);
    if (showroom.car) {
      showroom.carGroup.remove(showroom.car.group);
      disposeObj(showroom.car.group);
    }
    showroom.car = Cars.build(def, Object.assign({ color }, look));
    showroom.carLook = look;
    showroom.carIndex = index;
    if (showroom.locked) {
      showroom.car.group.traverse((o) => {
        if (o.material) {
          o.material = o.material.clone();
          if (o.material.color) o.material.color.multiplyScalar(0.35);
          if (o.material.emissive) o.material.emissive.multiplyScalar(0.2);
        }
      });
    }
    showroom.carGroup.add(showroom.car.group);
    showroom.angle = 0.6;
  }

  /* ============================================================
     DISPOSAL
     ============================================================ */
  function disposeObj(root) {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          for (const k in m) {
            const v = m[k];
            if (v && v.isTexture) v.dispose();
          }
          m.dispose();
        }
      }
    });
  }

  /* ============================================================
     UI HELPERS
     ============================================================ */
  const $ = (id) => document.getElementById(id);
  const screens = ["screenMenu", "screenRace", "screenShop", "screenGarage", "screenSettings", "screenPause", "screenResults"];
  function showScreen(id) {
    for (const s of screens) $(s).classList.toggle("active", s === id);
  }
  function hideScreens() { for (const s of screens) $(s).classList.remove("active"); }

  let appMode = "menu"; // menu | race

  /* ============================================================
     SETTINGS
     ============================================================ */
  function applySettings() {
    const st = save.settings;
    $("setMusic").value = st.music;
    $("setSfx").value = st.sfx;
    $("setTilt").checked = !!st.tilt;
    $("setQuality").value = st.quality || "auto";
    $("setShake").checked = st.shake !== false;
    Sound.setMusicVolume(st.music / 100);
    Sound.setSfxVolume(st.sfx / 100);
    applyQuality();
  }
  $("setMusic").addEventListener("input", (e) => { save.settings.music = +e.target.value; Sound.setMusicVolume(save.settings.music / 100); persist(); });
  $("setSfx").addEventListener("input", (e) => { save.settings.sfx = +e.target.value; Sound.setSfxVolume(save.settings.sfx / 100); persist(); });
  $("setTilt").addEventListener("change", (e) => {
    save.settings.tilt = e.target.checked;
    persist();
    if (save.settings.tilt) enableTilt();
  });
  $("setQuality").addEventListener("change", (e) => { save.settings.quality = e.target.value; persist(); applyQuality(); });
  $("setShake").addEventListener("change", (e) => { save.settings.shake = e.target.checked; persist(); });
  $("resetSaveBtn").addEventListener("click", () => {
    if (!confirm("Tüm kayıt silinsin mi?")) return;
    localStorage.removeItem(SAVE_KEY);
    save = defaultSave();
    applySettings();
    refreshMenuInfo();
    renderCupList();
    showCar(selIdx());
  });

  let tiltBase = null, tiltValue = 0;
  function enableTilt() {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().catch(() => {});
    }
    window.addEventListener("deviceorientation", onTilt);
  }
  function onTilt(e) {
    if (!save.settings.tilt) return;
    const landscape = window.innerWidth > window.innerHeight;
    const raw = landscape ? (e.beta || 0) : (e.gamma || 0);
    if (tiltBase === null) tiltBase = raw;
    tiltValue = U.clamp((raw - tiltBase) / 26, -1, 1);
  }

  /* ============================================================
     MENU / GARAGE / CUPS
     ============================================================ */
  function refreshMenuInfo() {
    $("menuWins").textContent = save.wins;
    $("menuBest").textContent = save.bestLap ? U.formatTime(save.bestLap) : "--:--.--";
    $("menuCredits").textContent = save.credits;
    $("cupWins").textContent = save.wins;
    $("garageCredits").textContent = "◈ " + save.credits;
  }

  function renderCupList() {
    const dr = $("diffRow");
    dr.innerHTML = '<span class="diff-label">ZORLUK</span>' + DIFFS.map((d) => `<button class="diff-btn${save.difficulty === d.id ? " active" : ""}" data-diff="${d.id}">${d.name}</button>`).join("") +
      `<span class="diff-note">Ödül ×${curDiff().rew} · Rakipler ${curDiff().ai >= 1 ? "daha hızlı" : "daha yavaş"}</span>`;
    dr.querySelectorAll("[data-diff]").forEach((b) => b.addEventListener("click", () => { save.difficulty = +b.dataset.diff; persist(); Sound.click(); renderCupList(); }));
    const list = $("cupList");
    list.innerHTML = "";
    for (let i = 0; i < CUPS.length; i++) {
      const cup = CUPS[i];
      const rec = save.cups[cup.id] || {};
      const locked = cup.req && !(save.cups[cup.req] && save.cups[cup.req].stars >= 2);
      const stars = rec.stars || 0;
      const el = document.createElement("button");
      el.className = "cup-card" + (locked ? " locked" : "");
      el.style.setProperty("--glow", cup.glow);
      const track = Track.TRACKS[cup.track];
      el.innerHTML = `
        <div class="cup-glow"></div>
        <h3>${cup.name}</h3>
        <div class="cup-sub">${track.name}${cup.reverse ? " · TERS" : ""}${cup.weather === "rain" ? " · YAĞMUR" : ""}</div>
        <div class="cup-tags"><i>${THEME_TAG[track.theme] || ""}</i>${cup.hazards ? `<i>ENGEL ${"▲".repeat(cup.hazards)}</i>` : ""}${cup.width ? "<i>DAR YOL</i>" : ""}</div>
        <div class="cup-meta">
          <span><b>${cup.laps}</b> TUR</span>
          <span>ZORLUK <b>${"◆".repeat(cup.diff)}</b></span>
          <span>ÖDÜL <b>◈ ${Math.round(cup.reward * curDiff().rew)}</b></span>
          <span>EN İYİ <b>${rec.best ? U.formatTime(rec.best) : "--"}</b></span>
        </div>
        <div class="cup-stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>
        ${locked ? '<span class="cup-lock">🔒</span>' : '<span class="cup-go">▶</span>'}
      `;
      if (!locked) el.addEventListener("click", () => { Sound.click(); startRace(cup); });
      else el.addEventListener("click", () => toast("Önce " + cupById(cup.req).name + " kupasında ilk 3'e gir"));
      list.appendChild(el);
    }
  }

  /* ============================================================
     RACE STATE
     ============================================================ */
  let race = null;
  let raceScene = null;
  let raceParticles = null;
  let skids = null;
  let sunLight = null;
  let track = null;
  let hemi = null, hemiBase = 1, rain = null, lightning = null;

  function makeRain(scene) {
    const COUNT = 700, pos = new Float32Array(COUNT * 6), off = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) { off[i * 3] = (Math.random() - 0.5) * 60; off[i * 3 + 1] = Math.random() * 28; off[i * 3 + 2] = (Math.random() - 0.5) * 60; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaac8ff, transparent: true, opacity: 0.38, fog: false, depthWrite: false }));
    m.frustumCulled = false;
    scene.add(m);
    return { m, off, COUNT, pos, geo };
  }
  function updateRain(dt) {
    if (!rain) return;
    const { off, COUNT, pos } = rain;
    for (let i = 0; i < COUNT; i++) {
      off[i * 3 + 1] -= 34 * dt;
      if (off[i * 3 + 1] < 0) { off[i * 3 + 1] += 28; off[i * 3] = (Math.random() - 0.5) * 60; off[i * 3 + 2] = (Math.random() - 0.5) * 60; }
      const x = camera.position.x + off[i * 3], y = off[i * 3 + 1], z = camera.position.z + off[i * 3 + 2];
      pos[i * 6] = x; pos[i * 6 + 1] = y; pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x - 0.15; pos[i * 6 + 4] = y + 0.95; pos[i * 6 + 5] = z;
    }
    rain.geo.attributes.position.needsUpdate = true;
    // şimşek
    lightning.t -= dt;
    if (lightning.t <= 0) { lightning.flash = 1; lightning.t = 7 + Math.random() * 9; }
    lightning.flash = Math.max(0, lightning.flash - dt * 2.6);
    const f = lightning.flash > 0.6 ? 1 : lightning.flash * 0.6;
    track.sky.material.uniforms.uFlash.value = f;
    if (hemi) hemi.intensity = hemiBase + f * 2.2;
  }

  const AI_NAMES = ["KEREM", "ELİF", "DENİZ", "MERT", "ZEYNEP", "CAN", "SELİN", "BORA"];

  function buildRaceCar(def, color, isPlayer, gridIdx, look) {
    const built = Cars.build(def, Object.assign({ color, lod: isPlayer ? 0 : 1 }, look || {}));
    raceScene.add(built.group);
    return {
      mesh: built, isPlayer, def, color,
      x: 0, z: 0, heading: 0, speed: 0, latVel: 0, slip: 0,
      nitro: 0.35, drifting: false, hint: -1, t: 0, prevT: 0,
      lapCount: 0, progress: 0, rank: gridIdx + 1,
      input: { steer: 0, throttle: 0, brake: 0, drift: false, nitro: false },
      brain: isPlayer ? null : AI.makeBrain(track, Math.random, { skill: Math.min(1.08, race.cup.aiSkill * curDiff().ai) }),
      steerVis: 0, wheelSpin: 0, finished: false, finishTime: 0,
      name: isPlayer ? "SEN" : AI_NAMES[gridIdx % AI_NAMES.length],
      shake: 0, look: look || null,
    };
  }

  function startRace(cup) {
    Sound.init();
    Sound.click();
    hideScreens();
    $("hud").classList.remove("hidden");
    $("touch").classList.toggle("hidden", !U.isTouch());
    $("rotateHint").classList.toggle("hidden", !(U.isTouch() && window.innerHeight > window.innerWidth));
    appMode = "race";

    // rebuild scene
    if (raceScene) { disposeObj(raceScene); raceScene.clear(); }
    raceScene = new THREE.Scene();
    raceScene.environment = envMap;
    track = Track.build(raceScene, cup.track, {
      reverse: !!cup.reverse, hazards: cup.hazards || 0, widthMul: cup.width || 1,
      lowQuality: save.settings.quality === "low" || (save.settings.quality === "auto" && isMobile),
    });
    raceScene.fog = new THREE.FogExp2(track.fog.color, track.fog.density * (cup.weather === "rain" ? 1.4 : 1));
    Scenery.U.uCheer.value = 0.7;

    // lights (temaya göre)
    const L = track.light;
    hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiInt);
    hemiBase = L.hemiInt;
    raceScene.add(hemi);
    const amb = new THREE.AmbientLight(L.amb, L.ambInt);
    raceScene.add(amb);
    sunLight = new THREE.DirectionalLight(L.sun, L.sunInt);
    sunLight.position.set(-track.sunDir[0] * 90, 70, -track.sunDir[2] * 90);
    rain = cup.weather === "rain" ? makeRain(raceScene) : null;
    lightning = { t: 6 + Math.random() * 6, flash: 0 };
    if (renderer.shadowMap.enabled) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      const sc = sunLight.shadow.camera;
      sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 1; sc.far = 220;
      sunLight.shadow.bias = -0.0006;
    }
    raceScene.add(sunLight);
    raceScene.add(sunLight.target);

    raceParticles = FX.makeParticles(raceScene, 520);
    raceParticles.material.uniforms.uScale.value = renderer.getPixelRatio() * Math.max(0.75, perf.scale);
    skids = FX.makeSkids(raceScene, 520);

    race = {
      cup, track, laps: cup.laps, phase: "countdown", countdown: 3.6,
      time: 0, cars: [], player: null, lapStart: 0, bestLap: Infinity,
      finishTimer: 0, finalRank: 0, countdownShown: "",
      tutorialTimer: 0, timeScale: 1,
    };

    const defs = Cars.DEFS;
    const aiPool = defs.slice().sort((a, b) => Math.abs(a.tier - cup.diff) - Math.abs(b.tier - cup.diff) || a.tier - b.tier).slice(0, 4);
    const usedColors = [0xff4d1a, 0x29e7ff, 0xb02dff, 0xffd34d, 0x29ff9c, 0xff2d78];
    // 5 AI + player, player last on the grid
    for (let i = 0; i < 5; i++) {
      const def = aiPool[i % aiPool.length];
      const c = buildRaceCar(def, usedColors[(i + 2) % usedColors.length], false, i);
      placeOnGrid(c, i);
      race.cars.push(c);
    }
    const pDef = effectiveDef(defs[selIdx()] || defs[0]);
    const pColor = save.carColors[pDef.id] !== undefined ? save.carColors[pDef.id] : pDef.colors[0];
    const player = buildRaceCar(pDef, pColor, true, 5, carLook(pDef.id));
    placeOnGrid(player, 5);
    race.cars.push(player);
    race.player = player;

    // camera snap behind player
    const fx = Math.sin(player.heading), fz = Math.cos(player.heading);
    camera.position.set(player.x - fx * 8, 3.2, player.z - fz * 8);
    camera.lookAt(player.x + fx * 6, 1, player.z + fz * 6);

    $("lapTotal").textContent = cup.laps;
    $("posOf").textContent = "/" + race.cars.length;
    $("bestLap").textContent = "--:--.--";
    race.lapStart = 0;
    computeMinimapFrame();

    Sound.stopMusic();
    Sound.startEngine();
    startCountdown();
  }

  function placeOnGrid(car, idx) {
    // grid sits behind the start line; idx 0 is pole
    const t = 1 - (6 + idx * 7) / track.length;
    const s = track.sampleAt(t);
    const lateral = idx % 2 === 0 ? -2.9 : 2.9;
    car.x = s.x + s.nx * lateral;
    car.z = s.z + s.nz * lateral;
    car.heading = Math.atan2(s.tx, s.tz);
    car.t = t; car.prevT = t;
    car.hint = Math.floor(t * track.N);
    car.mesh.group.position.set(car.x, 0, car.z);
    car.mesh.group.rotation.y = car.heading;
  }

  function startCountdown() {
    race.phase = "countdown";
    race.countdown = 3.6;
    $("countdown").classList.remove("hidden");
    showTutorial();
  }

  function showTutorial() {
    const first = !save.cups["cup1"];
    const tut = $("tutorial");
    if (!first) { tut.classList.add("hidden"); return; }
    tut.classList.remove("hidden");
    $("tutTitle").textContent = "GAZ OTOMATİK";
    $("tutText").textContent = "Sadece direksiyon kullan · DRIFT ile nitro doldur";
    race.tutorialTimer = 4.5;
  }

  /* ============================================================
     PHYSICS
     ============================================================ */
  function stepCar(car, dt, input) {
    car.slickT = Math.max(0, (car.slickT || 0) - dt);
    car.gripMul = (race.cup.weather === "rain" ? 0.9 : 1) * (car.slickT > 0 ? 0.42 : 1);
    const yawRate = Physics.step(car, dt, input, track, {
      onWall: (impact, px, pz, ox, oz) => {
        car.shake = Math.min(1, impact / 18);
        if (car.isPlayer) {
          raceParticles.sparks(px, 0.4, pz, ox, oz, Math.min(10, 3 + impact));
          Sound.playHit(U.clamp(impact / 16, 0.2, 1));
          if (navigator.vibrate) navigator.vibrate(Math.min(60, 12 + impact * 2));
        }
      },
    });

    /* ---- pist bölgeleri: hız pedi / kaygan / kum ---- */
    const zt = track.zoneAt(car.hint, car.lateral || 0);
    if (zt === "boost") {
      car.speed = Math.min(car.speed + 34 * dt, car.def.topSpeed * 1.3);
      car.nitro = Math.min(1, car.nitro + 0.3 * dt);
      if (!car.inBoost && car.isPlayer) { Sound.playNitro(); toast("HIZ PEDİ!"); camShake = Math.max(camShake, 0.35); }
      car.inBoost = true;
    } else car.inBoost = false;
    if (zt === "slick" && car.isPlayer) {
      if (car.slickT <= 0) { car.latVel += (Math.random() - 0.5) * 7; toast(Track.TRACKS[race.cup.track].theme === "city" || Track.TRACKS[race.cup.track].theme === "harbor" ? "YAĞ LEKESİ!" : "ISLAK ZEMİN!"); }
      car.slickT = 0.9;
    }
    if (zt === "sand") car.speed *= 1 - 0.8 * dt;
    if (car.isPlayer) {
      const hit = track.collideObstacles(car);
      if (hit) {
        car.shake = Math.min(1, hit.impact / 18);
        raceParticles.sparks(hit.x, 0.5, hit.z, hit.nx, hit.nz, hit.soft ? 3 : Math.min(10, 4 + hit.impact * 0.4));
        Sound.playHit(U.clamp(hit.impact / 16, 0.2, 1));
        if (navigator.vibrate) navigator.vibrate(hit.soft ? 10 : 40);
      }
    }

    /* ---- visuals ---- */
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const rx = Math.cos(car.heading), rz = -Math.sin(car.heading);

    tickRainbow(car);
    car.steerVis = U.damp(car.steerVis, input.steer, 10, dt);
    car.wheelSpin -= car.speed * dt / 0.33;
    car.mesh.mats.tail.color.setHex(input.brake ? 0xff8090 : 0xff2233);
    car.mesh.group.position.set(car.x, 0, car.z);
    car.mesh.group.rotation.y = car.heading;
    car.mesh.group.rotation.z = U.clamp(-car.latVel * 0.006 + yawRate * 0.01, -0.05, 0.05);
    car.mesh.group.rotation.x = U.clamp(-car.lastAccel * 0.002, -0.03, 0.03);
    for (const w of car.mesh.wheels) {
      w.spin.rotation.x = car.wheelSpin;
      if (w.isFront) w.pivot.rotation.y = car.steerVis * 0.42;
    }

    if (car.usingNitro && car.isPlayer) {
      const ex = car.x - fx * 2.2, ez = car.z - fz * 2.2;
      const fc = flameColors(car.look);
      raceParticles.nitro(ex + rx * 0.32, 0.25, ez + rz * 0.32, fx, fz, fc[0]);
      raceParticles.nitro(ex - rx * 0.32, 0.25, ez - rz * 0.32, fx, fz, fc[1]);
    }
    if (car.drifting && car.isPlayer) {
      const bx = car.x - fx * 1.4, bz = car.z - fz * 1.4;
      raceParticles.smoke(bx + rx * 0.86, 0.15, bz + rz * 0.86, 1);
      raceParticles.smoke(bx - rx * 0.86, 0.15, bz - rz * 0.86, 1);
      skids.wheel(bx + rx * 0.86, bz + rz * 0.86, 1, true, elapsed);
      skids.wheel(bx - rx * 0.86, bz - rz * 0.86, -1, true, elapsed);
    } else if (car.isPlayer && car.speed > 3) {
      const bx = car.x - fx * 1.4, bz = car.z - fz * 1.4;
      skids.wheel(bx + rx * 0.86, bz + rz * 0.86, 1, false, elapsed);
      skids.wheel(bx - rx * 0.86, bz - rz * 0.86, -1, false, elapsed);
    }

    if (car.isPlayer && car.offroad) car.shake = Math.max(car.shake, 0.12);

    car.mesh.under.material.opacity = 0.55 + Math.sin(elapsed * 4 + car.hint) * 0.08;
    car.mesh.pool.material.opacity = 0.4;
    return yawRate;
  }

  function carCollisions() {
    const cars = race.cars;
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i], b = cars[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        const min = 2.7;
        if (d2 > min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, nz = dz / d;
        const push = (min - d) / 2;
        a.x -= nx * push; a.z -= nz * push;
        b.x += nx * push; b.z += nz * push;
        const rel = Math.abs(a.speed - b.speed);
        a.speed *= 0.985; b.speed *= 0.985;
        if (rel > 8 && (a.isPlayer || b.isPlayer)) {
          const p = a.isPlayer ? a : b;
          p.shake = Math.max(p.shake, 0.25);
          Sound.playHit(0.3);
        }
      }
    }
  }

  /* ============================================================
     RACE UPDATE
     ============================================================ */
  function updateRace(dt) {
    if (!race) return;

    if (race.phase === "countdown") {
      race.countdown -= dt;
      const n = Math.ceil(race.countdown - 0.6);
      const label = race.countdown > 0.6 ? String(Math.max(1, Math.min(3, n))) : "GO!";
      if (label !== race.countdownShown) {
        race.countdownShown = label;
        const el = $("countdownText");
        el.textContent = label;
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
        Sound.beep(label === "GO!" ? 880 : 440);
        const lights = track.group.userData.startLights;
        if (lights) {
          const idx = label === "GO!" ? 3 : 4 - parseInt(label, 10);
          lights.forEach((m, i) => m.color.set(i < idx ? (label === "GO!" ? 0x2dff6a : 0xff2222) : 0x2a0a0a));
        }
      }
      if (race.countdown <= 0.6 && race.phase === "countdown" && race.countdownShown === "GO!") {
        // allow GO shortly after
      }
      if (race.countdown <= 0) {
        race.phase = "racing";
        $("countdown").classList.add("hidden");
      }
      // idle engine
      Sound.updateEngine(0.02, 0.1, false, 0);
      return;
    }

    track.update(elapsed, dt);
    updateRain(dt);
    if (race.phase !== "racing") {
      if (race.phase === "finished") {
        race.finishTimer -= dt;
        race.timeScale = U.damp(race.timeScale, 0.35, 4, dt);
        if (race.finishTimer <= 0) showResults();
      }
      return;
    }

    dt *= race.timeScale;
    race.time += dt;

    const player = race.player;
    // player input
    const pin = readPlayerInput(dt);
    player.input = pin;

    for (const car of race.cars) {
      let input = car.input;
      if (!car.isPlayer) {
        input = AI.drive(car.brain, car, track, dt, {
          rubber: U.clamp(1 + (player.progress - car.progress) * 0.02, curDiff().rub[0] - 0.01, curDiff().rub[1] + 0.03),
          speedMul: U.clamp(1 + (player.progress - car.progress) * 0.01, curDiff().rub[0], curDiff().rub[1]),
        });
        car.input = input;
      }
      stepCar(car, dt, input);
    }
    carCollisions();

    // ranks
    const sorted = race.cars.slice().sort((a, b) => b.progress - a.progress);
    sorted.forEach((c, i) => (c.rank = i + 1));

    // player lap logic (grid starts behind the line: first crossing begins lap 1)
    const p = player;
    if (p.lapCount > 0 && p.lapCount !== p._lastCount) {
      p._lastCount = p.lapCount;
      const lapT = race.time - race.lapStart;
      if (p.lapCount === 1) {
        race.lapStart = race.time;
      } else {
        if (lapT > 3) {
          if (lapT < race.bestLap) race.bestLap = lapT;
          $("bestLap").textContent = U.formatTime(race.bestLap);
          if (p.lapCount <= race.laps) {
            Sound.playLap();
            toast(`TUR ${p.lapCount} · ${U.formatTime(lapT)}`);
          }
        }
        race.lapStart = race.time;
      }
    }
    if (p.lapCount >= race.laps + 1 && !p.finished) {
      p.finished = true;
      p.finishTime = race.time;
      race.finalRank = p.rank;
      Scenery.U.uCheer.value = 1.5;
      race.phase = "finished";
      race.finishTimer = 1.6;
      race.timeScale = 1;
      toast(p.rank === 1 ? "ZAFER!" : `${p.rank}. SIRA`);
    if (p.rank === 1) {
      Sound.playWin();
      for (let i = 0; i < 8; i++) raceParticles.confetti(p.x, 4 + Math.random() * 4, p.z, [0xff4d1a, 0x29e7ff, 0xffd34d, 0x29ff9c][i % 4]);
    } else Sound.playLose();
    }

    // audio
    const speed01 = U.clamp(p.speed / p.def.topSpeed, 0, 1.3);
    Sound.updateEngine(speed01, 0.15 + speed01 * 0.85, p.drifting, U.clamp(Math.abs(p.latVel) / 10, 0, 1));

    updateCamera(dt);
    track.update(elapsed, dt);
    updateRain(dt);
    raceParticles.update(dt);
    skids.update(elapsed);

    // tutorial timer
    if (race.tutorialTimer > 0) {
      race.tutorialTimer -= dt;
      if (race.tutorialTimer <= 0) $("tutorial").classList.add("hidden");
    }
  }

  /* ============================================================
     CAMERA
     ============================================================ */
  let camShake = 0;
  function updateCamera(dt) {
    const p = race.player;
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
    const speed01 = U.clamp(p.speed / p.def.topSpeed, 0, 1.4);
    const back = 6.6 + speed01 * 1.6;
    const height = 2.5 + speed01 * 0.5;
    const desiredX = p.x - fx * back;
    const desiredZ = p.z - fz * back;

    const k = 6.5;
    camera.position.x = U.damp(camera.position.x, desiredX, k, dt);
    camera.position.z = U.damp(camera.position.z, desiredZ, k, dt);
    camera.position.y = U.damp(camera.position.y, height, k, dt);

    const lookX = p.x + fx * 7;
    const lookZ = p.z + fz * 7;
    const lookY = 0.9;

    camShake = Math.max(0, camShake - dt * 2.2);
    if (p.shake > 0) { camShake = Math.max(camShake, p.shake); p.shake = 0; }
    if (save.settings.shake === false) camShake = 0;
    const shakeAmt = camShake * 0.35;
    camera.position.x += (Math.random() - 0.5) * shakeAmt;
    camera.position.y += (Math.random() - 0.5) * shakeAmt * 0.6;
    camera.position.z += (Math.random() - 0.5) * shakeAmt;

    camera.lookAt(lookX, lookY, lookZ);

    const targetFov = 58 + speed01 * 14 + (p.nitro > 0 && p.input.nitro ? 6 : 0);
    camera.fov = U.damp(camera.fov, targetFov, 4, dt);
    camera.updateProjectionMatrix();
    composer.params.uSpeed.value = U.damp(composer.params.uSpeed.value, U.clamp(speed01 * 0.9, 0, 1), 3, dt);

    if (sunLight) {
      sunLight.position.set(p.x - 60, 70, p.z - 40);
      sunLight.target.position.set(p.x, 0, p.z);
    }
  }

  /* ============================================================
     INPUT
     ============================================================ */
  const keys = {};
  const touch = { steer: 0, drift: 0, brake: 0, nitro: 0 };
  let steerSmooth = 0;

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    keys[e.code] = true;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
    if (e.code === "Escape" || e.code === "KeyP") togglePause();
    if (e.code === "KeyR" && race && (race.phase === "racing" || race.phase === "finished")) startRace(race.cup);
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });
  window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

  document.querySelectorAll("#touch .tbtn").forEach((btn) => {
    const act = btn.dataset.act;
    const on = (e) => {
      e.preventDefault();
      touch[act] = 1;
      btn.classList.add("pressed");
      if (btn.setPointerCapture) btn.setPointerCapture(e.pointerId);
    };
    const off = () => { touch[act] = 0; btn.classList.remove("pressed"); };
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointercancel", off);
    btn.addEventListener("lostpointercapture", off);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  });

  /* ---------------- virtual joystick ---------------- */
  (function setupJoystick() {
    const el = $("joystick");
    const knob = $("stickKnob");
    if (!el || !knob) return;
    let active = false, pid = null;
    const R = 46;
    const apply = (dx, dy) => {
      const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const dead = 0.1;
      const raw = dx / R;
      const mag = Math.max(0, (Math.abs(raw) - dead) / (1 - dead));
      touch.steer = Math.sign(raw) * mag;
      touch.brakeFromJoy = dy / R > 0.55 ? 1 : 0;
    };
    const move = (e) => {
      if (!active || e.pointerId !== pid) return;
      const r = el.getBoundingClientRect();
      apply(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    };
    const end = (e) => {
      if (e.pointerId !== pid) return;
      active = false; pid = null;
      touch.steer = 0; touch.brakeFromJoy = 0;
      knob.style.transform = "translate(0px, 0px)";
      el.classList.remove("active");
    };
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      active = true; pid = e.pointerId;
      el.setPointerCapture(e.pointerId);
      el.classList.add("active");
      const r = el.getBoundingClientRect();
      apply(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    });
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("lostpointercapture", end);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  })();

  function readPlayerInput(dt) {
    // "intent": +1 = player wants to go right on screen.
    let intent = 0;
    if (keys.ArrowLeft || keys.KeyA) intent -= 1;
    if (keys.ArrowRight || keys.KeyD) intent += 1;
    intent += touch.steer;
    if (save.settings.tilt) intent += tiltValue;
    intent = U.clamp(intent, -1, 1);
    // heading grows toward +x which is screen-LEFT from the chase camera,
    // so the physics steer is the opposite of the player intent.
    steerSmooth = U.damp(steerSmooth, -intent, 12, dt || 1 / 60);
    return {
      steer: steerSmooth,
      throttle: 1,
      brake: keys.ArrowDown || keys.KeyS || touch.brake || touch.brakeFromJoy ? 1 : 0,
      drift: !!(keys.Space || touch.drift),
      nitro: !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyN || touch.nitro),
    };
  }

  /* ============================================================
     HUD
     ============================================================ */
  const hudCache = {};
  function setText(id, value) {
    if (hudCache[id] === value) return;
    hudCache[id] = value;
    $(id).textContent = value;
  }

  let minimapPath = null;
  function drawMinimap() {
    const cv = $("minimap");
    const g = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    if (!track) return;
    const pad = 22;
    const map = (p) => [pad + (p.x + 0.5) * (W - pad * 2), pad + (p.y + 0.5) * (H - pad * 2)];
    if (!minimapPath) {
      minimapPath = new Path2D();
      const pts = track.minimap.points;
      const [x0, y0] = map(pts[0]);
      minimapPath.moveTo(x0, y0);
      for (let i = 1; i < pts.length; i += 2) {
        const [x, y] = map(pts[i]);
        minimapPath.lineTo(x, y);
      }
      minimapPath.closePath();
    }
    g.lineJoin = "round";
    g.strokeStyle = "rgba(255,255,255,.16)";
    g.lineWidth = 7;
    g.stroke(minimapPath);
    g.strokeStyle = "rgba(255,255,255,.4)";
    g.lineWidth = 1.5;
    g.stroke(minimapPath);

    for (const car of race.cars) {
      const s = track.samples[car.hint >= 0 ? car.hint : 0];
      const [x, y] = map({ x: (s.x - trackCenter.x) / trackSpan, y: (s.z - trackCenter.z) / trackSpan });
      if (car.isPlayer) {
        g.fillStyle = "#ff4d1a";
        g.shadowColor = "#ff4d1a"; g.shadowBlur = 10;
        g.beginPath(); g.arc(x, y, 5.5, 0, Math.PI * 2); g.fill();
        g.shadowBlur = 0;
      } else {
        g.fillStyle = "rgba(255,255,255,.85)";
        g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
      }
    }
  }
  let trackCenter = { x: 0, z: 0 }, trackSpan = 1;
  function computeMinimapFrame() {
    const pts = track.samples;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    trackSpan = Math.max(maxX - minX, maxZ - minZ) || 1;
    trackCenter = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
    minimapPath = null;
  }

  let hudTimerAcc = 0;
  function updateHUD(dt) {
    if (!race || !race.player) return;
    const p = race.player;
    const kmh = Math.round(p.speed * 3.6);
    hudTimerAcc += dt;
    setText("speedVal", String(kmh));
    setText("posNum", String(p.rank));
    setText("lapNum", String(U.clamp(p.lapCount, 1, race.laps)));
    setText("raceTime", U.formatTime(race.time));
    setText("lapTime", "TUR " + U.formatTime(Math.max(0, race.time - race.lapStart)));
    $("nitroFill").style.width = (p.nitro * 100).toFixed(1) + "%";
    $("nitroFill").parentElement.classList.toggle("full", p.nitro > 0.98);
    if (hudTimerAcc > 0.1) {
      hudTimerAcc = 0;
      drawMinimap();
    }
  }

  /* ============================================================
     PAUSE / RESULTS
     ============================================================ */
  function togglePause() {
    if (!race || race.phase === "countdown") return;
    if (race.phase === "racing") {
      race.phase = "paused";
      showScreen("screenPause");
      $("pauseMusic").checked = Sound.musicOn;
      $("pauseSfx").checked = Sound.sfxOn;
      Sound.stopEngine();
      Sound.pause();
    } else if (race.phase === "paused") {
      race.phase = "racing";
      hideScreens();
      Sound.resume();
      Sound.startEngine();
    }
  }
  $("pauseBtn").addEventListener("click", togglePause);
  $("resumeBtn").addEventListener("click", togglePause);
  $("restartBtn").addEventListener("click", () => { hideScreens(); Sound.resume(); startRace(race.cup); });
  $("quitBtn").addEventListener("click", () => { hideScreens(); Sound.resume(); quitRace(); });
  $("pauseMusic").addEventListener("change", (e) => Sound.setMusicOn(e.target.checked));
  $("pauseSfx").addEventListener("change", (e) => Sound.setSfxOn(e.target.checked));

  function quitRace() {
    Sound.stopEngine();
    Sound.startMusic();
    $("hud").classList.add("hidden");
    $("touch").classList.add("hidden");
    $("countdown").classList.add("hidden");
    appMode = "menu";
    race = null;
    if (raceScene) { disposeObj(raceScene); raceScene.clear(); raceScene = null; }
    track = null;
    showScreen("screenRace");
    renderCupList();
  }

  function showResults() {
    const p = race.player;
    const pos = race.finalRank || p.rank;
    const stars = pos === 1 ? 3 : pos <= 3 ? 2 : 1;
    const cup = race.cup;
    const prev = save.cups[cup.id] || { stars: 0, best: null };
    const newStars = Math.max(prev.stars || 0, stars);
    const best = prev.best ? Math.min(prev.best, p.finishTime) : p.finishTime;
    save.cups[cup.id] = { stars: newStars, best };
    if (race.bestLap < Infinity && (!save.bestLap || race.bestLap < save.bestLap)) save.bestLap = race.bestLap;
    if (pos === 1) save.wins += 1;

    const posMul = [1, 0.45, 0.2, 0.08, 0.06, 0.05][pos - 1] || 0.05;
    const earned = Math.round((cup.reward || 600) * posMul * curDiff().rew);
    save.credits += earned;

    persist();
    refreshMenuInfo();

    $("finishLabel").textContent = pos === 1 ? "YARIŞI KAZANDIN" : "YARIŞ BİTTİ";
    $("resultPos").textContent = pos + ".";
    $("resultTime").textContent = U.formatTime(p.finishTime);
    $("resultBest").textContent = U.formatTime(race.bestLap);
    $("resultReward").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
    $("resultCredits").textContent = "◈ +" + earned;

    // final standings
    const standings = $("resultStandings");
    standings.innerHTML = "";
    const order = race.cars.slice().sort((a, b) => b.progress - a.progress);
    order.forEach((c, i) => {
      const row = document.createElement("div");
      row.className = "standing-row" + (c.isPlayer ? " me" : "");
      row.innerHTML = `<b>${i + 1}</b><span class="st-name">${c.isPlayer ? "SEN" : c.name}</span><span class="st-car">${c.def.name}</span>`;
      standings.appendChild(row);
    });
    showScreen("screenResults");
    $("hud").classList.add("hidden");
    $("touch").classList.add("hidden");
    Sound.stopEngine();
    Sound.startMusic();
    race.phase = "results";
  }

  $("resultNext").addEventListener("click", () => { hideScreens(); quitRace(); renderCupList(); });
  $("resultRetry").addEventListener("click", () => { hideScreens(); startRace(race.cup); });

  /* ============================================================
     TOAST
     ============================================================ */
  let toastTimer = null;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 1900);
  }

  /* ============================================================
     SCREENS WIRING
     ============================================================ */
  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => {
      Sound.init();
      Sound.click();
      const dest = btn.dataset.goto;
      if (dest === "race") {
        showScreen("screenRace");
        renderCupList();
      } else if (dest === "shop") {
        showScreen("screenShop");
        renderShop(shopTab);
      } else if (dest === "garage") {
        showScreen("screenGarage");
        showCar(showroom.carIndex !== undefined ? showroom.carIndex : selIdx());
        refreshGarageUI();
      } else if (dest === "settings") {
        showScreen("screenSettings");
      } else if (dest === "menu") {
        showScreen("screenMenu");
        showCar(selIdx());
        refreshMenuInfo();
      }
    });
  });

  /* ---------------- garage ---------------- */
  function refreshGarageUI() {
    const idx = showroom.carIndex || 0;
    const def = Cars.DEFS[idx];
    const unlocked = isOwned(idx);
    const eff = effectiveDef(def);
    $("carName").textContent = def.name;
    $("carClass").textContent = unlocked ? def.cls : "MAĞAZADA SATILIR";
    $("carIndex").textContent = `${idx + 1} / ${Cars.DEFS.length}`;
    $("statSpeed").style.width = eff.stats.speed + "%";
    $("statAccel").style.width = eff.stats.accel + "%";
    $("statGrip").style.width = eff.stats.grip + "%";
    $("carSelectBtn").textContent = selIdx() === idx && unlocked ? "SEÇİLİ" : unlocked ? "SEÇ" : "KİLİTLİ";
    $("carSelectBtn").disabled = !unlocked;
    $("garageCredits").textContent = "◈ " + save.credits;
    const lockNote = $("carLockNote");
    lockNote.textContent = "🔒 Mağazadan al · ◈ " + def.price.toLocaleString("tr-TR");
    lockNote.classList.toggle("hidden", unlocked);

    const row = $("colorRow");
    row.innerHTML = "";
    const curColor = save.carColors[def.id] !== undefined ? save.carColors[def.id] : def.colors[0];
    const owned = Cars.CATALOG.paint.filter((p) => save.owns[p.id]).map((p) => p.v);
    def.colors.concat(owned).forEach((c) => {
      const d = document.createElement("button");
      d.className = "color-dot" + (c === curColor ? " active" : "");
      d.style.background = "#" + c.toString(16).padStart(6, "0");
      d.addEventListener("click", () => {
        if (!unlocked) return;
        save.carColors[def.id] = c;
        persist();
        showCar(idx);
        refreshGarageUI();
      });
      row.appendChild(d);
    });
  }
  $("carPrev").addEventListener("click", () => { showCar((showroom.carIndex + Cars.DEFS.length - 1) % Cars.DEFS.length); refreshGarageUI(); });
  $("carNext").addEventListener("click", () => { showCar((showroom.carIndex + 1) % Cars.DEFS.length); refreshGarageUI(); });
  $("carSelectBtn").addEventListener("click", () => {
    const idx = showroom.carIndex;
    if (!isOwned(idx)) return;
    setSel(idx);
    persist();
    refreshGarageUI();
    Sound.click();
  });

  /* ============================================================
     SHOP
     ============================================================ */
  const UPGRADE_COST = [400, 800, 1400, 2200, 3200];
  const UPGRADE_KEYS = [
    ["speed", "MOTOR", "azami hız"],
    ["accel", "TURBO", "hızlanma"],
    ["grip", "LASTİK", "tutuş"],
    ["nitro", "NİTRO TANKI", "drift ile daha hızlı dolum, daha uzun nitro"],
  ];
  const LOOK_KEY = { finish: "finish", rim: "rim", rimcolor: "rimcolor", neon: "neon", flame: "flame", spoiler: "spoiler", kit: "kit" };
  const LOOK_DEFAULT = { finish: "gloss", rim: "klasik", rimcolor: "silver", neon: "auto", flame: "default", spoiler: "default", kit: "std" };
  let shopTab = "cars";
  let shopPreview = null; // { cat, id }  (satın almadan deneme)

  function carLevels(def) {
    if (!save.carLevels[def.id]) save.carLevels[def.id] = { speed: 0, accel: 0, grip: 0, nitro: 0 };
    return save.carLevels[def.id];
  }
  const upgradeCost = (def, level) => Math.round(UPGRADE_COST[level] * (0.6 + 0.4 * def.tier));

  // car def with purchased upgrades applied (player only)
  function effectiveDef(def) {
    const lv = save.carLevels[def.id] || {};
    const out = Object.assign({}, def);
    out.topSpeed = def.topSpeed * (1 + 0.03 * (lv.speed || 0));
    out.accel = def.accel * (1 + 0.05 * (lv.accel || 0));
    out.grip = def.grip * (1 + 0.035 * (lv.grip || 0));
    out.nitroGain = 1 + 0.14 * (lv.nitro || 0);
    out.nitroEff = 1 + 0.1 * (lv.nitro || 0);
    out.stats = {
      speed: Math.min(100, def.stats.speed + (lv.speed || 0) * 7),
      accel: Math.min(100, def.stats.accel + (lv.accel || 0) * 7),
      grip: Math.min(100, def.stats.grip + (lv.grip || 0) * 7),
    };
    return out;
  }

  // kozmetik görünüm (kayıttan + isteğe bağlı önizleme)
  function carLook(id, preview) {
    const l = Object.assign({}, save.look[id] || {});
    if (preview) l[LOOK_KEY[preview.cat]] = preview.id;
    const pick = (cat, key) => {
      const arr = Cars.CATALOG[cat];
      return arr.find((x) => x.id === (l[key] || LOOK_DEFAULT[key])) || arr[0];
    };
    return {
      finish: pick("finish", "finish").id, rimStyle: pick("rim", "rim").id, rimColor: pick("rimcolor", "rimcolor").v,
      neon: pick("neon", "neon").v, flame: pick("flame", "flame").cols, spoiler: pick("spoiler", "spoiler").id, kit: pick("kit", "kit").id,
    };
  }
  function flameColors(look) {
    const f = look && look.flame;
    if (f === "rainbow") {
      const c1 = new THREE.Color().setHSL((elapsed * 0.5) % 1, 1, 0.55), c2 = new THREE.Color().setHSL((elapsed * 0.5 + 0.5) % 1, 1, 0.6);
      return [c1.getHex(), c2.getHex()];
    }
    return f || [0x29e7ff, 0xff8a30];
  }
  function tickRainbow(car) {
    if (car && car.mesh && car.look && car.look.neon === "rainbow") car.mesh.under.material.color.setHSL((elapsed * 0.35) % 1, 1, 0.55);
  }

  function shopStat(label, v, cls) {
    return `<div class="shop-stat"><span>${label}</span><div class="stat-bar"><i class="${cls || ""}" style="width:${v}%"></i></div></div>`;
  }
  const hex = (v) => "#" + v.toString(16).padStart(6, "0");

  function itemSwatch(cat, it) {
    if (cat === "paint") return `<span class="swatch" style="background:${hex(it.v)}"></span>`;
    if (cat === "rimcolor") return `<span class="swatch" style="background:${hex(it.v)}"></span>`;
    if (cat === "neon") return it.v === "rainbow" ? '<span class="swatch" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"></span>' : `<span class="swatch" style="background:${it.v ? hex(it.v) : "#444"};box-shadow:0 0 14px ${it.v ? hex(it.v) : "#000"}"></span>`;
    if (cat === "flame") return it.cols === "rainbow" ? '<span class="swatch" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red)"></span>' : `<span class="swatch" style="background:linear-gradient(135deg,${hex(it.cols[0])},${hex(it.cols[1])})"></span>`;
    const icons = { finish: { gloss: "◐", matte: "◍", pearl: "✦", candy: "◉", chrome: "◈" }, rim: { klasik: "✻", turbo: "✺", disk: "●", cok: "✸" }, spoiler: { default: "▬", none: "∅", low: "▁", gt: "▀", big: "█", duck: "☰" }, kit: { std: "◻", scoop: "⌂", wide: "↔", both: "⌂↔" } };
    return `<span class="swatch" style="display:flex;align-items:center;justify-content:center;font-size:18px;background:rgba(255,255,255,.08)">${(icons[cat] || {})[it.id] || "◆"}</span>`;
  }

  function isEquipped(cat, it, def) {
    if (cat === "paint") return (save.carColors[def.id] !== undefined ? save.carColors[def.id] : def.colors[0]) === it.v;
    const l = save.look[def.id] || {};
    return (l[LOOK_KEY[cat]] || LOOK_DEFAULT[LOOK_KEY[cat]]) === it.id;
  }

  function previewCar() {
    const idx = selIdx();
    showCar(idx, { preview: shopPreview });
  }

  function renderShop(tab) {
    if (tab) { shopTab = tab; shopPreview = null; }
    document.querySelectorAll(".shop-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === shopTab));
    $("shopCredits").textContent = save.credits;
    const list = $("shopList");
    list.innerHTML = "";
    const sidx = selIdx(), sdef = Cars.DEFS[sidx];
    $("shopCarTag").textContent = shopTab === "cars" ? "" : sdef.name + (shopPreview ? " · ÖNİZLEME" : "");

    if (shopTab === "cars") {
      Cars.DEFS.forEach((def, i) => {
        const owned = isOwned(i);
        const card = document.createElement("div");
        card.className = "shop-card";
        card.innerHTML = `
          <div class="shop-card-top"><h3>${def.name}</h3><span class="shop-cls">${def.cls}</span></div>
          <div class="shop-stats">${shopStat("HIZ", def.stats.speed)}${shopStat("HIZLANMA", def.stats.accel)}${shopStat("TUTUŞ", def.stats.grip)}</div>
          <div class="shop-buy">
            <button class="mini-btn" data-view="${i}">GÖR</button>
            ${owned
              ? (selIdx() === i ? '<span class="owned">SEÇİLİ</span>' : `<button class="mini-btn" data-select="${i}">SEÇ</button>`)
              : `<button class="mini-btn buy" data-buy="${i}" ${save.credits < def.price ? "disabled" : ""}>◈ ${def.price.toLocaleString("tr-TR")}</button>`}
          </div>`;
        list.appendChild(card);
      });
      return;
    }

    if (!isOwned(sidx)) {
      list.innerHTML = '<p class="shop-desc" style="padding:14px">Önce bir araç sahibi ol.</p>';
      return;
    }
    if (shopTab === "tuning") {
      const lv = carLevels(sdef);
      for (const [key, label, desc] of UPGRADE_KEYS) {
        const level = lv[key] || 0;
        const cost = level < 5 ? upgradeCost(sdef, level) : 0;
        const card = document.createElement("div");
        card.className = "shop-card";
        card.innerHTML = `
          <div class="shop-card-top"><h3>${sdef.name} · ${label}</h3><span class="shop-cls">SV ${level}/5</span></div>
          <p class="shop-desc">${desc} geliştirmesi</p>
          <div class="shop-pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < level ? "on" : ""}"></i>`).join("")}</div>
          <div class="shop-buy">
            ${level >= 5 ? '<span class="owned">MAKS SEVİYE</span>'
              : `<button class="mini-btn buy" data-upgrade="${key}" ${save.credits < cost ? "disabled" : ""}>◈ ${cost.toLocaleString("tr-TR")}</button>`}
          </div>`;
        list.appendChild(card);
      }
      return;
    }

    // kozmetik sekmeleri
    const cat = shopTab;
    for (const it of Cars.CATALOG[cat]) {
      const owned = it.price === 0 || !!save.owns[it.id];
      const eq = isEquipped(cat, it, sdef);
      const card = document.createElement("div");
      card.className = "shop-card item" + (eq ? " equipped" : "");
      card.innerHTML = `
        ${itemSwatch(cat, it)}
        <div class="item-main"><h3>${it.name}</h3><span class="shop-sub">${eq ? "TAKILI" : owned ? "SAHİPSİN" : "◈ " + it.price.toLocaleString("tr-TR")}</span></div>
        <div class="item-actions">
          ${eq ? '<span class="owned">TAKILI</span>'
            : owned ? `<button class="mini-btn" data-equip="${cat}:${it.id}">TAK</button>`
            : `<button class="mini-btn" data-try="${cat}:${it.id}">DENE</button><button class="mini-btn buy" data-buyitem="${cat}:${it.id}" ${save.credits < it.price ? "disabled" : ""}>◈ ${it.price.toLocaleString("tr-TR")}</button>`}
        </div>`;
      list.appendChild(card);
    }
  }

  function equipItem(cat, id) {
    const def = Cars.DEFS[selIdx()];
    const it = Cars.CATALOG[cat].find((x) => x.id === id);
    if (!it) return;
    if (cat === "paint") save.carColors[def.id] = it.v;
    else { save.look[def.id] = save.look[def.id] || {}; save.look[def.id][LOOK_KEY[cat]] = id; }
    shopPreview = null;
    persist();
  }

  $("shopList").addEventListener("click", (e) => {
    const t = (sel) => e.target.closest(sel);
    const buy = t("[data-buy]"), sel = t("[data-select]"), up = t("[data-upgrade]"), view = t("[data-view]");
    const eqb = t("[data-equip]"), tryb = t("[data-try]"), buyi = t("[data-buyitem]");
    if (view) { showCar(+view.dataset.view); $("shopCarTag").textContent = Cars.DEFS[+view.dataset.view].name; return; }
    if (buy) {
      const i = +buy.dataset.buy;
      const def = Cars.DEFS[i];
      if (!isOwned(i) && save.credits >= def.price) {
        save.credits -= def.price;
        setOwned(i);
        setSel(i);
        persist(); Sound.click(); toast(def.name + " SATIN ALINDI");
        renderShop(); refreshMenuInfo(); showCar(i);
      }
    } else if (sel) {
      setSel(+sel.dataset.select);
      persist(); Sound.click(); renderShop(); showCar(selIdx());
    } else if (up) {
      const def = Cars.DEFS[selIdx()];
      const lv = carLevels(def);
      const level = lv[up.dataset.upgrade] || 0;
      const cost = upgradeCost(def, level);
      if (level < 5 && save.credits >= cost) {
        save.credits -= cost;
        lv[up.dataset.upgrade] = level + 1;
        persist(); Sound.click(); toast("GELİŞTİRME TAMAM");
        renderShop(); refreshMenuInfo();
      }
    } else if (tryb) {
      const [cat, id] = tryb.dataset.try.split(":");
      shopPreview = { cat, id };
      Sound.click();
      if (cat === "paint") showCar(selIdx(), { color: Cars.CATALOG.paint.find((x) => x.id === id).v });
      else previewCar();
      $("shopCarTag").textContent = Cars.DEFS[selIdx()].name + " · ÖNİZLEME";
    } else if (eqb) {
      const [cat, id] = eqb.dataset.equip.split(":");
      equipItem(cat, id); Sound.click(); renderShop(); showCar(selIdx());
    } else if (buyi) {
      const [cat, id] = buyi.dataset.buyitem.split(":");
      const it = Cars.CATALOG[cat].find((x) => x.id === id);
      if (it && !save.owns[it.id] && save.credits >= it.price) {
        save.credits -= it.price;
        save.owns[it.id] = true;
        equipItem(cat, id);
        Sound.click(); toast(it.name + " TAKILDI");
        renderShop(); refreshMenuInfo(); showCar(selIdx());
      }
    }
  });

  document.querySelectorAll(".shop-tab").forEach((b) => {
    b.addEventListener("click", () => { Sound.click(); renderShop(b.dataset.tab); showCar(selIdx()); });
  });

  /* ---- günlük ödül ---- */
  $("dailyBtn").addEventListener("click", () => {
    const today = new Date().toISOString().slice(0, 10);
    if (save.lastDaily === today) { toast("BUGÜNKÜ ÖDÜLÜ ALDIN · YARIN GEL"); return; }
    const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    save.dailyStreak = save.lastDaily === y ? Math.min(7, (save.dailyStreak || 0) + 1) : 1;
    const gift = 300 * save.dailyStreak;
    save.lastDaily = today;
    save.credits += gift;
    persist(); Sound.playWin(); toast(`GÜNLÜK ÖDÜL ◈ ${gift} · ${save.dailyStreak}. GÜN`);
    $("shopCredits").textContent = save.credits; refreshMenuInfo();
  });

  /* ============================================================
     ADAPTIVE QUALITY
     ============================================================ */
  function adaptQuality(dt) {
    if (qualitySetting() !== "auto") return;
    perf.frames++;
    perf.acc += dt;
    if (perf.frames < 45) return;
    const avg = perf.acc / perf.frames;
    perf.frames = 0; perf.acc = 0;
    if (avg > 0.028 && perf.scale > 0.62) {
      perf.scale = Math.max(0.62, perf.scale - 0.12);
      resize();
    } else if (avg < 0.0145 && perf.scale < perf.maxScale) {
      perf.scale = Math.min(perf.maxScale, perf.scale + 0.06);
      resize();
    }
  }

  /* ============================================================
     MAIN LOOP
     ============================================================ */
  function animate() {
    requestAnimationFrame(animate);
    const rawDt = Math.min(clock.getDelta(), 0.05);
    elapsed += rawDt;

    if (appMode === "race" && race) {
      updateRace(rawDt);
      if (race.phase !== "paused" && race.phase !== "results") updateHUD(rawDt);
      composer.render(raceScene, camera, elapsed);
    } else {
      // showroom
      composer.params.uSpeed.value = 0;
      showroom.angle += rawDt * 0.22;
      showroom.carGroup.rotation.y = showroom.angle;
      const menu = document.getElementById("screenMenu").classList.contains("active");
      const shopOpen = document.getElementById("screenShop").classList.contains("active");
      const portrait = window.innerHeight > window.innerWidth;
      const target = menu
        ? { x: 0, y: 2.4, z: 10.4, lookX: 0, lookY: 1.0 }
        : shopOpen
          ? (portrait ? { x: 0, y: 2.2, z: 11.5, lookX: 0, lookY: -0.2 } : { x: 0, y: 2.0, z: 9.6, lookX: 3.0, lookY: 0.7 })
          : { x: 0, y: 2.0, z: 8.6, lookX: -2.3, lookY: 0.7 };
      if (showroom.car && showroom.carLook && showroom.carLook.neon === "rainbow") showroom.car.under.material.color.setHSL((elapsed * 0.35) % 1, 1, 0.55);
      showroomCam.position.x = U.damp(showroomCam.position.x, target.x, 3, rawDt);
      showroomCam.position.y = U.damp(showroomCam.position.y, target.y, 3, rawDt);
      showroomCam.position.z = U.damp(showroomCam.position.z, target.z, 3, rawDt);
      showroomCam.lookAt(target.lookX, target.lookY, 0);
      showroomCam.aspect = camera.aspect;
      showroomCam.updateProjectionMatrix();
      composer.render(showroom.scene, showroomCam, elapsed);
    }
    adaptQuality(rawDt);
  }

  /* ============================================================
     BOOT
     ============================================================ */
  function showFatal(msg) {
    let el = document.getElementById("fatalOverlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "fatalOverlay";
      document.getElementById("app").appendChild(el);
    }
    el.textContent += msg + "\n";
  }
  window.addEventListener("error", (e) => {
    showFatal("HATA: " + (e.message || "bilinmeyen") + "  [" + String(e.filename || "").split("/").pop() + ":" + e.lineno + "]");
  });
  window.addEventListener("unhandledrejection", (e) => showFatal("HATA: " + String(e.reason)));

  function boot() {
    applySettings();
    refreshMenuInfo();
    showCar(selIdx());
    renderCupList();
    resize();
    composer.params.uBloom.value = 0.85;
    composer.params.uExposure.value = 1.12;
    // title screen first
    showScreen("screenMenu");
    animate();

    // audio unlock on first gesture
    const unlock = () => {
      Sound.init();
      Sound.setMusicVolume(save.settings.music / 100);
      Sound.setSfxVolume(save.settings.sfx / 100);
      Sound.startMusic();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    document.addEventListener("visibilitychange", () => {
      appVisible(!document.hidden);
    });

    // also called from the Android wrapper on pause/resume/stop
    window.__VIRA_APP_VISIBLE = appVisible;
    function appVisible(visible) {
      if (!visible) {
        if (race && race.phase === "racing") togglePause();
        Sound.pause();
      } else {
        if (!(race && race.phase === "paused")) Sound.resume();
      }
    }

    // debug hook for automated tests
    window.__VIRA = {
      get state() { return { race, appMode, save }; },
      get track() { return track; },
      startRace: (id) => startRace(cupById(id || "cup1")),
      quit: () => { hideScreens(); Sound.resume(); quitRace(); },
      onAndroidBack: () => {
        if (race && (race.phase === "racing" || race.phase === "paused")) { togglePause(); return true; }
        return false;
      },
      input: touch,
      keys,
      setQualityScale: (s) => { perf.scale = s; resize(); },
      finishRace: () => { if (race) { race.player.lapCount = race.laps + 1; } },
    };
  }

  boot();
})();
