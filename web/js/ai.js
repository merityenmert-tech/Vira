/* ============================================================
   VIRA · opponent AI
   ============================================================ */
(function () {
  "use strict";

  const AI = {};

  AI.makeBrain = (track, rng, params = {}) => ({
    lineOffset: U.range(rng, -2.6, 2.6),
    targetOffset: U.range(rng, -2.6, 2.6),
    skill: params.skill || 0.85,
    wobblePhase: rng() * Math.PI * 2,
    wobbleSpeed: U.range(rng, 0.2, 0.5),
    nitroHold: 0,
    mistakeTimer: U.range(rng, 6, 16),
    mistake: 0,
    lateral: 0,
  });

  /**
   * drive a car: returns { steer, throttle, brake, drift, nitro }
   * car: { x, z, heading, speed, t (0..1 progress), nitro (0..1), topSpeed }
   */
  AI.drive = (brain, car, track, dt, ctx = {}) => {
    const L = track.length;
    const look = 10 + car.speed * 0.55;
    const tAhead = car.t + look / L;

    // curvature scan ahead
    let maxCurve = 0, curveSigned = 0;
    const scanFrom = car.t + 4 / L, scanTo = car.t + (18 + car.speed * 1.6) / L;
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = scanFrom + (scanTo - scanFrom) * (i / steps);
      const tt = ((t % 1) + 1) % 1;
      const s = track.samples[Math.floor(tt * track.N) % track.N];
      if (s.curve > maxCurve) { maxCurve = s.curve; curveSigned = s.curve; }
    }

    // target point: racing line pulled to the inside of the corner
    brain.wobblePhase += dt * brain.wobbleSpeed;
    brain.targetOffset = U.damp(brain.targetOffset, brain.lineOffset + Math.sin(brain.wobblePhase) * 0.8, 1.6, dt);
    const inside = -Math.sign(curveSigned) * Math.min(3.4, maxCurve * 90);
    const offset = U.clamp(brain.targetOffset + inside, -5.4, 5.4);
    const samp = track.sampleAt(tAhead);
    const tx = samp.x + samp.nx * offset;
    const tz = samp.z + samp.nz * offset;

    const dx = tx - car.x, dz = tz - car.z;
    const desired = Math.atan2(dx, dz);
    let err = U.wrapAngle(desired - car.heading);

    // occasional small mistakes keep the pack human
    brain.mistakeTimer -= dt;
    if (brain.mistakeTimer <= 0) {
      brain.mistake = U.range(Math.random, -0.5, 0.5);
      brain.mistakeTimer = U.range(Math.random, 7, 18);
    }

    let steer = U.clamp(err * 2.1 + brain.mistake * 0.5, -1, 1);

    // speed target from corner radius
    const aLat = 21 * brain.skill * (ctx.rubber || 1);
    const vTarget = U.clamp(Math.sqrt(aLat / Math.max(0.004, maxCurve)), 10, car.def.topSpeed * (ctx.speedMul || 1));

    let throttle = car.speed < vTarget ? 1 : 0.35;
    let brake = car.speed > vTarget * 1.12 ? 1 : 0;
    const drift = Math.abs(steer) > 0.45 && car.speed > 16;

    // nitro on straights
    let nitro = false;
    if (maxCurve < 0.008 && car.nitro > 0.25) nitro = true;
    if (car.nitro > 0.9) nitro = true;

    return { steer, throttle, brake, drift, nitro };
  };

  window.AI = AI;
})();
