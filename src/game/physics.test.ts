import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMayorReward,
  CAMPAIGN_WAVES,
  CITY_BOUNDARY_RADIUS,
  computeHeroStats,
  computeVirtualJoystickVector,
  dampAngle,
  getCampaignWavesForTimeOfDay,
  getEnemyDisplayLabel,
  getEnemyMaxHp,
  groundHeightAt,
  registerComboAction,
  resolveBuildingCollisions,
  selectBestSwingAnchor,
  stepPendulumSwing,
  SUIT_CATALOG,
  tickComboTimer,
  UPGRADE_CATALOG,
} from './physics';
import type { BuildingBox, PlayerPhysicsState, SwingAnchor } from './types';

test('groundHeightAt detects rooftop when player is above roof', () => {
  const buildings: BuildingBox[] = [
    { id: 'b1', x: 0, z: 0, halfW: 10, halfD: 10, height: 32 },
  ];
  assert.equal(groundHeightAt(0, 0, 32, buildings), 32);
  assert.equal(groundHeightAt(0, 0, 10, buildings), 0);
  assert.equal(groundHeightAt(25, 0, 40, buildings), 0);
});

test('resolveBuildingCollisions lands cleanly on roof and pushes horizontally off walls', () => {
  const buildings: BuildingBox[] = [
    { id: 'b1', x: 0, z: 0, halfW: 8, halfD: 8, height: 30 },
  ];

  const roofPos = { x: 2, y: 29.8, z: 2 };
  const roofVel = { x: 0, y: -5, z: 0 };
  const roofRes = resolveBuildingCollisions(roofPos, roofVel, buildings);
  assert.equal(roofRes.groundedOnRoof, true);
  assert.equal(roofPos.y, 30);
  assert.equal(roofVel.y, 0);

  const wallPos = { x: 8.2, y: 10, z: 0 };
  const wallVel = { x: -4, y: 0, z: 0 };
  const wallRes = resolveBuildingCollisions(wallPos, wallVel, buildings);
  assert.equal(wallRes.groundedOnRoof, false);
  assert.ok(wallRes.wallNormal !== null);
  assert.equal(wallRes.wallNormal.x, 1);
  assert.ok(wallPos.x >= 8.6 - 1e-6);
});

test('selectBestSwingAnchor prioritizes elevated anchors in front hemisphere', () => {
  const anchors: SwingAnchor[] = [
    { id: 'behind', x: 0, y: 50, z: 25, buildingId: 'b1' },
    { id: 'tooLow', x: 0, y: 10, z: -25, buildingId: 'b2' },
    { id: 'ideal', x: 4, y: 45, z: -28, buildingId: 'b3' },
  ];
  const chosen = selectBestSwingAnchor(
    { x: 0, y: 20, z: 0 },
    { x: 0, y: 0, z: -1 },
    anchors,
  );
  assert.ok(chosen !== null);
  assert.equal(chosen.id, 'ideal');
});

test('stepPendulumSwing constrains distance to swingLength and preserves downward-to-forward arc', () => {
  const state: PlayerPhysicsState = {
    pos: { x: 0, y: 20, z: 0 },
    vel: { x: 0, y: -4, z: -15 },
    yaw: 0,
    grounded: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    wallNormal: null,
    swinging: true,
    swingAnchor: { x: 0, y: 45, z: -15 },
    swingLength: Math.hypot(0, 25, -15),
    zipping: false,
    zipTarget: null,
    zipTimer: 0,
    diving: false,
    dodgeTimer: 0,
    dodgeCooldown: 0,
    invulnTimer: 0,
    stridePhase: 0,
    squashY: 1,
    pose: 'swing',
  };

  for (let i = 0; i < 30; i++) {
    stepPendulumSwing(state, { x: 0, y: 0, z: -1 }, 0.016);
  }

  const dist = Math.hypot(
    state.pos.x - state.swingAnchor!.x,
    state.pos.y - state.swingAnchor!.y,
    state.pos.z - state.swingAnchor!.z,
  );
  assert.ok(dist <= state.swingLength + 1e-3);
  assert.ok(state.vel.z < -15);
});

test('combo multiplier scales score and expires cleanly', () => {
  let combo = { combo: 0, maxCombo: 0, timer: 0, score: 0 };
  combo = registerComboAction(combo, 100);
  assert.equal(combo.combo, 1);
  assert.equal(combo.score, 100);

  combo = registerComboAction(combo, 100);
  assert.equal(combo.combo, 2);
  assert.equal(combo.score, 300);

  combo = tickComboTimer(combo, 6.0);
  assert.equal(combo.combo, 0);
  assert.equal(combo.maxCombo, 2);
});

test('patrol is shortened to 2 fast waves and gunship scales properly', () => {
  assert.equal(CAMPAIGN_WAVES.length, 2);
  assert.ok(getEnemyMaxHp('gunship') > getEnemyMaxHp('enforcer'));
});

test('computeHeroStats combines suit bonuses and upgrade levels accurately', () => {
  assert.equal(SUIT_CATALOG.length, 7);
  assert.equal(UPGRADE_CATALOG.length, 6);
  assert.ok(CITY_BOUNDARY_RADIUS >= 170);

  const base = computeHeroStats('classic', {
    strength: 0,
    vitality: 0,
    webTech: 0,
    agility: 0,
    nanoRepair: 0,
    shockwave: 0,
  });
  assert.equal(base.maxHp, 100);
  assert.equal(base.damageMult, 1);
  assert.equal(base.maxZipCharges, 3);
  assert.equal(base.regenPerSec, 0);
  assert.equal(base.slamRadiusMult, 1);

  const upgraded = computeHeroStats('future_foundation', {
    strength: 2,
    vitality: 2,
    webTech: 2,
    agility: 1,
    nanoRepair: 2,
    shockwave: 2,
  });
  assert.equal(upgraded.maxHp, 225); // 100 + 75 + 50
  assert.ok(upgraded.damageMult > 2.0);
  assert.equal(upgraded.maxZipCharges, 5); // 3 + 1 + 1
  assert.equal(upgraded.lifestealOnKill, 20); // 10 + 10
  assert.equal(upgraded.regenPerSec, 5);
  assert.ok(upgraded.slamRadiusMult > 1.4);
});

test('calculateMayorReward grants higher dollars for fast patrol victory', () => {
  const winFast = calculateMayorReward({
    victory: true,
    threatsCleared: 5,
    maxCombo: 4,
    elapsedTime: 48,
  });
  const defeat = calculateMayorReward({
    victory: false,
    threatsCleared: 2,
    maxCombo: 1,
    elapsedTime: 30,
  });
  assert.ok(winFast.dollars >= 500);
  assert.ok(winFast.dollars > defeat.dollars);
});

test('computeVirtualJoystickVector handles deadzone, clamping, and forward/sprint axes', () => {
  const center = computeVirtualJoystickVector(2, -2, 50);
  assert.equal(center.moveX, 0);
  assert.equal(center.moveY, 0);
  assert.equal(center.sprinting, false);

  const upFull = computeVirtualJoystickVector(0, -120, 50);
  assert.equal(upFull.clampedY, -50);
  assert.ok(Math.abs(upFull.moveX) < 1e-6);
  assert.ok(upFull.moveY > 0.99);
  assert.equal(upFull.sprinting, true);

  const gentleRight = computeVirtualJoystickVector(25, 0, 50);
  assert.ok(gentleRight.moveX > 0.3 && gentleRight.moveX < 0.6);
  assert.equal(gentleRight.sprinting, false);
});

test('dampAngle interpolates across -PI/PI wraparound via shortest path', () => {
  const start = Math.PI - 0.1;
  const target = -Math.PI + 0.1;
  const next = dampAngle(start, target, 12, 0.05);
  assert.ok(next > start, `Expected shortest path across PI, got ${next}`);
});

test('resolveBuildingCollisions prevents passing through upper rim and upper setback tiers', () => {
  const buildings: BuildingBox[] = [
    { id: 'tower_base', x: 0, z: 0, halfW: 10, halfD: 10, minY: 0, height: 40 },
    { id: 'tower_setback', x: 0, z: 0, halfW: 7, halfD: 7, minY: 40, height: 55 },
  ];

  // Rising fast into the upper rim (pos.y near height with vel.y > 4) must still push out
  const rimPos = { x: 9.8, y: 39.4, z: 0 };
  const rimVel = { x: -18, y: 12, z: 0 };
  const rimRes = resolveBuildingCollisions(rimPos, rimVel, buildings);
  assert.ok(rimRes.wallNormal !== null);
  assert.ok(rimPos.x >= 10.65 - 1e-6, `Expected pushout past 10.65, got ${rimPos.x}`);

  // Trying to fly into the upper setback tier (y = 45) must push out of halfW=7
  const tierPos = { x: 6.2, y: 45, z: 0 };
  const tierVel = { x: -10, y: 0, z: 0 };
  const tierRes = resolveBuildingCollisions(tierPos, tierVel, buildings);
  assert.ok(tierRes.wallNormal !== null);
  assert.ok(tierPos.x >= 7.65 - 1e-6, `Expected setback pushout past 7.65, got ${tierPos.x}`);

  // Standing on the lower terrace outside the setback tier must land cleanly on height=40
  const terracePos = { x: 8.8, y: 39.7, z: 0 };
  const terraceVel = { x: 0, y: -4, z: 0 };
  const terraceRes = resolveBuildingCollisions(terracePos, terraceVel, buildings);
  assert.equal(terraceRes.groundedOnRoof, true);
  assert.equal(terracePos.y, 40);
});

test('every skyline has distinct boss and non-drone enemy rosters outside night mode', () => {
  const bosses = new Set([
    getEnemyDisplayLabel('gunship', 'night'),
    getEnemyDisplayLabel('gunship', 'day'),
    getEnemyDisplayLabel('gunship', 'evening'),
    getEnemyDisplayLabel('gunship', 'christmas'),
    getEnemyDisplayLabel('gunship', 'newyear'),
  ]);
  assert.equal(bosses.size, 5);
  assert.equal(getEnemyDisplayLabel('gunship', 'night'), 'Apex Gunship');
  assert.ok(!getEnemyDisplayLabel('interceptor', 'day').toLowerCase().includes('drone'));
  assert.ok(!getEnemyDisplayLabel('interceptor', 'evening').toLowerCase().includes('drone'));
  assert.ok(!getEnemyDisplayLabel('interceptor', 'christmas').toLowerCase().includes('drone'));
  assert.ok(!getEnemyDisplayLabel('interceptor', 'newyear').toLowerCase().includes('drone'));
  assert.equal(getCampaignWavesForTimeOfDay('christmas')[1].title.includes('Krampus'), true);
});


