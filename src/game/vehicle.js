import { Quaternion as Quat, Vector3 } from 'three';
import { Body, Box, Cylinder, Quaternion, RaycastVehicle, Vec3 } from 'cannon-es';

// A little car driven by a cannon-es RaycastVehicle. The physics body is a
// single box; what you see is look/car.js, synced to the body and its wheels
// each frame.

const CHASSIS = { w: 1.7, h: 0.6, l: 3.4 };
const START_Y = 1.1;
const WHEEL = { radius: 0.5, width: 0.4 };
const GRIP_FRICTION = 3.2;  // normal rear-wheel frictionSlip
const DRIFT_FRICTION = 1.8; // rear-wheel frictionSlip while drifting — low enough to slide, high
                             // enough to still bite and rotate (too low and the rear has no lateral
                             // force to yaw with, so the car just slides straight instead of drifting)

export function buildVehicle(world, wheelMaterial, { makeVisual }) {
  // --- Physics chassis ---
  const chassisShape = new Box(new Vec3(CHASSIS.w / 2, CHASSIS.h / 2, CHASSIS.l / 2));
  const chassisBody = new Body({ mass: 150 });
  chassisBody.addShape(chassisShape, new Vec3(0, 0, 0));
  chassisBody.position.set(0, START_Y, 0);
  chassisBody.angularDamping = 0.5;
  chassisBody.allowSleep = false; // the things around it sleep, the car never does

  const vehicle = new RaycastVehicle({
    chassisBody,
    indexRightAxis: 0,
    indexUpAxis: 1,
    indexForwardAxis: 2,
  });

  const wheelOptions = {
    radius: WHEEL.radius,
    directionLocal: new Vec3(0, -1, 0),
    // Softened stiffness (30 -> 24) and heavier damping now that the ground
    // is a real Heightfield: a stiff, lightly-damped suspension reacts to
    // every small triangle-seam bump in the grid as a sharp jolt, which was
    // reading as the car "crashing" and stalling momentarily on uneven
    // terrain. Softer + better-damped absorbs those bumps instead of
    // fighting them.
    suspensionStiffness: 24,
    suspensionRestLength: 0.5,
    frictionSlip: GRIP_FRICTION,
    dampingRelaxation: 2.8,
    dampingCompression: 5.2,
    maxSuspensionForce: 100000,
    rollInfluence: 0.02,
    axleLocal: new Vec3(-1, 0, 0),
    chassisConnectionPointLocal: new Vec3(),
    maxSuspensionTravel: 0.6,
    customSlidingRotationalSpeed: -30,
    useCustomSlidingRotationalSpeed: true,
  };

  const ax = CHASSIS.w / 2 + 0.05;
  const az = CHASSIS.l / 2 - 0.7;
  const connations = [
    new Vec3(ax, 0, az),   // front right
    new Vec3(-ax, 0, az),  // front left
    new Vec3(ax, 0, -az),  // rear right
    new Vec3(-ax, 0, -az), // rear left
  ];
  connations.forEach((c) => {
    wheelOptions.chassisConnectionPointLocal.copy(c);
    vehicle.addWheel({ ...wheelOptions });
  });
  vehicle.addToWorld(world);

  // Wheel bodies just carry the material for ground friction; the raycast
  // vehicle drives their transforms, so they're kinematic-ish trigger bodies.
  const wheelBodies = [];
  vehicle.wheelInfos.forEach(() => {
    const shape = new Cylinder(WHEEL.radius, WHEEL.radius, WHEEL.width, 12);
    const b = new Body({ mass: 0, material: wheelMaterial, type: Body.KINEMATIC, collisionFilterGroup: 0 });
    const q = new Quaternion();
    q.setFromEuler(-Math.PI / 2, 0, 0);
    b.addShape(shape, new Vec3(), q);
    wheelBodies.push(b);
    world.addBody(b);
  });

  // --- Visual model ---
  // look/car.js: { group, wheelMeshes, exhaustTip, disposables }.
  const visual = makeVisual({ chassis: CHASSIS, wheel: WHEEL, wheelCount: vehicle.wheelInfos.length });
  const { group, wheelMeshes, exhaustTip, disposables } = visual;

  // Scratch + smoothed steering state
  const _v = new Vector3();
  const _q = new Quat();
  let steerCurrent = 0;
  let drifting = false;

  return {
    vehicle,
    chassisBody,
    group,
    wheelBodies,
    wheelMeshes,

    // Sync visual meshes to physics after a world.step.
    sync() {
      group.position.copy(chassisBody.position);
      group.quaternion.copy(chassisBody.quaternion);
      // Refresh the group's world matrix so worldToLocal below is current, not
      // a frame stale.
      group.updateMatrixWorld(true);
      for (let i = 0; i < vehicle.wheelInfos.length; i++) {
        vehicle.updateWheelTransform(i);
        const t = vehicle.wheelInfos[i].worldTransform;
        wheelMeshes[i].position.copy(t.position);
        wheelMeshes[i].quaternion.copy(t.quaternion);
        // Move wheels into group-local space (group carries chassis transform).
        group.worldToLocal(wheelMeshes[i].position);
        _q.copy(chassisBody.quaternion).invert();
        wheelMeshes[i].quaternion.premultiply(_q);
        // keep kinematic wheel bodies under the visuals for friction
        wheelBodies[i].position.copy(t.position);
        wheelBodies[i].quaternion.copy(t.quaternion);
      }
    },

    // controls: { throttle: -1..1, steer: -1..1, brake: bool }
    drive(controls, dt = 0.016) {
      const engineForce = 1500;
      const maxSteer = 0.5;
      const brakeForce = 40;

      const boostMul = controls.boost ? 1.9 : 1;
      const f = controls.throttle * engineForce * boostMul; // throttle +1 drives -Z (forward)
      // Rear-wheel drive (indices 2,3).
      vehicle.applyEngineForce(f, 2);
      vehicle.applyEngineForce(f, 3);

      // Speed-sensitive steering: tighter at a crawl, gentler at speed so the car
      // doesn't dart. Then smooth toward the target so quick taps aren't twitchy.
      const speedFactor = 1 - Math.min(0.5, this.speed / 34);
      const target = controls.steer * maxSteer * speedFactor;
      const k = 1 - Math.pow(0.0009, dt); // ~framerate-independent easing
      steerCurrent += (target - steerCurrent) * k;
      vehicle.setSteeringValue(steerCurrent, 0);
      vehicle.setSteeringValue(steerCurrent, 1);

      // Handbrake + steering at speed = drift (rear grip drops, tail slides);
      // handbrake going straight = a normal full stop. One key, two behaviours,
      // like a real handbrake.
      drifting = controls.brake && Math.abs(controls.steer) > 0.15 && this.speed > 4;
      vehicle.wheelInfos[2].frictionSlip = drifting ? DRIFT_FRICTION : GRIP_FRICTION;
      vehicle.wheelInfos[3].frictionSlip = drifting ? DRIFT_FRICTION : GRIP_FRICTION;

      const b = drifting ? brakeForce * 0.25 : (controls.brake ? brakeForce : (controls.throttle === 0 ? 4 : 0));
      for (let i = 0; i < 4; i++) vehicle.setBrake(i >= 2 ? b : (drifting ? 0 : b), i);
    },

    // Speed in world units/sec (for camera + audio).
    get speed() {
      return _v.copy(chassisBody.velocity).length();
    },
    get steer() { return steerCurrent; },
    get drifting() { return drifting; },

    // World-space position just behind each rear wheel, for dust spawning.
    rearWheelWorldPos(side, out) {
      return wheelMeshes[side === 'left' ? 3 : 2].getWorldPosition(out);
    },
    exhaustWorldPos(out) {
      return exhaustTip.getWorldPosition(out);
    },

    reset() {
      chassisBody.position.set(0, START_Y, 0);
      chassisBody.velocity.setZero();
      chassisBody.angularVelocity.setZero();
      chassisBody.quaternion.set(0, 0, 0, 1);
    },

    dispose() {
      vehicle.removeFromWorld(world);
      wheelBodies.forEach((b) => world.removeBody(b));
      disposables.forEach((d) => d.dispose());
    },
  };
}
