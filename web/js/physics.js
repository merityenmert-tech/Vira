/* ============================================================
   VIRA · physics  (pure arcade car model, no rendering)
   ============================================================ */
(function () {
  "use strict";

  const P = {};

  /**
   * Advance one car by dt.
   * car: { x, z, heading, speed, latVel, yawRate, nitro, drifting, t, prevT, hint, lapCount, progress, def }
   * input: { steer, throttle, brake, drift, nitro }
   * track: { nearest(x,z,hint), wallDist, halfWidth }
   * events: { onWall(impact, x, z, ox, oz) }
   */
  P.step = function (car, dt, input, track, events) {
    events = events || {};
    const def = car.def;
    const speed = car.speed;

    /* ---- nitro ---- */
    const usingNitro = !!(input.nitro && car.nitro > 0.005);
    if (usingNitro) car.nitro = Math.max(0, car.nitro - 0.24 * dt / (def.nitroEff || 1));
    const boost = usingNitro ? 1.32 : 1;
    const vMax = def.topSpeed * boost;
    car.usingNitro = usingNitro;

    /* ---- longitudinal ---- */
    let dv = def.accel * input.throttle * (1 - U.clamp(speed / vMax, 0, 1));
    if (usingNitro) dv += 9;
    if (input.brake) dv -= 20;
    dv -= speed * 0.12;
    if (car.drifting) dv -= 1.2;
    car.lastAccel = dv;
    car.speed = Math.max(0, speed + dv * dt);

    /* ---- drift state ---- */
    car.drifting = !!input.drift && car.speed > 9;

    /* ---- steering, capped by a lateral acceleration budget ---- */
    const latBudget = car.drifting ? 27 : 20;
    const yawMax = latBudget / Math.max(car.speed, 6);
    const yawTarget = input.steer * def.steer * (car.drifting ? 1.4 : 1) * yawMax * U.clamp(car.speed / 9, 0, 1);
    car.yawRate = U.damp(car.yawRate || 0, yawTarget, 9, dt);
    const yawRate = car.yawRate;
    car.heading += yawRate * dt;

    /* ---- lateral slide + grip ---- */
    car.latVel += -yawRate * car.speed * (car.drifting ? 0.62 : 0.16) * dt;
    const grip = (car.drifting ? 2.4 : def.grip) * (car.gripMul || 1);
    car.latVel *= Math.exp(-grip * dt);
    car.latVel = U.clamp(car.latVel, -14, 14);

    /* ---- integrate ---- */
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const rx = Math.cos(car.heading), rz = -Math.sin(car.heading);
    let vx = fx * car.speed + rx * car.latVel;
    let vz = fz * car.speed + rz * car.latVel;
    car.x += vx * dt;
    car.z += vz * dt;

    /* ---- track position ---- */
    const near = track.nearest(car.x, car.z, car.hint);
    car.hint = near.i;
    car.prevT = car.t;
    car.t = near.t;
    car.lateral = near.lateral;

    /* ---- wall collision ---- */
    const limit = track.wallDist - 0.95;
    car.wallTimer = Math.max(0, (car.wallTimer || 0) - dt);
    if (Math.abs(near.lateral) > limit) {
      const sign = Math.sign(near.lateral);
      const s = near.sample;
      const excess = Math.abs(near.lateral) - limit;
      car.x -= s.nx * sign * excess;
      car.z -= s.nz * sign * excess;
      const ox = s.nx * sign, oz = s.nz * sign;
      const vOut = vx * ox + vz * oz;
      if (vOut > 0) {
        // steer along the wall so the car doesn't stick nose-first
        const wallHeading = Math.atan2(s.tx, s.tz);
        const dir = Math.cos(car.heading - wallHeading) >= 0 ? wallHeading : wallHeading + Math.PI;
        car.heading = U.dampAngle(car.heading, dir, 2.5, dt);

        if (car.wallTimer <= 0) {
          const entrySpeed = car.speed;
          const v2 = vx * vx + vz * vz;
          const tangentSpeed = Math.sqrt(Math.max(0, v2 - vOut * vOut));
          const headOn = U.clamp(vOut / 24, 0, 1);
          car.speed = Math.max(tangentSpeed * (1 - headOn * 0.2), entrySpeed * 0.6 * (1 - headOn * 0.5));
          car.latVel = U.clamp(vx * rx + vz * rz, -7, 7) * 0.5;
          car.wallTimer = 0.35;
          if (vOut > 3.5 && events.onWall) {
            events.onWall(vOut, car.x + ox * 0.8, car.z + oz * 0.8, ox, oz);
          }
        }
      }
    }

    /* ---- off-track drag ---- */
    const absLat = Math.abs(near.lateral);
    car.offroad = false;
    if (absLat > track.halfWidth + 0.6) {
      car.speed *= 1 - 0.55 * dt;
      if (absLat > track.halfWidth + 1.6) car.offroad = true;
    }

    /* ---- lap counting ---- */
    if (car.prevT > 0.8 && car.t < 0.2) car.lapCount++;
    else if (car.prevT < 0.2 && car.t > 0.8) car.lapCount = Math.max(0, car.lapCount - 1);
    car.progress = car.lapCount + car.t;

    /* ---- nitro from drifting ---- */
    if (car.drifting && Math.abs(input.steer) > 0.2) {
      car.nitro = Math.min(1, car.nitro + (0.09 + Math.abs(car.latVel) * 0.01) * (def.nitroGain || 1) * dt);
    }

    return yawRate;
  };

  window.Physics = P;
})();
