import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES, computeUpgradedPhysics, createDefaultCustomization, getSellValue, MENU_SHOWCASE_IDS } from './vehicles';
import {
  WORLD_HALF_SIZE,
  REGIONS,
  WORLD_POIS,
  ROAD_GRAPH,
  computeRoadRoute,
  getRouteLengthMeters,
  getRegionAt,
} from './worldData';
import { createInitialCarState, stepCarPhysics } from './physics';
import { getIntersectionSignal, getTimeOfDayActivity, shouldVehicleStopForSignal } from './trafficAndSignals';
import { CAREER_EVENTS, getTierForRep, getNextTier, updateWantedHeat } from './careerData';
import {
  buildVehicleColliderProfile,
  resolveCarVsWorldColliders,
  resolveCarVsCarMomentum,
  repairVehicleDamage,
} from './vehicleCollision';
import * as THREE from 'three';
import { getWeatherEffects, pickNextCityEvent } from './cityEvents';
import { wrapGlbAsBuiltVehicle } from './glbCarLoader';

import fs from 'node:fs';
import path from 'node:path';

test('vehicle roster consists exclusively of 15 real bundled CC-licensed GLB 3D cars', () => {
  assert.equal(VEHICLES.length, 15);
  const ids = new Set(VEHICLES.map((v) => v.id));
  const names = new Set(VEHICLES.map((v) => v.name));
  assert.equal(ids.size, 15);
  assert.equal(names.size, 15);

  const manifestRaw = fs.readFileSync(path.join(process.cwd(), 'public/models/manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestRaw) as { models: Record<string, string | { url: string }> };

  for (const v of VEHICLES) {
    assert.ok(manifest.models[v.id], `${v.name} missing from public/models/manifest.json`);
    const entry = manifest.models[v.id];
    const relUrl = typeof entry === 'string' ? entry : entry.url;
    assert.equal(relUrl, v.modelUrl, `${v.name} modelUrl mismatch with manifest`);
    const diskPath = path.join(process.cwd(), 'public', relUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `${v.name} GLB file missing on disk at ${diskPath}`);
    assert.ok(fs.statSync(diskPath).size > 500_000, `${v.name} GLB looks too small to be a real model`);
    assert.ok(v.sketchfab.license.includes('CC'), `${v.name} should be CC-licensed`);
  }
  for (const menuId of MENU_SHOWCASE_IDS) {
    assert.ok(ids.has(menuId), `Menu showcase id missing: ${menuId}`);
  }
});

test('vehicle customization upgrades improve physics and sell value accurately', () => {
  const mustang = VEHICLES[0];
  const cust = createDefaultCustomization(mustang);
  const basePhys = computeUpgradedPhysics(mustang.physics, cust);
  cust.engineLevel = 3;
  cust.brakeLevel = 2;
  const tunedPhys = computeUpgradedPhysics(mustang.physics, cust);
  assert.ok(tunedPhys.powerHp > basePhys.powerHp);
  assert.ok(tunedPhys.maxSpeedKmh > basePhys.maxSpeedKmh);
  assert.ok(tunedPhys.brakeForce > basePhys.brakeForce);

  const porsche = VEHICLES.find((v) => v.id === 'porsche-911-carrera-4s')!;
  const sellStock = getSellValue(porsche);
  const sellTuned = getSellValue(porsche, { ...createDefaultCustomization(porsche), engineLevel: 2 });
  assert.ok(sellTuned > sellStock);
});

test('massive world includes all 20 regions and road-based GPS routing', () => {
  assert.equal(REGIONS.length, 20);
  assert.ok(WORLD_HALF_SIZE >= 800);
  assert.ok(ROAD_GRAPH.nodes.length === 25);
  assert.ok(ROAD_GRAPH.crosswalks.length > 0);
  assert.ok(WORLD_POIS.some((p) => p.kind === 'choyxona'));
  assert.ok(WORLD_POIS.some((p) => p.kind === 'zoo'));
  assert.ok(WORLD_POIS.some((p) => p.kind === 'park'));
  assert.ok(WORLD_POIS.some((p) => p.kind === 'garage'));
  assert.ok(WORLD_POIS.some((p) => p.kind === 'dealership'));

  const route = computeRoadRoute(0, 120, 300, -300);
  assert.ok(route.length >= 4, 'GPS route must follow road nodes instead of a straight line');
  const dist = getRouteLengthMeters(route);
  const straight = Math.hypot(300 - 0, -300 - 120);
  assert.ok(dist >= straight - 1);

  assert.equal(getRegionAt(-300, 0).id, 'uzbek_hovli');
  assert.equal(getRegionAt(300, 300).id, 'zoo');
});

test('realistic car physics accelerates, brakes, reverses, drifts, and resolves collisions', () => {
  const spec = VEHICLES[0].physics;
  const car = createInitialCarState(0, 100, Math.PI); // facing -Z

  for (let i = 0; i < 60; i++) {
    stepCarPhysics(car, { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, spec, 0.02);
  }
  assert.ok(car.speedKmh > 40, `Expected acceleration > 40 km/h, got ${car.speedKmh}`);
  assert.ok(car.z < 100, 'Heading PI must travel along -Z');
  assert.ok(car.fuel < 100, 'Fuel should consume while accelerating');

  // Braking stops forward motion
  const speedBeforeBrake = car.speedKmh;
  for (let i = 0; i < 40; i++) {
    stepCarPhysics(car, { throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false }, spec, 0.02);
  }
  assert.ok(car.speedKmh < speedBeforeBrake * 0.5);

  // Reverse gear from standstill
  const revCar = createInitialCarState(0, 100, 0);
  for (let i = 0; i < 40; i++) {
    stepCarPhysics(revCar, { throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false }, spec, 0.02);
  }
  assert.equal(revCar.gear, -1);
  assert.ok(revCar.z < 100);

  // Building collision pushes car outside AABB/OBB and lowers condition
  const crashCar = createInitialCarState(13.5, 0, Math.PI / 2);
  crashCar.vx = 20;
  stepCarPhysics(
    crashCar,
    { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false },
    spec,
    0.05,
    [{ id: 'b1', x: 20, z: 0, halfW: 5, halfD: 5, height: 10 }],
  );
  assert.ok(crashCar.x <= 13.1, 'Car should be resolved out of building AABB');
  assert.ok(crashCar.condition < 100);
});

test('traffic lights coordinate vehicle lights with pedestrian crossing walk signals', () => {
  const sigGreenNS = getIntersectionSignal(2);
  assert.equal(sigGreenNS.nsCar, 'green');
  assert.equal(sigGreenNS.ewCar, 'red');
  assert.equal(sigGreenNS.ewPedWalk, true);
  assert.equal(sigGreenNS.nsPedWalk, false);
  assert.equal(shouldVehicleStopForSignal('EW', 18, true, sigGreenNS), true);
  assert.equal(shouldVehicleStopForSignal('NS', 18, true, sigGreenNS), false);

  const sigGreenEW = getIntersectionSignal(18);
  assert.equal(sigGreenEW.ewCar, 'green');
  assert.equal(sigGreenEW.nsCar, 'red');
  assert.equal(sigGreenEW.nsPedWalk, true);

  const morningRush = getTimeOfDayActivity(8.2);
  const lateNight = getTimeOfDayActivity(2.5);
  assert.equal(morningRush.isRushHour, true);
  assert.ok(morningRush.trafficDensity > lateNight.trafficDensity);
  assert.equal(lateNight.isNight, true);
});

test('career progression and police wanted heat system work accurately', () => {
  assert.equal(getTierForRep(0).name, 'Beginner');
  assert.equal(getTierForRep(300).name, 'Amateur');
  assert.equal(getTierForRep(2500).name, 'Elite');
  assert.equal(getNextTier(2500), null);
  assert.ok(CAREER_EVENTS.length >= 6);

  const police = { wantedLevel: 0, heatTimer: 0, speedViolations: 0, inChase: false };
  updateWantedHeat(police, 80, 60, true, 40, 0.5);
  assert.equal(police.wantedLevel, 1);
  assert.equal(police.inChase, true);

  // Escape out of sight cools wanted stars
  for (let i = 0; i < 20; i++) {
    updateWantedHeat(police, 40, 60, false, 150, 1.0);
  }
  assert.equal(police.wantedLevel, 0);
  assert.equal(police.inChase, false);
});

test('all 15 real bundled GLB vehicles individually pass exact OBB collision, zone detection, damage, and repair tests', () => {
  for (const spec of VEHICLES) {
    const profile = buildVehicleColliderProfile(spec);
    assert.ok(
      Math.abs(profile.halfW * 2 - spec.dna.width) < 0.12,
      `${spec.name} collider width must match body width`,
    );
    assert.ok(
      Math.abs(profile.halfL * 2 - spec.dna.length) < 0.12,
      `${spec.name} collider length must match body length`,
    );
    assert.equal(profile.massKg, spec.physics.massKg);

    // 1. Front bumper collision against building wall (wall front face is at z=10)
    const frontCar = createInitialCarState(0, 10 - profile.halfL + 0.35, 0); // facing +Z
    frontCar.vz = 14;
    const frontHit = resolveCarVsWorldColliders(frontCar, profile, [
      { id: 'wall_f', x: 0, z: 12, halfW: 6, halfD: 2, height: 8, kind: 'wall' },
    ]);
    assert.ok(frontHit?.collided, `${spec.name} should collide on front impact`);
    assert.equal(frontHit.zone, 'front', `${spec.name} front zone mismatch`);
    assert.ok(frontCar.damage.frontBumper > 0, `${spec.name} front bumper damage should increase`);
    assert.ok(Number.isFinite(frontCar.vx) && Number.isFinite(frontCar.vz));
    assert.ok(Math.abs(frontCar.vz) < 16, `${spec.name} should not launch/explode on wall hit`);

    // 2. Rear bumper collision while reversing
    const rearCar = createInitialCarState(0, 0, 0); // facing +Z, wall behind at -Z
    rearCar.vz = -12;
    const rearHit = resolveCarVsWorldColliders(rearCar, profile, [
      { id: 'wall_r', x: 0, z: -(profile.halfL + 0.4), halfW: 6, halfD: 0.5, height: 4, kind: 'barrier' },
    ]);
    assert.ok(rearHit?.collided, `${spec.name} should collide on rear impact`);
    assert.equal(rearHit.zone, 'rear', `${spec.name} rear zone mismatch`);
    assert.ok(rearCar.damage.rearBumper > 0, `${spec.name} rear bumper damage should increase`);

    // 3. Left-side & Right-side collisions
    const leftCar = createInitialCarState(0, 0, 0);
    leftCar.vx = 10;
    const leftHit = resolveCarVsWorldColliders(leftCar, profile, [
      { id: 'fence_l', x: profile.halfW + 0.25, z: 0, halfW: 0.4, halfD: 5, height: 2, kind: 'fence' },
    ]);
    assert.ok(leftHit?.collided && leftHit.zone === 'left', `${spec.name} should register left side hit`);

    const rightCar = createInitialCarState(0, 0, 0);
    rightCar.vx = -10;
    const rightHit = resolveCarVsWorldColliders(rightCar, profile, [
      { id: 'fence_r', x: -(profile.halfW + 0.25), z: 0, halfW: 0.4, halfD: 5, height: 2, kind: 'fence' },
    ]);
    assert.ok(rightHit?.collided && rightHit.zone === 'right', `${spec.name} should register right side hit`);

    // 4. Cylindrical tree trunk collision
    const treeCar = createInitialCarState(0, 0, 0);
    treeCar.vz = 15;
    const treeHit = resolveCarVsWorldColliders(treeCar, profile, [
      { id: 'tree_t', x: 0, z: profile.halfL + 0.3, halfW: 0.5, halfD: 0.5, height: 5, radius: 0.5, kind: 'tree' },
    ]);
    assert.ok(treeHit?.collided && treeHit.colliderKind === 'tree', `${spec.name} should collide with tree trunk`);

    // 5. Full repair clears all zone damage & broken lamps
    repairVehicleDamage(frontCar.damage);
    assert.equal(frontCar.damage.overall, 0);
    assert.equal(frontCar.damage.headlightsBroken, false);
    assert.equal(frontCar.damage.taillightsBroken, false);
  }
});

test('mass/momentum car-vs-car collisions weight heavier GT sedans vs lighter sports coupes realistically', () => {
  const heavyGt = VEHICLES.find((v) => v.id === 'porsche-911-carrera-4s')!;
  const lightCoupe = VEHICLES.find((v) => v.id === 'porsche-911-turbo-930')!;
  const profHeavy = buildVehicleColliderProfile(heavyGt);
  const profLight = buildVehicleColliderProfile(lightCoupe);
  assert.ok(profHeavy.massKg > profLight.massKg);

  const carA = createInitialCarState(0, 0, 0);
  carA.vz = 18;
  const carB = createInitialCarState(0, profHeavy.halfL + profLight.halfL - 0.3, 0);
  carB.vz = 0;

  const hit = resolveCarVsCarMomentum(carA, profHeavy, carB, profLight, false);
  assert.ok(hit?.collided);
  assert.ok(carB.vz > 10, 'Lighter car should absorb greater velocity transfer from heavier EV');
  assert.ok(carA.vz > 0, 'Heavier car should retain forward momentum');
  assert.ok(carB.damage.rearBumper > carA.damage.frontBumper, 'Lighter car takes heavier impact damage');
});

test('dynamic weather modifiers and city random events rotate cleanly', () => {
  const dry = getWeatherEffects('clear');
  const rain = getWeatherEffects('rain');
  const storm = getWeatherEffects('storm');
  const fog = getWeatherEffects('fog');

  assert.equal(dry.gripMultiplier, 1.0);
  assert.ok(rain.gripMultiplier < dry.gripMultiplier);
  assert.ok(storm.gripMultiplier < rain.gripMultiplier);
  assert.equal(storm.thunderEnabled, true);
  assert.ok(storm.roadWetness > dry.roadWetness);
  assert.ok(fog.fogDensity > dry.fogDensity);

  // Verify wet roads noticeably extend stopping distance
  const spec = VEHICLES[0].physics;
  const dryCar = createInitialCarState(0, 0, 0);
  const wetCar = createInitialCarState(0, 0, 0);
  dryCar.vz = 25;
  wetCar.vz = 25;
  for (let i = 0; i < 30; i++) {
    stepCarPhysics(dryCar, { throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false }, spec, 0.03, [], 2, dry.gripMultiplier);
    stepCarPhysics(wetCar, { throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false }, spec, 0.03, [], 2, storm.gripMultiplier);
  }
  assert.ok(wetCar.speedMs > dryCar.speedMs, 'Wet/stormy road should brake slower than dry asphalt');

  const e1 = pickNextCityEvent(undefined, 0);
  const e2 = pickNextCityEvent(e1.kind, 0);
  assert.notEqual(e1.kind, e2.kind, 'Consecutive city events must not repeat');
});

test('wrapGlbAsBuiltVehicle normalizes axis orientation, scale, grounding, and measured bounds', () => {
  const zCar = VEHICLES.find((v) => v.id === 'nissan-skyline-r34')!;
  const cust = createDefaultCustomization(zCar);
  cust.paintColor = '#ff2255';

  // Intentionally build an unscaled, sideways (+X longest), floating mock GLB car scene
  const mockScene = new THREE.Group();
  const bodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(8, 2.5, 3.6),
    new THREE.MeshStandardMaterial({ name: 'car_paint', color: 0x222222 }),
  );
  bodyMesh.name = 'chassis_body';
  bodyMesh.position.set(5, 4, -3);
  mockScene.add(bodyMesh);

  const wheelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 0.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x111111 }),
  );
  wheelMesh.name = 'wheel_front_left';
  wheelMesh.position.set(7, 2.8, -1.5);
  mockScene.add(wheelMesh);

  const { built, measuredWidth, measuredLength, measuredHeight } = wrapGlbAsBuiltVehicle(
    mockScene,
    zCar,
    cust,
  );

  // Length along +Z must match target VehicleSpec length
  assert.ok(
    Math.abs(measuredLength - zCar.dna.length) < 0.05,
    `Expected length ~${zCar.dna.length}, got ${measuredLength}`,
  );
  assert.ok(measuredWidth < measuredLength, 'Longest horizontal axis must rotate onto +Z');
  assert.ok(measuredHeight > 0.5 && measuredHeight < 3.0);

  // Verify grounding flush at y = 0 and centered XZ
  built.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(built.group);
  const center = new THREE.Vector3();
  box.getCenter(center);
  assert.ok(Math.abs(box.min.y) < 0.01, `Expected tires flush at y=0, got min.y=${box.min.y}`);
  assert.ok(Math.abs(center.x) < 0.05 && Math.abs(center.z) < 0.05, 'Model must be centered on XZ');

  // Verify heuristic wheel & paint material wiring
  assert.ok(built.wheels.length >= 1, 'Should detect wheel mesh for spin animation');
  assert.equal(`#${built.paintMat.color.getHexString()}`, '#ff2255', 'Paint material should apply customization color');
});
