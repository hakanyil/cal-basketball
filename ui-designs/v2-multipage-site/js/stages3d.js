// CAL Basketball — Çok Sayfalı Modüler 3B Sahne Bileşenleri (Three.js r170)
import * as THREE from '../assets/vendor/three.module.min.js';
import {
  THEMES,
  createBackboardTexture,
  createBasketballTextures,
  createCourtTextures,
  createGlowSpriteTexture,
  createPlayerTagSprite,
  createPodiumFaceTexture,
  createVolumetricBeamMaterial,
} from './textures.js';

const COURT_L = 28;
const COURT_W = 15;
const RIM_X = COURT_L / 2 - 1.575;
const RIM_Y = 3.05;

let sharedBallTex = null;
let sharedGlowTex = null;

function getBallTex() {
  if (!sharedBallTex) sharedBallTex = createBasketballTextures();
  return sharedBallTex;
}
function getGlowTex() {
  if (!sharedGlowTex) sharedGlowTex = createGlowSpriteTexture();
  return sharedGlowTex;
}
function activeTheme() {
  return THEMES[document.documentElement.dataset.theme] ?? THEMES.arena;
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.map && m.map !== sharedBallTex?.map && m.map !== sharedGlowTex) m.map.dispose();
        if (m.roughnessMap) m.roughnessMap.dispose();
        if (m.bumpMap && m.bumpMap !== sharedBallTex?.bumpMap) m.bumpMap.dispose();
        m.dispose();
      }
    }
  });
  group.clear();
}

/** Ortak 3B sahne konteyneri: WebGL, ışıklar, gölge, tema senkronu, orbit, görünürlük durdurma */
function createStageHost(container, { fov = 40, eye = [0, 8, 18], target = [0, 1, 0], alpha = false, fogScale = 1 } = {}) {
  const theme0 = activeTheme();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const canvas = renderer.domElement;
  canvas.className = 'stage-canvas';
  container.prepend(canvas);

  const scene = new THREE.Scene();
  if (!alpha) {
    scene.background = new THREE.Color(theme0.bg);
    scene.fog = new THREE.FogExp2(theme0.fog, theme0.fogDensity * fogScale);
  }

  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 180);
  const baseEye = new THREE.Vector3(...eye);
  const baseLook = new THREE.Vector3(...target);
  const curEye = baseEye.clone();
  const curLook = baseLook.clone();
  camera.position.copy(curEye);
  camera.lookAt(curLook);

  // Işık teçhizatı
  const hemi = new THREE.HemisphereLight(theme0.ambientSky, theme0.ambientGround, theme0.ambientIntensity);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(theme0.keyLight, theme0.keyIntensity);
  key.position.set(-9, 24, 13);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 15, bottom: -15, near: 2, far: 65 });
  scene.add(key);

  const rim = new THREE.PointLight(theme0.rimLight, theme0.rimIntensity * 20, 46, 1.5);
  rim.position.set(12, 8.5, -9);
  scene.add(rim);

  const fill = new THREE.PointLight(theme0.fillLight, theme0.fillIntensity * 16, 44, 1.5);
  fill.position.set(-14, 7.5, -8);
  scene.add(fill);

  // Ortam toz parçacıkları
  const dustCount = 110;
  const dPos = new Float32Array(dustCount * 3);
  const dSpd = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dPos[i * 3] = (Math.random() - 0.5) * 32;
    dPos[i * 3 + 1] = Math.random() * 12;
    dPos[i * 3 + 2] = (Math.random() - 0.5) * 22;
    dSpd[i] = 0.15 + Math.random() * 0.3;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: theme0.particleColor,
    map: getGlowTex(),
    size: 0.22,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dust = new THREE.Points(dGeo, dustMat);
  scene.add(dust);

  let orbitYaw = 0;
  let orbitPitch = 0;
  let velYaw = 0;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;
  let ptrX = 0;
  let ptrY = 0;
  let smX = 0;
  let smY = 0;
  let visible = true;
  let tickFn = () => {};
  let themeFn = () => {};
  let clickFn = () => {};
  let hoverFn = () => {};
  const clock = new THREE.Clock();

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragMoved = false;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ptrX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    ptrY = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) dragMoved = true;
      orbitYaw -= dx * 0.007;
      orbitPitch = Math.max(-0.28, Math.min(0.42, orbitPitch + dy * 0.004));
      velYaw = -dx * 0.003;
      lastX = e.clientX;
      lastY = e.clientY;
    } else {
      hoverFn(ptrX, ptrY);
    }
  });
  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    if (!dragMoved) {
      const r = canvas.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      const ny = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
      clickFn(nx, ny);
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { dragging = false; });

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 520 ? Math.min(58, fov + 10) : fov;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(container);
  resize();

  const applyTheme = (theme) => {
    if (!alpha) {
      scene.background.setHex(theme.bg);
      scene.fog.color.setHex(theme.fog);
      scene.fog.density = theme.fogDensity * fogScale;
    }
    hemi.color.setHex(theme.ambientSky);
    hemi.groundColor.setHex(theme.ambientGround);
    hemi.intensity = theme.ambientIntensity;
    key.color.setHex(theme.keyLight);
    key.intensity = theme.keyIntensity;
    rim.color.setHex(theme.rimLight);
    rim.intensity = theme.rimIntensity * 20;
    fill.color.setHex(theme.fillLight);
    fill.intensity = theme.fillIntensity * 16;
    dustMat.color.setHex(theme.particleColor);
    themeFn(theme);
  };
  window.addEventListener('cal-theme-change', () => applyTheme(activeTheme()));

  const loop = () => {
    requestAnimationFrame(loop);
    if (!visible) return;
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;

    smX += (ptrX - smX) * Math.min(1, dt * 4.5);
    smY += (ptrY - smY) * Math.min(1, dt * 4.5);
    if (!dragging) {
      orbitYaw += velYaw;
      velYaw *= 0.92;
    }

    // Hedef kamera + yörünge
    const targetEye = baseEye.clone();
    const offset = targetEye.clone().sub(baseLook);
    const cY = Math.cos(orbitYaw);
    const sY = Math.sin(orbitYaw);
    offset.set(offset.x * cY - offset.z * sY, Math.max(1.2, offset.y + orbitPitch * 6.5), offset.x * sY + offset.z * cY);
    targetEye.copy(baseLook).add(offset);
    targetEye.x += smX * 0.65;
    targetEye.y += smY * 0.35;

    curEye.lerp(targetEye, Math.min(1, dt * 6.5));
    curLook.lerp(baseLook, Math.min(1, dt * 6.5));
    camera.position.copy(curEye);
    camera.lookAt(curLook);

    // Toz parçacıkları
    const attr = dust.geometry.attributes.position;
    for (let i = 0; i < dustCount; i++) {
      let y = attr.getY(i) + dSpd[i] * dt;
      if (y > 12) y = 0.2;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;

    tickFn(t, dt, { smX, smY });
    renderer.render(scene, camera);
  };
  loop();

  return {
    scene,
    camera,
    canvas,
    setCameraTarget(eyeVec, lookVec, resetOrbit = true) {
      baseEye.copy(eyeVec);
      baseLook.copy(lookVec);
      if (resetOrbit) { orbitYaw = 0; orbitPitch = 0; }
    },
    onTick(fn) { tickFn = fn; },
    onTheme(fn) { themeFn = fn; },
    onClick(fn) { clickFn = fn; },
    onHover(fn) { hoverFn = fn; },
  };
}

/** Ortak zemin: cilalı parke saha + apron + parlayan LED çerçeve + isteğe bağlı potalar */
function addCourtFloor(scene, theme, { withHoops = true, withBeams = true } = {}) {
  const group = new THREE.Group();

  const apronMat = new THREE.MeshStandardMaterial({ color: theme.apronColor, roughness: 0.85, metalness: 0.15 });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(COURT_L + 10, 0.36, COURT_W + 9), apronMat);
  apron.position.y = -0.24;
  apron.receiveShadow = true;
  group.add(apron);

  const farMat = new THREE.MeshStandardMaterial({ color: theme.bg, roughness: 0.96 });
  const far = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), farMat);
  far.rotation.x = -Math.PI / 2;
  far.position.y = -0.43;
  far.receiveShadow = true;
  group.add(far);

  const cTex = createCourtTextures(theme);
  const topMat = new THREE.MeshStandardMaterial({ map: cTex.map, roughnessMap: cTex.roughnessMap, roughness: 0.38, metalness: 0.08 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.6, metalness: 0.4 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(COURT_L, 0.24, COURT_W), [edgeMat, edgeMat, topMat, edgeMat, edgeMat, edgeMat]);
  floor.position.y = -0.12;
  floor.receiveShadow = true;
  group.add(floor);

  const ledMat = new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.72 });
  const pts = [
    new THREE.Vector3(-COURT_L / 2 - 0.18, 0.015, -COURT_W / 2 - 0.18),
    new THREE.Vector3(COURT_L / 2 + 0.18, 0.015, -COURT_W / 2 - 0.18),
    new THREE.Vector3(COURT_L / 2 + 0.18, 0.015, COURT_W / 2 + 0.18),
    new THREE.Vector3(-COURT_L / 2 - 0.18, 0.015, COURT_W / 2 + 0.18),
    new THREE.Vector3(-COURT_L / 2 - 0.18, 0.015, -COURT_W / 2 - 0.18),
  ];
  const led = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.02), 72, 0.035, 6, false), ledMat);
  group.add(led);

  let hoops = null;
  let boardMat = null;
  let rimMat = null;
  if (withHoops) {
    boardMat = new THREE.MeshPhysicalMaterial({
      map: createBackboardTexture(theme.accentHex),
      transparent: true, opacity: 0.92, roughness: 0.08, metalness: 0.1,
    });
    rimMat = new THREE.MeshStandardMaterial({
      color: theme.accent, emissive: theme.accent, emissiveIntensity: 0.42, roughness: 0.25, metalness: 0.75,
    });
    const makeHoop = (side) => {
      const hg = new THREE.Group();
      const metal = new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.35, metalness: 0.85 });
      const pad = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.85), pad);
      base.position.set(side * (COURT_L / 2 + 1.5), 0.675, 0);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.22), metal);
      post.position.set(side * (COURT_L / 2 + 1.1), 2.1, 0);
      post.rotation.z = side * 0.18;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.17, 0.17), metal);
      arm.position.set(side * (COURT_L / 2 - 0.1), 3.45, 0);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.08, 1.84), boardMat);
      board.position.set(side * (COURT_L / 2 - 1.2), 3.45, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 10, 32), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(side * RIM_X, RIM_Y, 0);

      const netGroup = new THREE.Group();
      netGroup.position.set(side * RIM_X, RIM_Y, 0);
      const netMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.7, transparent: true, opacity: 0.82 });
      for (let i = 0; i < 10; i++) {
        const a0 = (i / 10) * Math.PI * 2;
        const a1 = ((i + 0.5) / 10) * Math.PI * 2;
        const c = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(a0) * 0.23, 0, Math.sin(a0) * 0.23),
          new THREE.Vector3(Math.cos(a1) * 0.18, -0.22, Math.sin(a1) * 0.18),
          new THREE.Vector3(Math.cos(a0) * 0.145, -0.44, Math.sin(a0) * 0.145),
        ]);
        netGroup.add(new THREE.Mesh(new THREE.TubeGeometry(c, 6, 0.009, 4, false), netMat));
      }
      hg.add(base, post, arm, board, rim, netGroup);
      return { group: hg, netGroup };
    };
    hoops = { left: makeHoop(-1), right: makeHoop(1) };
    group.add(hoops.left.group, hoops.right.group);
  }

  let beamMat = null;
  if (withBeams) {
    beamMat = createVolumetricBeamMaterial(theme.beamColor, theme.beamOpacity);
    for (const [x, z, rz] of [[-9, -5.2, -0.18], [9, -5.2, 0.18], [0, -4.5, 0]]) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 5.4, 15, 24, 1, true), beamMat);
      mesh.position.set(x, 8.2, z);
      mesh.rotation.set(0.28, 0, rz);
      group.add(mesh);
    }
  }

  scene.add(group);

  return {
    group,
    hoops,
    beamMat,
    updateTheme(newTheme) {
      apronMat.color.setHex(newTheme.apronColor);
      farMat.color.setHex(newTheme.bg);
      ledMat.color.setHex(newTheme.accent);
      const nt = createCourtTextures(newTheme);
      topMat.map?.dispose();
      topMat.roughnessMap?.dispose();
      topMat.map = nt.map;
      topMat.roughnessMap = nt.roughnessMap;
      topMat.needsUpdate = true;
      if (boardMat) {
        boardMat.map?.dispose();
        boardMat.map = createBackboardTexture(newTheme.accentHex);
        boardMat.needsUpdate = true;
      }
      if (rimMat) {
        rimMat.color.setHex(newTheme.accent);
        rimMat.emissive.setHex(newTheme.accent);
      }
      if (beamMat) {
        beamMat.uniforms.uColor.value.setHex(newTheme.beamColor);
        beamMat.uniforms.uOpacity.value = newTheme.beamOpacity;
      }
    },
  };
}

/** Heykelsi oyuncu figürü */
function createSculptedPlayer(player, theme, subtitle = '') {
  const group = new THREE.Group();
  const isA = player.team === 'A';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isA ? 0x121419 : 0xf4f5f7,
    roughness: isA ? 0.28 : 0.35,
    metalness: isA ? 0.55 : 0.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isA ? 0xffffff : 0x16181e,
    emissive: isA ? theme.accent : 0x000000,
    emissiveIntensity: isA ? 0.25 : 0,
    roughness: 0.3,
    metalness: 0.7,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.14, 24), trimMat);
  base.position.y = 0.07;
  base.castShadow = true;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.92, 10, 20), bodyMat);
  torso.position.y = 0.88;
  torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.045, 10, 28), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.38;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), bodyMat);
  head.position.y = 1.92;
  head.castShadow = true;

  const haloMat = new THREE.MeshBasicMaterial({
    color: isA ? 0xffffff : theme.accent,
    transparent: true, opacity: 0.55, side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.74, 32), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;

  const tag = createPlayerTagSprite(player.name, player.team, theme.accentHex, subtitle);
  tag.position.y = 2.68;

  const hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.5, 12), new THREE.MeshBasicMaterial({ visible: false }));
  hitMesh.position.y = 1.25;
  hitMesh.userData = { player, figure: group };

  group.add(base, torso, collar, head, halo, tag, hitMesh);
  group.userData = { player, halo, haloMat, hitMesh };
  return group;
}

// =========================================================================
// 1. HERO BASKETBOL TOPU SAHNESİ (Ana sayfa üst banner)
// =========================================================================
export function mountHeroBallStage(container) {
  const host = createStageHost(container, { fov: 36, eye: [0, 0.4, 6.2], target: [0, 0.15, 0], alpha: true });
  const theme = activeTheme();
  const ballTex = getBallTex();

  const root = new THREE.Group();
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(1.52, 64, 48),
    new THREE.MeshStandardMaterial({ map: ballTex.map, bumpMap: ballTex.bumpMap, bumpScale: 0.035, roughness: 0.54, metalness: 0.06 }),
  );
  ball.castShadow = true;
  root.add(ball);

  // CAL logosunun ikonik 9 noktalı şut yayı
  const dotsGroup = new THREE.Group();
  const dotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.2 });
  const tipMat = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: 1.4, roughness: 0.15 });
  const dots = [];
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const ang = Math.PI * 0.96 - u * Math.PI * 0.78;
    const isTip = i === 8;
    const sp = new THREE.Mesh(new THREE.SphereGeometry(isTip ? 0.18 : 0.08, 20, 16), isTip ? tipMat : dotMat);
    sp.position.set(Math.cos(ang) * 2.25, Math.sin(ang) * 1.98 + 0.16, Math.sin(u * Math.PI) * 0.24);
    sp.userData = { baseY: sp.position.y, phase: i * 0.45 };
    dotsGroup.add(sp);
    dots.push(sp);
  }
  root.add(dotsGroup);

  const gyroMat = new THREE.MeshStandardMaterial({
    color: theme.accent, emissive: theme.accent, emissiveIntensity: 0.55,
    roughness: 0.2, metalness: 0.85, transparent: true, opacity: 0.72,
  });
  const gyro = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.017, 10, 96), gyroMat);
  gyro.rotation.set(Math.PI * 0.38, -0.25, 0);
  root.add(gyro);

  const spot = new THREE.PointLight(theme.accent, 22, 16, 1.4);
  spot.position.set(2.5, 2.5, 3.8);
  host.scene.add(root, spot);

  let spinBoost = 0;
  host.onClick(() => { spinBoost = 11; });
  host.onTheme((nt) => {
    tipMat.color.setHex(nt.accent);
    tipMat.emissive.setHex(nt.accent);
    gyroMat.color.setHex(nt.accent);
    gyroMat.emissive.setHex(nt.accent);
    spot.color.setHex(nt.accent);
  });
  host.onTick((t, dt, { smX, smY }) => {
    spinBoost *= 0.95;
    root.position.y = Math.sin(t * 1.5) * 0.12;
    ball.rotation.y += dt * (0.45 + spinBoost);
    ball.rotation.x = Math.sin(t * 0.6) * 0.14 + smY * 0.22;
    gyro.rotation.z = t * 0.3;
    dotsGroup.rotation.y = Math.sin(t * 0.5) * 0.18 + smX * 0.25;
    for (const d of dots) d.position.y = d.userData.baseY + Math.sin(t * 2.4 + d.userData.phase) * 0.055;
  });

  return { spin: () => { spinBoost = 12; } };
}

// =========================================================================
// 2. CANLI 3B SAHA & TAKTİK DİZİLİŞ SAHNESİ (Ana sayfa + Maçlar)
// =========================================================================
const PLAY_SPOTS = [[-10.2, 0], [-6.8, -4.6], [-6.8, 4.6], [-3.2, -2.3], [-3.2, 2.4]];
const LINEUP_SPOTS = {
  1: [-4.0, 0.0],   // PG
  2: [-6.6, -4.5],  // SG
  3: [-6.6, 4.5],   // SF
  4: [-9.8, -2.5],  // PF
  5: [-10.4, 2.2],  // C
};
export const COURT_PRESETS = {
  broadcast: [new THREE.Vector3(0, 14.2, 22.8), new THREE.Vector3(0, 0.3, 0)],
  courtside: [new THREE.Vector3(-3.2, 2.5, 10.6), new THREE.Vector3(3.2, 1.7, 0)],
  backboard: [new THREE.Vector3(16.6, 5.2, 3.6), new THREE.Vector3(4.0, 1.8, 0)],
  overhead: [new THREE.Vector3(0, 27.5, 2.2), new THREE.Vector3(0, 0, 0)],
};

export function mountCourtStage(container, { players = [], lineupMode = false, onSelectPlayer, onShotScored } = {}) {
  const host = createStageHost(container, { fov: 39, eye: [0, 14.2, 22.8], target: [0, 0.3, 0] });
  const theme0 = activeTheme();
  const court = addCourtFloor(host.scene, theme0, { withHoops: true, withBeams: true });

  const playersGroup = new THREE.Group();
  host.scene.add(playersGroup);

  const ballTex = getBallTex();
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 28, 20),
    new THREE.MeshStandardMaterial({ map: ballTex.map, bumpMap: ballTex.bumpMap, bumpScale: 0.03, roughness: 0.55 }),
  );
  ball.castShadow = true;
  ball.visible = !lineupMode;
  host.scene.add(ball);

  // Kuyruklu iz + kıvılcım sistemi
  const trailMeshes = [];
  const trailPositions = [];
  for (let i = 0; i < 18; i++) {
    const f = 1 - i / 18;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.15 * f + 0.03, 8, 6),
      new THREE.MeshBasicMaterial({ color: theme0.accent, transparent: true, opacity: f * 0.4, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    m.visible = false;
    host.scene.add(m);
    trailMeshes.push(m);
  }

  const maxSparks = 64;
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSparks * 3), 3));
  const sparkMat = new THREE.PointsMaterial({ color: 0xffb766, map: getGlowTex(), size: 0.36, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparkPoints = new THREE.Points(spGeo, sparkMat);
  host.scene.add(sparkPoints);

  const swishFlash = new THREE.PointLight(theme0.accent, 0, 14, 1.5);
  host.scene.add(swishFlash);

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let figures = [];
  let hitMeshes = [];
  let hovered = null;
  let selectedId = null;
  let shot = null;
  let shotLine = null;
  let autoTimer = 6.5;
  let sparks = [];
  const netRipples = { left: 0, right: 0 };

  const rebuildPlayers = (list) => {
    disposeGroup(playersGroup);
    figures = [];
    hitMeshes = [];
    const t = activeTheme();
    const counts = { A: 0, B: 0 };
    for (const p of list) {
      const idx = counts[p.team]++;
      if (idx >= 5) continue;
      const sub = lineupMode
        ? `${p.captain ? '★ KAPTAN' : (p.position ? `POZ ${p.position}` : (p.team === 'A' ? 'SİYAH' : 'BEYAZ'))}`
        : (p.stats ? `${p.stats.pts} SAYI · ${p.stats.eff} EFF` : '');
      const fig = createSculptedPlayer(p, t, sub);
      const spot = lineupMode && p.position && LINEUP_SPOTS[p.position]
        ? LINEUP_SPOTS[p.position]
        : PLAY_SPOTS[idx % PLAY_SPOTS.length];
      fig.userData.home = p.team === 'A' ? [spot[0], spot[1]] : [-spot[0], -spot[1]];
      fig.position.set(fig.userData.home[0], 0, fig.userData.home[1]);
      playersGroup.add(fig);
      figures.push(fig);
      hitMeshes.push(fig.userData.hitMesh);
    }
  };
  rebuildPlayers(players);

  const triggerShot = () => {
    if (shot || lineupMode) return;
    const shooter = figures[Math.floor(Math.random() * Math.max(1, figures.length))];
    const start = shooter ? new THREE.Vector3(shooter.position.x, 2.2, shooter.position.z) : new THREE.Vector3(4, 2.2, 3.5);
    const toRight = start.x < 7.5;
    const end = new THREE.Vector3((toRight ? 1 : -1) * RIM_X, RIM_Y + 0.05, 0);
    const mid = start.clone().lerp(end, 0.52);
    mid.y = Math.max(start.y, end.y) + 4.1;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

    if (shotLine) { host.scene.remove(shotLine); shotLine.geometry.dispose(); shotLine.material.dispose(); }
    shotLine = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 44, 0.045, 6, false),
      new THREE.MeshBasicMaterial({ color: activeTheme().accent, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }),
    );
    host.scene.add(shotLine);
    shot = { curve, end, side: toRight ? 'right' : 'left', elapsed: 0, duration: 1.32, scored: false, shooterName: shooter?.userData?.player?.name ?? 'CAL' };
  };

  host.onHover((nx, ny) => {
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, host.camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    hovered = hits[0]?.object?.userData?.figure ?? null;
    host.canvas.style.cursor = hovered ? 'pointer' : 'grab';
  });

  host.onClick((nx, ny) => {
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, host.camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    const pl = hits[0]?.object?.userData?.player;
    if (pl) {
      selectedId = pl.playerId;
      onSelectPlayer?.(pl);
    }
  });

  host.onTheme((nt) => {
    court.updateTheme(nt);
    swishFlash.color.setHex(nt.accent);
    for (const tm of trailMeshes) tm.material.color.setHex(nt.accent);
    rebuildPlayers(players);
  });

  host.onTick((t, dt) => {
    if (court.beamMat) court.beamMat.uniforms.uTime.value = t;

    figures.forEach((fig, i) => {
      const [hx, hz] = fig.userData.home;
      if (lineupMode) {
        fig.position.set(hx, Math.abs(Math.sin(t * 2.2 + i)) * 0.05, hz);
      } else {
        fig.position.set(hx + Math.sin(t * 0.65 + i * 1.7) * 1.3, Math.abs(Math.sin(t * 3.6 + i)) * 0.06, hz + Math.cos(t * 0.5 + i * 2.1) * 1.0);
      }
      const hot = fig === hovered || fig.userData.player.playerId === selectedId;
      const sc = hot ? 1.38 + Math.sin(t * 6) * 0.08 : 1;
      fig.userData.halo.scale.lerp(new THREE.Vector3(sc, sc, 1), 0.15);
      fig.userData.haloMat.opacity = hot ? 0.95 : 0.45;
    });

    if (!lineupMode && figures.length) {
      if (!shot) {
        autoTimer -= dt;
        if (autoTimer <= 0) { autoTimer = 9.5; triggerShot(); }
        const dur = 2.4;
        const turn = Math.floor(t / dur);
        const from = figures[(turn * 3) % figures.length].position;
        const to = figures[((turn + 1) * 3) % figures.length].position;
        const u = (t % dur) / dur;
        if (u < 0.56) ball.position.set(from.x + 0.5, 0.32 + Math.abs(Math.sin(t * 9.5)) * 0.9, from.z + 0.3);
        else {
          const v = (u - 0.56) / 0.44;
          ball.position.set(from.x + 0.5 + (to.x - from.x) * v, 1.25 + Math.sin(Math.PI * v) * 2.0, from.z + 0.3 + (to.z - from.z) * v);
        }
        ball.rotation.y += dt * 4;
      } else {
        shot.elapsed += dt;
        const u = Math.min(1, shot.elapsed / shot.duration);
        if (u < 0.86) {
          ball.position.copy(shot.curve.getPoint(u / 0.86));
          ball.rotation.x -= dt * 11;
        } else {
          if (!shot.scored) {
            shot.scored = true;
            netRipples[shot.side] = 1;
            swishFlash.position.copy(shot.end);
            swishFlash.intensity = 34;
            sparks = Array.from({ length: maxSparks }, () => {
              const a = Math.random() * Math.PI * 2;
              const s = 2 + Math.random() * 4.8;
              return { x: shot.end.x, y: shot.end.y, z: shot.end.z, vx: Math.cos(a) * s, vy: 1.8 + Math.random() * 4, vz: Math.sin(a) * s, life: 1 };
            });
            sparkMat.opacity = 1;
            onShotScored?.(shot.shooterName);
          }
          ball.position.set(shot.end.x, RIM_Y - ((u - 0.86) / 0.14) * 2.75, shot.end.z);
        }
        if (shotLine) shotLine.material.opacity = Math.max(0, (1 - u) * 0.85);
        if (u >= 1) {
          shot = null;
          if (shotLine) { host.scene.remove(shotLine); shotLine.geometry.dispose(); shotLine.material.dispose(); shotLine = null; }
        }
      }

      trailPositions.unshift(ball.position.clone());
      if (trailPositions.length > trailMeshes.length) trailPositions.pop();
      trailMeshes.forEach((m, i) => { if (trailPositions[i]) { m.visible = true; m.position.copy(trailPositions[i]); } });
    }

    // File dalgalanması + kıvılcım
    for (const side of ['left', 'right']) {
      if (netRipples[side] > 0.005) {
        netRipples[side] *= 0.92;
        const f = 1 + Math.sin(t * 26) * netRipples[side] * 0.34;
        court.hoops[side].netGroup.scale.set(f, 1 - netRipples[side] * 0.14, f);
      } else {
        court.hoops[side].netGroup.scale.set(1, 1, 1);
      }
    }
    swishFlash.intensity *= 0.88;
    if (sparks.length) {
      const attr = sparkPoints.geometry.attributes.position;
      let alive = 0;
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        sp.life -= dt * 1.3;
        if (sp.life > 0) {
          alive++;
          sp.vy -= 9.8 * dt;
          sp.x += sp.vx * dt; sp.y = Math.max(0.05, sp.y + sp.vy * dt); sp.z += sp.vz * dt;
          attr.setXYZ(i, sp.x, sp.y, sp.z);
        } else attr.setXYZ(i, 0, -20, 0);
      }
      attr.needsUpdate = true;
      sparkMat.opacity = alive ? Math.min(1, alive / 24) : 0;
      if (!alive) sparks = [];
    }
  });

  return {
    setPreset(name) {
      const p = COURT_PRESETS[name];
      if (p) host.setCameraTarget(p[0], p[1], true);
    },
    triggerShot,
    focusPlayer(id) { selectedId = id; },
    setPlayers(next) { players = next; rebuildPlayers(next); },
  };
}

// =========================================================================
// 3. 3B LİDERLİK PODYUMU SAHNESİ (İstatistik sayfası)
// =========================================================================
export function mountPodiumStage(container) {
  const host = createStageHost(container, { fov: 38, eye: [0, 4.8, 15.8], target: [0, 2.35, 0] });
  const court = addCourtFloor(host.scene, activeTheme(), { withHoops: false, withBeams: true });
  const podiumGroup = new THREE.Group();
  host.scene.add(podiumGroup);

  let pillars = [];
  let lastEntries = [];

  const renderPodium = (entries) => {
    lastEntries = entries;
    disposeGroup(podiumGroup);
    pillars = [];
    if (!entries?.length) return;
    const theme = activeTheme();
    const ordered = [entries[1], entries[0], entries[2]].filter(Boolean);
    const xPos = ordered.length === 3 ? [-3.35, 0, 3.35] : ordered.map((_, i) => (i - (ordered.length - 1) / 2) * 3.2);

    ordered.forEach((entry, i) => {
      const isFirst = entry.rank === 1;
      const targetH = 0.95 + entry.ratio * (isFirst ? 1.85 : 1.35);
      const col = new THREE.Group();
      col.position.set(xPos[i], 0, 0);

      const boxGeo = new THREE.BoxGeometry(2.45, 1, 2.45);
      const sideMat = new THREE.MeshStandardMaterial({ color: theme.podiumBody, roughness: 0.28, metalness: 0.72 });
      const topMat = new THREE.MeshStandardMaterial({
        color: isFirst ? theme.accent : 0x1c202a,
        emissive: isFirst ? theme.accent : 0x000000,
        emissiveIntensity: isFirst ? 0.45 : 0,
        roughness: 0.25, metalness: 0.5,
      });
      const frontMat = new THREE.MeshStandardMaterial({
        map: createPodiumFaceTexture(entry.rank, entry.valueText, theme.accentHex, isFirst),
        roughness: 0.3, metalness: 0.45,
      });
      const pillar = new THREE.Mesh(boxGeo, [sideMat, sideMat, topMat, sideMat, frontMat, sideMat]);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      pillar.add(new THREE.LineSegments(
        new THREE.EdgesGeometry(boxGeo),
        new THREE.LineBasicMaterial({ color: isFirst ? theme.accent : 0xffffff, transparent: true, opacity: isFirst ? 0.85 : 0.28 }),
      ));
      pillar.position.y = 0.5;

      const scaleHolder = new THREE.Group();
      scaleHolder.add(pillar);
      scaleHolder.scale.y = 0.05;
      col.add(scaleHolder);

      const topGroup = new THREE.Group();
      const fig = createSculptedPlayer({ name: entry.name, team: entry.team }, theme, `#${entry.rank} · ${entry.valueText}`);
      fig.scale.setScalar(isFirst ? 1.02 : 0.9);
      topGroup.add(fig);
      col.add(topGroup);

      podiumGroup.add(col);
      pillars.push({ scaleHolder, topGroup, curH: 0.05, targetH, phase: i * 1.4 });
    });
  };

  host.onTheme((nt) => {
    court.updateTheme(nt);
    renderPodium(lastEntries);
  });

  host.onTick((t, dt) => {
    if (court.beamMat) court.beamMat.uniforms.uTime.value = t;
    for (const p of pillars) {
      p.curH += (p.targetH - p.curH) * Math.min(1, dt * 7);
      p.scaleHolder.scale.y = Math.max(0.05, p.curH);
      p.topGroup.position.y = p.curH + Math.abs(Math.sin(t * 2.4 + p.phase)) * 0.06;
    }
  });

  return { update: renderPodium };
}

// =========================================================================
// 4. OYUNCU SPOT PEDESTAL SAHNESİ (Oyuncu profil sayfası)
// =========================================================================
export function mountSpotlightStage(container) {
  const host = createStageHost(container, { fov: 36, eye: [0, 3.6, 10.6], target: [0, 2.25, 0] });
  const court = addCourtFloor(host.scene, activeTheme(), { withHoops: false, withBeams: true });
  const spotGroup = new THREE.Group();
  host.scene.add(spotGroup);

  let halos = [];
  let figure = null;
  let lastPlayer = null;

  const renderPlayer = (player, subtitle = '') => {
    lastPlayer = { player, subtitle };
    disposeGroup(spotGroup);
    if (!player) return;
    const theme = activeTheme();

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 2.08, 0.68, 36),
      new THREE.MeshStandardMaterial({ color: theme.podiumBody, roughness: 0.25, metalness: 0.72 }),
    );
    ped.position.y = 0.34;
    ped.castShadow = true;
    ped.receiveShadow = true;
    spotGroup.add(ped);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.045, 12, 64), new THREE.MeshBasicMaterial({ color: theme.accent }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.68;
    spotGroup.add(ring);

    const h1 = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.025, 10, 72), new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.8 }));
    h1.position.y = 2.15; h1.rotation.x = 1.15;
    const h2 = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.018, 10, 72), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
    h2.position.y = 2.15; h2.rotation.x = -0.85;
    spotGroup.add(h1, h2);
    halos = [h1, h2];

    figure = createSculptedPlayer(player, theme, subtitle);
    figure.scale.setScalar(1.3);
    figure.position.y = 0.68;
    spotGroup.add(figure);
  };

  host.onTheme((nt) => {
    court.updateTheme(nt);
    if (lastPlayer) renderPlayer(lastPlayer.player, lastPlayer.subtitle);
  });

  host.onTick((t) => {
    if (court.beamMat) court.beamMat.uniforms.uTime.value = t;
    if (halos[0]) halos[0].rotation.z = t * 0.8;
    if (halos[1]) halos[1].rotation.z = -t * 0.55;
    if (figure) figure.rotation.y = Math.sin(t * 0.7) * 0.45;
  });

  return { update: renderPlayer };
}

// =========================================================================
// 5. 3B MAÇ MOMENTUM DALGASI SAHNESİ (Maç detay sayfası)
// =========================================================================
export function mountWaveStage(container, game) {
  const host = createStageHost(container, { fov: 38, eye: [2.4, 5.8, 18.2], target: [0, 1.8, 0] });
  const court = addCourtFloor(host.scene, activeTheme(), { withHoops: true, withBeams: true });
  const waveGroup = new THREE.Group();
  waveGroup.position.y = 0.25;
  host.scene.add(waveGroup);

  let currentGame = game;
  let bars = [];

  const buildWave = (g) => {
    currentGame = g;
    disposeGroup(waveGroup);
    bars = [];
    if (!g?.flow?.length) return;
    const theme = activeTheme();
    const pts = g.flow;
    const maxAbs = Math.max(8, ...pts.map((p) => Math.abs(p.diff)));
    const spanX = 22;
    const curvePts = [];

    const matA = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8aa8ff, emissiveIntensity: 0.32, roughness: 0.25, metalness: 0.6 });
    const matB = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: 0.52, roughness: 0.25, metalness: 0.4 });

    const zero = new THREE.Mesh(new THREE.BoxGeometry(spanX + 1, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    zero.position.y = 2.15;
    waveGroup.add(zero);

    const step = Math.max(1, Math.floor(pts.length / 44));
    const sampled = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    sampled.forEach((p, idx) => {
      const u = sampled.length > 1 ? idx / (sampled.length - 1) : 0.5;
      const x = (u - 0.5) * spanX;
      const norm = p.diff / maxAbs;
      const y = 2.15 + norm * 2.0;
      curvePts.push(new THREE.Vector3(x, y, 0));

      const barH = Math.max(0.12, Math.abs(norm) * 1.95);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, barH, 0.24), p.diff >= 0 ? matA : matB);
      bar.position.set(x, 2.15 + (p.diff >= 0 ? barH / 2 : -barH / 2), 0);
      bar.scale.y = 0.01;
      bar.userData = { delay: idx * 0.012 };
      waveGroup.add(bar);
      bars.push(bar);
    });

    if (curvePts.length >= 2) {
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 110, 0.072, 8, false),
        new THREE.MeshBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.92 }),
      );
      waveGroup.add(tube);
    }
  };
  buildWave(game);

  let animStart = performance.now();
  host.onTheme((nt) => {
    court.updateTheme(nt);
    buildWave(currentGame);
    animStart = performance.now();
  });

  host.onTick((t) => {
    if (court.beamMat) court.beamMat.uniforms.uTime.value = t;
    const elapsed = (performance.now() - animStart) / 1000;
    for (const b of bars) {
      const p = Math.max(0, Math.min(1, (elapsed - b.userData.delay) / 0.55));
      b.scale.y = Math.max(0.01, 1 - (1 - p) ** 3);
    }
  });

  return { update(g) { buildWave(g); animStart = performance.now(); } };
}

// =========================================================================
// 6. 3B KARŞILAŞTIRMA SÜTUNLARI SAHNESİ (Karşılaştır sayfası)
// =========================================================================
export function mountCompareBarsStage(container) {
  const host = createStageHost(container, { fov: 38, eye: [0, 5.4, 16.5], target: [0, 1.8, 0] });
  const court = addCourtFloor(host.scene, activeTheme(), { withHoops: false, withBeams: true });
  const barsGroup = new THREE.Group();
  host.scene.add(barsGroup);

  let animated = [];
  let lastData = null;

  const renderBars = (items) => {
    // items: [{ label, a, b, textA, textB }]
    lastData = items;
    disposeGroup(barsGroup);
    animated = [];
    if (!items?.length) return;
    const theme = activeTheme();

    const matA = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, emissive: 0x6c88cc, emissiveIntensity: 0.18, roughness: 0.28, metalness: 0.35 });
    const matB = new THREE.MeshStandardMaterial({ color: theme.accent, emissive: theme.accent, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.35 });

    const spacing = 3.1;
    const startX = -((items.length - 1) * spacing) / 2;

    items.forEach((item, i) => {
      const gx = startX + i * spacing;
      const maxPair = Math.max(0.01, item.a || 0, item.b || 0);
      const hA = Math.max(0.15, ((item.a || 0) / maxPair) * 3.4);
      const hB = Math.max(0.15, ((item.b || 0) / maxPair) * 3.4);

      const addCol = (xOff, targetH, mat, text, teamCode) => {
        const holder = new THREE.Group();
        holder.position.set(gx + xOff, 0, 0);
        const geo = new THREE.BoxGeometry(0.92, 1, 0.92);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.y = 0.5;
        mesh.castShadow = true;
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })));
        holder.add(mesh);
        holder.scale.y = 0.05;

        const tag = createPlayerTagSprite(text, teamCode, theme.accentHex);
        tag.scale.multiplyScalar(0.8);
        tag.position.set(gx + xOff, targetH + 0.65, 0);
        barsGroup.add(holder, tag);
        animated.push({ holder, tag, curH: 0.05, targetH });
      };

      addCol(-0.56, hA, matA, item.textA, 'B');
      addCol(0.56, hB, matB, item.textB, 'A');

      const lbl = createPlayerTagSprite(item.label, 'A', theme.accentHex);
      lbl.scale.multiplyScalar(0.88);
      lbl.position.set(gx, 0.48, 1.55);
      barsGroup.add(lbl);
    });
  };

  host.onTheme((nt) => {
    court.updateTheme(nt);
    renderBars(lastData);
  });

  host.onTick((t, dt) => {
    if (court.beamMat) court.beamMat.uniforms.uTime.value = t;
    for (const a of animated) {
      a.curH += (a.targetH - a.curH) * Math.min(1, dt * 7);
      a.holder.scale.y = Math.max(0.05, a.curH);
      a.tag.position.y = a.curH + 0.55;
    }
  });

  return { update: renderBars };
}
