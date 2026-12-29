import * as THREE from 'three';

export interface ArticulatedCharacter {
  group: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  setPoseLean: (t: number) => void;
  setPoseLocomotion: (speedRatio: number, t: number, airborne: boolean) => void;
}

export interface CharacterPalette {
  jacketColor: number;
  shirtColor: number;
  pantsColor: number;
  shoeColor: number;
  skinColor: number;
  hairColor: number;
  sunglasses: boolean;
}

const DEFAULT_HERO_PALETTE: CharacterPalette = {
  jacketColor: 0x1e1b2e, // stylish dark midnight bomber jacket
  shirtColor: 0xf472b6,  // subtle Miami sunset tee
  pantsColor: 0x2a3342,  // slim slate chinos
  shoeColor: 0xf8fafc,   // crisp white sneakers
  skinColor: 0xd9a17b,
  hairColor: 0x1a1412,
  sunglasses: true,
};

/**
 * Builds an articulated multi-part adult male character pivoted cleanly at ground y = 0.
 * Total height ~1.78m with realistic proportions and distinct material roughness.
 */
export function buildCharacterModel(palette: Partial<CharacterPalette> = {}): ArticulatedCharacter {
  const p = { ...DEFAULT_HERO_PALETTE, ...palette };
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: p.skinColor, roughness: 0.65, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: p.hairColor, roughness: 0.8, metalness: 0.05 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: p.jacketColor, roughness: 0.55, metalness: 0.1 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: p.shirtColor, roughness: 0.78, metalness: 0.0 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: p.pantsColor, roughness: 0.82, metalness: 0.0 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: p.shoeColor, roughness: 0.45, metalness: 0.08 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.08, metalness: 0.9 });

  // Torso pivot at hip height (y = 0.90)
  const torso = new THREE.Group();
  torso.position.set(0, 0.90, 0);
  group.add(torso);

  // Pelvis / belt
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.145, 0.16, 12), pantsMat);
  pelvis.scale.set(1.12, 1, 0.72);
  pelvis.position.set(0, 0.04, 0);
  torso.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.166, 0.164, 0.045, 12),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.45 }),
  );
  belt.scale.set(1.12, 1, 0.74);
  belt.position.set(0, 0.10, 0);
  torso.add(belt);

  // Tapered athletic streetwear jacket chest
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.16, 0.46, 14), jacketMat);
  chest.scale.set(1.08, 1, 0.68);
  chest.position.set(0, 0.35, 0);
  chest.castShadow = true;
  torso.add(chest);

  const teeFront = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.41, 0.255), shirtMat);
  teeFront.position.set(0, 0.34, 0.02);
  torso.add(teeFront);

  // Collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.115, 0.08, 12), jacketMat);
  collar.position.set(0, 0.58, 0);
  torso.add(collar);

  // Rounded shoulder caps for natural silhouette
  [-0.225, 0.225].forEach((sx) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), jacketMat);
    sh.position.set(sx, 0.51, 0);
    torso.add(sh);
  });

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.11, 10), skinMat);
  neck.position.set(0, 0.01, 0);
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.075, 6, 12), skinMat);
  skull.position.set(0, 0.155, 0.008);
  skull.scale.set(0.95, 1.0, 1.02);
  skull.castShadow = true;
  head.add(skull);

  // Sculpted hair
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.106, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairTop.position.set(0, 0.195, -0.008);
  hairTop.scale.set(1.0, 1.05, 1.12);
  head.add(hairTop);

  if (p.sunglasses) {
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.025), glassMat);
    lensL.position.set(0.042, 0.165, 0.098);
    const lensR = lensL.clone();
    lensR.position.x = -0.042;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.022), glassMat);
    bridge.position.set(0, 0.175, 0.10);
    head.add(lensL, lensR, bridge);
  }

  // Smooth Arms
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.23, 0.51, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.30, 10), jacketMat);
    upper.position.set(0, -0.15, 0);
    upper.castShadow = true;
    arm.add(upper);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.047, 8, 8), jacketMat);
    elbow.position.set(0, -0.30, 0);
    arm.add(elbow);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.26, 10), skinMat);
    lower.position.set(0, -0.43, 0.015);
    lower.rotation.x = -0.08;
    arm.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.72);
    hand.position.set(0, -0.57, 0.025);
    arm.add(hand);

    torso.add(arm);
    return arm;
  };
  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // Smooth Tapered Legs
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.095, 0.87, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.062, 0.42, 10), pantsMat);
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), pantsMat);
    knee.position.set(0, -0.42, 0);
    leg.add(knee);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.046, 0.38, 10), pantsMat);
    calf.position.set(0, -0.61, 0);
    leg.add(calf);

    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.11, 5, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.05, 1.0, 0.78);
    shoe.position.set(0, -0.825, 0.05);
    leg.add(shoe);

    group.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  const setPoseLean = (t: number) => {
    const breath = Math.sin(t * 1.6) * 0.01;
    torso.position.y = 0.89 + breath;
    torso.rotation.set(0.03, 0.12, 0.12); // leaning back slightly toward the car behind him
    head.rotation.set(-0.04 + Math.sin(t * 0.7) * 0.03, 0.25 + Math.sin(t * 0.45) * 0.08, -0.05);

    // One arm relaxed at side, other arm bent back resting casually on the car door sill
    leftArm.rotation.set(0.18, 0.05, 0.16);
    rightArm.rotation.set(-0.55, 0.28, -0.26);

    // Grounded confident stance
    leftLeg.rotation.set(-0.06, 0.12, 0.04);
    rightLeg.rotation.set(0.06, -0.10, -0.06);
  };

  const setPoseLocomotion = (speedRatio: number, t: number, airborne: boolean) => {
    if (airborne) {
      torso.position.y = 0.94;
      torso.rotation.set(0.12, 0, 0);
      leftArm.rotation.set(-0.6, 0, 0.25);
      rightArm.rotation.set(-0.6, 0, -0.25);
      leftLeg.rotation.set(-0.35, 0, 0);
      rightLeg.rotation.set(0.45, 0, 0);
      return;
    }
    const move = Math.min(1, speedRatio);
    const freq = move > 0.65 ? 11 : 7.5;
    const swing = Math.sin(t * freq) * 0.68 * move;
    const bob = Math.abs(Math.sin(t * freq)) * 0.045 * move + Math.sin(t * 1.8) * 0.008 * (1 - move);

    torso.position.y = 0.92 + bob;
    torso.rotation.set(0.08 * move, Math.sin(t * freq) * 0.08 * move, 0);
    head.rotation.set(-0.04 * move, 0, 0);

    leftLeg.rotation.set(swing, 0, 0);
    rightLeg.rotation.set(-swing, 0, 0);
    leftArm.rotation.set(-swing * 0.85, 0, 0.08);
    rightArm.rotation.set(swing * 0.85, 0, -0.08);
  };

  return {
    group,
    head,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    setPoseLean,
    setPoseLocomotion,
  };
}
