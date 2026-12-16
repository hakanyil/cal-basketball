// CAL Basketball — V1 Scroll-Güçlü Sinematik 3B Stadyum Motoru (Three.js r170)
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
const PLAY_SPOTS = [[-10.2, 0.0], [-6.8, -4.6], [-6.8, 4.6], [-3.2, -2.3], [-3.2, 2.4]];

const CHAPTER_CAMERAS = [
  { pos: new THREE.Vector3(-2.15, 4.45, 7.1), look: new THREE.Vector3(-1.3, 4.15, 0) },
  { pos: new THREE.Vector3(0.0, 14.6, 23.6), look: new THREE.Vector3(0, 0.2, 0.4) },
  { pos: new THREE.Vector3(-8.8, 3.35, 9.6), look: new THREE.Vector3(-2.2, 2.05, 0) },
  { pos: new THREE.Vector3(0.0, 5.4, 17.8), look: new THREE.Vector3(0, 2.7, 0) },
  { pos: new THREE.Vector3(2.8, 6.6, 19.2), look: new THREE.Vector3(0, 1.0, 0.6) },
  { pos: new THREE.Vector3(0.0, 24.0, 17.0), look: new THREE.Vector3(0, 0, 0) },
];

export const COURT_PRESETS = {
  broadcast: { pos: new THREE.Vector3(0, 14.6, 23.6), look: new THREE.Vector3(0, 0.2, 0.4) },
  courtside: { pos: new THREE.Vector3(-3.5, 2.4, 10.8), look: new THREE.Vector3(3.5, 1.8, 0) },
  backboard: { pos: new THREE.Vector3(16.8, 5.2, 3.6), look: new THREE.Vector3(4.0, 1.8, 0) },
  overhead: { pos: new THREE.Vector3(0, 28.5, 2.4), look: new THREE.Vector3(0, 0, 0) },
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        if (m.roughnessMap) m.roughnessMap.dispose();
        if (m.bumpMap) m.bumpMap.dispose();
        m.dispose();
      }
    }
  });
  group.clear();
}

export class Arena3D {
  constructor(canvas, { onSelectPlayer, onShotScored } = {}) {
    this.canvas = canvas;
    this.onSelectPlayer = onSelectPlayer ?? (() => {});
    this.onShotScored = onShotScored ?? (() => {});
    this.theme = THEMES.arena;
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.scrollTarget = 0;
    this.scrollCurrent = 0;
    this.pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.orbitVelYaw = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastPointer = { x: 0, y: 0 };
    this.activePreset = 'broadcast';
    this.heroSpinBoost = 0;
    this.selectedPlayerId = null;
    this.hoveredPlayer = null;
    this.cameraShake = 0;

    this.shotState = null;
    this.autoShotTimer = 5.5;
    this.netRipples = { left: 0, right: 0 };
    this.sparks = [];
    this.trailPositions = [];
    this.podiumPillars = [];
    this.playerFigures = [];
    this.clickableMeshes = [];

    this._initRenderer();
    this._initScene();
    this._buildLightsAndBeams();
    this._buildCourtAndHoops();
    this._buildHeroShowcase();
    this._buildAtmosphereParticles();
    this._buildSparkSystem();
    this._buildDynamicStages();
    this._bindEvents();

    this.clock = new THREE.Clock();
    this._resize();
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.theme.bg);
    this.scene.fog = new THREE.FogExp2(this.theme.fog, this.theme.fogDensity);
    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 180);
    this.camera.position.copy(CHAPTER_CAMERAS[0].pos);
    this.camera.lookAt(CHAPTER_CAMERAS[0].look);
    this.camPos = CHAPTER_CAMERAS[0].pos.clone();
    this.camLook = CHAPTER_CAMERAS[0].look.clone();
    this.raycaster = new THREE.Raycaster();
    this.rayNdc = new THREE.Vector2();
    this.ballTextures = createBasketballTextures();
    this.glowTex = createGlowSpriteTexture();
  }

  _buildLightsAndBeams() {
    this.hemiLight = new THREE.HemisphereLight(this.theme.ambientSky, this.theme.ambientGround, this.theme.ambientIntensity);
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(this.theme.keyLight, this.theme.keyIntensity);
    this.keyLight.position.set(-9, 24, 13);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.bias = -0.0004;
    Object.assign(this.keyLight.shadow.camera, { left: -20, right: 20, top: 15, bottom: -15, near: 2, far: 65 });
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.PointLight(this.theme.rimLight, this.theme.rimIntensity * 22, 48, 1.5);
    this.rimLight.position.set(12, 8.5, -9);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.PointLight(this.theme.fillLight, this.theme.fillIntensity * 18, 46, 1.5);
    this.fillLight.position.set(-14, 7.5, -8);
    this.scene.add(this.fillLight);

    this.heroSpot = new THREE.PointLight(this.theme.accent, 22, 16, 1.4);
    this.heroSpot.position.set(2.4, 6.2, 3.6);
    this.scene.add(this.heroSpot);

    this.swishFlash = new THREE.PointLight(this.theme.accent, 0, 14, 1.5);
    this.swishFlash.position.set(RIM_X, RIM_Y + 0.3, 0);
    this.scene.add(this.swishFlash);

    this.trussGroup = new THREE.Group();
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.7, metalness: 0.6 });
    const lightBarMat = new THREE.MeshBasicMaterial({ color: 0xfff3e0 });
    for (const z of [-6.8, 6.8]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(30, 0.25, 0.25), trussMat);
      beam.position.set(0, 15.2, z);
      this.trussGroup.add(beam);
      for (const x of [-10, -3.5, 3.5, 10]) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.55), lightBarMat);
        panel.position.set(x, 15.02, z);
        this.trussGroup.add(panel);
      }
    }
    this.scene.add(this.trussGroup);

    this.beamMat = createVolumetricBeamMaterial(this.theme.beamColor, this.theme.beamOpacity);
    for (const cfg of [
      { pos: [-10, 8.2, -5.8], rot: [0.34, 0, -0.18], rTop: 0.6, rBot: 5.5, h: 15 },
      { pos: [10, 8.2, -5.8], rot: [0.34, 0, 0.18], rTop: 0.6, rBot: 5.5, h: 15 },
      { pos: [0, 8.8, -4.5], rot: [0.24, 0, 0], rTop: 0.9, rBot: 6.4, h: 15.5 },
      { pos: [-5.2, 7.6, -2.5], rot: [0.16, 0, 0.04], rTop: 0.5, rBot: 4.0, h: 14 },
    ]) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(cfg.rTop, cfg.rBot, cfg.h, 32, 1, true), this.beamMat);
      mesh.position.set(...cfg.pos);
      mesh.rotation.set(...cfg.rot);
      this.scene.add(mesh);
    }
  }

  _buildCourtAndHoops() {
    this.courtGroup = new THREE.Group();
    this.apronMat = new THREE.MeshStandardMaterial({ color: this.theme.apronColor, roughness: 0.85, metalness: 0.15 });
    const apron = new THREE.Mesh(new THREE.BoxGeometry(COURT_L + 10, 0.36, COURT_W + 9), this.apronMat);
    apron.position.y = -0.24;
    apron.receiveShadow = true;
    this.courtGroup.add(apron);

    this.groundMat = new THREE.MeshStandardMaterial({ color: this.theme.bg, roughness: 0.95, metalness: 0.05 });
    const farGround = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), this.groundMat);
    farGround.rotation.x = -Math.PI / 2;
    farGround.position.y = -0.43;
    farGround.receiveShadow = true;
    this.courtGroup.add(farGround);

    const courtTex = createCourtTextures(this.theme);
    this.courtTopMat = new THREE.MeshStandardMaterial({ map: courtTex.map, roughnessMap: courtTex.roughnessMap, roughness: 0.38, metalness: 0.08 });
    this.courtEdgeMat = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.6, metalness: 0.4 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(COURT_L, 0.24, COURT_W), [this.courtEdgeMat, this.courtEdgeMat, this.courtTopMat, this.courtEdgeMat, this.courtEdgeMat, this.courtEdgeMat]);
    floor.position.y = -0.12;
    floor.receiveShadow = true;
    this.courtGroup.add(floor);

    this.ledTrimMat = new THREE.MeshBasicMaterial({ color: this.theme.accent, transparent: true, opacity: 0.72 });
    const trimPts = [
      new THREE.Vector3(-COURT_L / 2 - 0.18, 0.015, -COURT_W / 2 - 0.18),
      new THREE.Vector3(COURT_L / 2 + 0.18, 0.015, -COURT_W / 2 - 0.18),
      new THREE.Vector3(COURT_L / 2 + 0.18, 0.015, COURT_W / 2 + 0.18),
      new THREE.Vector3(-COURT_L / 2 - 0.18, 0.015, COURT_W / 2 + 0.18),
      new THREE.Vector3(-COURT_L / 2 - 0.18, 0.015, -COURT_W / 2 - 0.18),
    ];
    this.courtGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trimPts, false, 'catmullrom', 0.02), 80, 0.035, 6, false), this.ledTrimMat));

    this.backboardMat = new THREE.MeshPhysicalMaterial({ map: createBackboardTexture(this.theme.accentHex), transparent: true, opacity: 0.92, roughness: 0.08, metalness: 0.1 });
    this.rimMat = new THREE.MeshStandardMaterial({ color: this.theme.accent, emissive: this.theme.accent, emissiveIntensity: 0.42, roughness: 0.25, metalness: 0.75 });
    this.hoops = { left: this._createHoop(-1), right: this._createHoop(1) };
    this.courtGroup.add(this.hoops.left.group, this.hoops.right.group);
    this.scene.add(this.courtGroup);
  }

  _createHoop(side) {
    const group = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x222630, roughness: 0.35, metalness: 0.85 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85, metalness: 0.1 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.9), padMat);
    base.position.set(side * (COURT_L / 2 + 1.55), 0.675, 0);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), metal);
    post.position.set(side * (COURT_L / 2 + 1.15), 2.1, 0);
    post.rotation.z = side * 0.18;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.18), metal);
    arm.position.set(side * (COURT_L / 2 - 0.1), 3.45, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.08, 1.84), this.backboardMat);
    board.position.set(side * (COURT_L / 2 - 1.2), 3.45, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 12, 36), this.rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(side * RIM_X, RIM_Y, 0);

    const netGroup = new THREE.Group();
    netGroup.position.set(side * RIM_X, RIM_Y, 0);
    const netMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f6, roughness: 0.7, transparent: true, opacity: 0.82 });
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2;
      const a1 = ((i + 0.5) / 12) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a0) * 0.23, 0, Math.sin(a0) * 0.23),
        new THREE.Vector3(Math.cos(a1) * 0.18, -0.22, Math.sin(a1) * 0.18),
        new THREE.Vector3(Math.cos(a0) * 0.145, -0.44, Math.sin(a0) * 0.145),
      ]);
      netGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.009, 4, false), netMat));
    }
    group.add(base, post, arm, board, rim, netGroup);
    return { group, netGroup };
  }

  _buildHeroShowcase() {
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.set(0.35, 4.25, 0);
    this.heroBallMat = new THREE.MeshStandardMaterial({ map: this.ballTextures.map, bumpMap: this.ballTextures.bumpMap, bumpScale: 0.035, roughness: 0.56, metalness: 0.06 });
    this.heroBall = new THREE.Mesh(new THREE.SphereGeometry(1.48, 64, 48), this.heroBallMat);
    this.heroBall.castShadow = true;
    this.heroGroup.add(this.heroBall);

    this.arcDotsGroup = new THREE.Group();
    this.arcDotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.2 });
    this.arcTipMat = new THREE.MeshStandardMaterial({ color: this.theme.accent, emissive: this.theme.accent, emissiveIntensity: 1.4, roughness: 0.15 });
    this.arcDots = [];
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const ang = Math.PI * 0.96 - t * Math.PI * 0.78;
      const isTip = i === 8;
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(isTip ? 0.17 : 0.078, 20, 16), isTip ? this.arcTipMat : this.arcDotMat);
      sphere.position.set(Math.cos(ang) * 2.28, Math.sin(ang) * 2.28 * 0.88 + 0.18, Math.sin(t * Math.PI) * 0.25);
      sphere.userData = { baseY: sphere.position.y, phase: i * 0.45 };
      this.arcDotsGroup.add(sphere);
      this.arcDots.push(sphere);
    }
    this.heroGroup.add(this.arcDotsGroup);

    this.heroGyroMat = new THREE.MeshStandardMaterial({ color: this.theme.accent, emissive: this.theme.accent, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.85, transparent: true, opacity: 0.65 });
    this.heroGyro = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.016, 10, 96), this.heroGyroMat);
    this.heroGyro.rotation.set(Math.PI * 0.38, -0.25, 0);
    this.heroGroup.add(this.heroGyro);
    this.scene.add(this.heroGroup);
  }

  _buildAtmosphereParticles() {
    const count = 260;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = Math.random() * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28;
      speeds[i] = 0.15 + Math.random() * 0.35;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.dustMat = new THREE.PointsMaterial({ color: this.theme.particleColor, map: this.glowTex, size: 0.24, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false });
    this.dustPoints = new THREE.Points(geo, this.dustMat);
    this.dustSpeeds = speeds;
    this.scene.add(this.dustPoints);
  }

  _buildSparkSystem() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(72 * 3), 3));
    this.sparkMat = new THREE.PointsMaterial({ color: 0xffb766, map: this.glowTex, size: 0.38, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sparkPoints = new THREE.Points(geo, this.sparkMat);
    this.scene.add(this.sparkPoints);

    this.courtBall = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 20), this.heroBallMat);
    this.courtBall.castShadow = true;
    this.scene.add(this.courtBall);

    this.trailMeshes = [];
    for (let i = 0; i < 20; i++) {
      const frac = 1 - i / 20;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.16 * frac + 0.03, 10, 8), new THREE.MeshBasicMaterial({ color: this.theme.accent, transparent: true, opacity: frac * 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false;
      this.scene.add(m);
      this.trailMeshes.push(m);
    }
    this.shotArcLine = null;
  }

  _buildDynamicStages() {
    this.playersGroup = new THREE.Group();
    this.scene.add(this.playersGroup);
    this.mvpGroup = new THREE.Group();
    this.mvpGroup.position.set(-5.2, 0, 0);
    this.mvpGroup.visible = false;
    this.scene.add(this.mvpGroup);
    this.podiumGroup = new THREE.Group();
    this.podiumGroup.visible = false;
    this.scene.add(this.podiumGroup);
    this.waveGroup = new THREE.Group();
    this.waveGroup.position.set(0, 0.25, 0);
    this.waveGroup.visible = false;
    this.scene.add(this.waveGroup);

    this.nextRingGroup = new THREE.Group();
    this.nextRingGroup.position.set(0, 0.08, 0);
    this.nextRingOuter = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.52, 64), new THREE.MeshBasicMaterial({ color: this.theme.accent, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.nextRingOuter.rotation.x = -Math.PI / 2;
    this.nextRingInner = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.18, 64, 1, 0, Math.PI * 1.45), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.nextRingInner.rotation.x = -Math.PI / 2;
    this.nextRingGroup.add(this.nextRingOuter, this.nextRingInner);
    this.nextRingGroup.visible = false;
    this.scene.add(this.nextRingGroup);
  }

  _createSculptedPlayer(player, accentHex) {
    const group = new THREE.Group();
    const isTeamA = player.team === 'A';
    const bodyMat = new THREE.MeshStandardMaterial({ color: isTeamA ? 0x121419 : 0xf4f5f7, roughness: isTeamA ? 0.28 : 0.35, metalness: isTeamA ? 0.55 : 0.15 });
    const trimMat = new THREE.MeshStandardMaterial({ color: isTeamA ? 0xffffff : 0x16181e, emissive: isTeamA ? this.theme.accent : 0x000000, emissiveIntensity: isTeamA ? 0.25 : 0, roughness: 0.3, metalness: 0.7 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.14, 24), trimMat);
    base.position.y = 0.07;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.92, 10, 20), bodyMat);
    torso.position.y = 0.88;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.045, 10, 28), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.38;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), bodyMat);
    head.position.y = 1.92;
    const haloMat = new THREE.MeshBasicMaterial({ color: isTeamA ? 0xffffff : this.theme.accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.74, 32), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.03;
    const tag = createPlayerTagSprite(player.name, player.team, accentHex, player.stats ? `${player.stats.pts} SAYI · ${player.stats.eff} EFF` : '');
    tag.position.y = 2.7;
    const hitMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.5, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hitMesh.position.y = 1.25;
    hitMesh.userData = { player, figure: group };
    group.add(base, torso, collar, head, halo, tag, hitMesh);
    group.userData = { player, halo, haloMat, hitMesh };
    return group;
  }

  setGame(game) {
    this.activeGame = game;
    disposeGroup(this.playersGroup);
    this.playerFigures = [];
    this.clickableMeshes = [];
    const onCourt = [...game.players.filter((p) => p.team === 'A').slice(0, 5), ...game.players.filter((p) => p.team === 'B').slice(0, 5)];
    const counts = { A: 0, B: 0 };
    for (const p of onCourt) {
      const fig = this._createSculptedPlayer(p, this.theme.accentHex);
      const [sx, sz] = PLAY_SPOTS[counts[p.team]++ % PLAY_SPOTS.length];
      fig.userData.home = p.team === 'A' ? [sx, sz] : [-sx, -sz];
      fig.position.set(fig.userData.home[0], 0, fig.userData.home[1]);
      this.playersGroup.add(fig);
      this.playerFigures.push(fig);
      this.clickableMeshes.push(fig.userData.hitMesh);
    }
    this._rebuildMvpStage(game.mvp);
    this._rebuildMomentumWave(game);
  }

  _rebuildMvpStage(mvp) {
    disposeGroup(this.mvpGroup);
    if (!mvp) return;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.15, 0.72, 36), new THREE.MeshStandardMaterial({ color: this.theme.podiumBody, roughness: 0.25, metalness: 0.7 }));
    ped.position.y = 0.36;
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.045, 12, 64), new THREE.MeshBasicMaterial({ color: this.theme.accent }));
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.72;
    const halo1 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.025, 10, 72), new THREE.MeshBasicMaterial({ color: this.theme.accent, transparent: true, opacity: 0.8 }));
    halo1.position.y = 2.25; halo1.rotation.x = 1.15;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.018, 10, 72), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
    halo2.position.y = 2.25; halo2.rotation.x = -0.85;
    const fig = this._createSculptedPlayer(mvp, this.theme.accentHex);
    fig.scale.setScalar(1.38);
    fig.position.y = 0.72;
    this.mvpGroup.add(ped, pedRing, halo1, halo2, fig);
    this.mvpHalos = [halo1, halo2];
    this.mvpFigure = fig;
  }

  setPodium(entries) {
    disposeGroup(this.podiumGroup);
    this.podiumPillars = [];
    if (!entries?.length) return;
    const ordered = [entries[1], entries[0], entries[2]].filter(Boolean);
    const xPos = [-3.35, 0, 3.35];
    ordered.forEach((entry, i) => {
      const isFirst = entry.rank === 1;
      const targetH = 0.95 + entry.ratio * (isFirst ? 1.55 : 1.15);
      const colGroup = new THREE.Group();
      colGroup.position.set(xPos[i], 0, 0);
      const boxGeo = new THREE.BoxGeometry(2.45, 1, 2.45);
      const sideMat = new THREE.MeshStandardMaterial({ color: this.theme.podiumBody, roughness: 0.28, metalness: 0.72 });
      const topMat = new THREE.MeshStandardMaterial({ color: isFirst ? this.theme.accent : 0x1c202a, emissive: isFirst ? this.theme.accent : 0x000000, emissiveIntensity: isFirst ? 0.45 : 0, roughness: 0.25, metalness: 0.5 });
      const frontMat = new THREE.MeshStandardMaterial({ map: createPodiumFaceTexture(entry.rank, entry.valueText, this.theme.accentHex, isFirst), roughness: 0.3, metalness: 0.45 });
      const pillar = new THREE.Mesh(boxGeo, [sideMat, sideMat, topMat, sideMat, frontMat, sideMat]);
      pillar.add(new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), new THREE.LineBasicMaterial({ color: isFirst ? this.theme.accent : 0xffffff, transparent: true, opacity: isFirst ? 0.85 : 0.28 })));
      pillar.position.y = 0.5;
      const scaleHolder = new THREE.Group();
      scaleHolder.add(pillar);
      scaleHolder.scale.y = 0.05;
      colGroup.add(scaleHolder);

      const topGroup = new THREE.Group();
      const fig = this._createSculptedPlayer({ name: entry.name, team: entry.team, stats: null }, this.theme.accentHex);
      const valTag = createPlayerTagSprite(entry.name, entry.team, this.theme.accentHex, `#${entry.rank} · ${entry.valueText}`);
      valTag.position.y = 2.65;
      const oldSprite = fig.children.find((c) => c.isSprite);
      if (oldSprite) fig.remove(oldSprite);
      fig.add(valTag);
      fig.scale.setScalar(isFirst ? 1.02 : 0.9);
      topGroup.add(fig);
      colGroup.add(topGroup);
      this.podiumGroup.add(colGroup);
      this.podiumPillars.push({ scaleHolder, topGroup, currentH: 0.05, targetH, phase: i * 1.4 });
    });
  }

  _rebuildMomentumWave(game) {
    disposeGroup(this.waveGroup);
    if (!game?.flow?.length) return;
    const pts = game.flow;
    const maxAbs = Math.max(8, ...pts.map((p) => Math.abs(p.diff)));
    const spanX = 22;
    const curvePts = [];
    const barMatA = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x8aa8ff, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.6 });
    const barMatB = new THREE.MeshStandardMaterial({ color: this.theme.accent, emissive: this.theme.accent, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.4 });
    const zeroLine = new THREE.Mesh(new THREE.BoxGeometry(spanX + 1, 0.05, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    zeroLine.position.y = 2.2;
    this.waveGroup.add(zeroLine);
    const step = Math.max(1, Math.floor(pts.length / 42));
    const sampled = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    sampled.forEach((p, idx) => {
      const u = sampled.length > 1 ? idx / (sampled.length - 1) : 0.5;
      const x = (u - 0.5) * spanX;
      const norm = p.diff / maxAbs;
      curvePts.push(new THREE.Vector3(x, 2.2 + norm * 2.1, 0));
      const barH = Math.max(0.12, Math.abs(norm) * 2.05);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, barH, 0.24), p.diff >= 0 ? barMatA : barMatB);
      bar.position.set(x, 2.2 + (p.diff >= 0 ? barH / 2 : -barH / 2), 0);
      this.waveGroup.add(bar);
    });
    if (curvePts.length >= 2) {
      this.waveGroup.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvePts), 120, 0.075, 8, false), new THREE.MeshBasicMaterial({ color: this.theme.accent, transparent: true, opacity: 0.92 })));
    }
  }

  triggerSwishShot() {
    if (this.shotState) return;
    const shooter = this.playerFigures[Math.floor(Math.random() * Math.max(1, this.playerFigures.length))];
    const start = shooter ? new THREE.Vector3(shooter.position.x, 2.25, shooter.position.z) : new THREE.Vector3(4.2, 2.25, 3.8);
    const toRight = start.x < 7.5;
    const end = new THREE.Vector3((toRight ? 1 : -1) * RIM_X, RIM_Y + 0.05, 0);
    const mid = start.clone().lerp(end, 0.52);
    mid.y = Math.max(start.y, end.y) + 4.2;
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    if (this.shotArcLine) { this.scene.remove(this.shotArcLine); this.shotArcLine.geometry.dispose(); this.shotArcLine.material.dispose(); }
    this.shotArcLine = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.045, 6, false), new THREE.MeshBasicMaterial({ color: this.theme.accent, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
    this.scene.add(this.shotArcLine);
    this.shotState = { curve, end, side: toRight ? 'right' : 'left', elapsed: 0, duration: 1.35, scored: false, shooterName: shooter?.userData?.player?.name ?? 'CAL' };
  }

  _burstSparks(origin) {
    this.sparks = Array.from({ length: 72 }, () => {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 5.2;
      return { x: origin.x, y: origin.y, z: origin.z, vx: Math.cos(a) * spd, vy: 1.8 + Math.random() * 4.5, vz: Math.sin(a) * spd, life: 1 };
    });
    this.sparkMat.opacity = 1;
  }

  setTheme(themeId) {
    const theme = THEMES[themeId] ?? THEMES.arena;
    this.theme = theme;
    this.scene.background.setHex(theme.bg);
    this.scene.fog.color.setHex(theme.fog);
    this.scene.fog.density = theme.fogDensity;
    this.hemiLight.color.setHex(theme.ambientSky);
    this.hemiLight.groundColor.setHex(theme.ambientGround);
    this.hemiLight.intensity = theme.ambientIntensity;
    this.keyLight.color.setHex(theme.keyLight);
    this.keyLight.intensity = theme.keyIntensity;
    this.rimLight.color.setHex(theme.rimLight);
    this.rimLight.intensity = theme.rimIntensity * 22;
    this.fillLight.color.setHex(theme.fillLight);
    this.fillLight.intensity = theme.fillIntensity * 18;
    this.heroSpot.color.setHex(theme.accent);
    this.swishFlash.color.setHex(theme.accent);
    this.beamMat.uniforms.uColor.value.setHex(theme.beamColor);
    this.beamMat.uniforms.uOpacity.value = theme.beamOpacity;
    this.dustMat.color.setHex(theme.particleColor);
    this.apronMat.color.setHex(theme.apronColor);
    this.groundMat.color.setHex(theme.bg);
    this.ledTrimMat.color.setHex(theme.accent);
    this.rimMat.color.setHex(theme.accent);
    this.rimMat.emissive.setHex(theme.accent);
    this.arcTipMat.color.setHex(theme.accent);
    this.arcTipMat.emissive.setHex(theme.accent);
    this.heroGyroMat.color.setHex(theme.accent);
    this.heroGyroMat.emissive.setHex(theme.accent);
    this.nextRingOuter.material.color.setHex(theme.accent);
    for (const tm of this.trailMeshes) tm.material.color.setHex(theme.accent);

    const newCourt = createCourtTextures(theme);
    this.courtTopMat.map?.dispose();
    this.courtTopMat.roughnessMap?.dispose();
    this.courtTopMat.map = newCourt.map;
    this.courtTopMat.roughnessMap = newCourt.roughnessMap;
    this.courtTopMat.needsUpdate = true;
    this.backboardMat.map?.dispose();
    this.backboardMat.map = createBackboardTexture(theme.accentHex);
    this.backboardMat.needsUpdate = true;
    if (this.activeGame) this.setGame(this.activeGame);
  }

  setScrollProgress(p) { this.scrollTarget = Math.max(0, Math.min(CHAPTER_CAMERAS.length - 1, p)); }
  setCameraPreset(name) { if (COURT_PRESETS[name]) { this.activePreset = name; this.orbitYaw = 0; this.orbitPitch = 0; } }
  focusPlayer(id) { this.selectedPlayerId = id; }
  boostHeroBall() { this.heroSpinBoost = 11; }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    window.addEventListener('pointermove', (e) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      this.pointer.x = nx; this.pointer.y = ny;
      if (this.isDragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) this.dragMoved = true;
        this.orbitYaw -= dx * 0.0065;
        this.orbitPitch = Math.max(-0.32, Math.min(0.45, this.orbitPitch + dy * 0.004));
        this.orbitVelYaw = -dx * 0.003;
        this.lastPointer.x = e.clientX; this.lastPointer.y = e.clientY;
        return;
      }
      if (this.scrollCurrent > 0.45 && this.scrollCurrent < 1.65 && this.clickableMeshes.length) {
        this.rayNdc.set(nx, ny);
        this.raycaster.setFromCamera(this.rayNdc, this.camera);
        const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
        this.hoveredPlayer = hits[0]?.object?.userData?.figure ?? null;
        document.body.classList.toggle('cursor-player', Boolean(this.hoveredPlayer));
      } else if (this.hoveredPlayer) {
        this.hoveredPlayer = null;
        document.body.classList.remove('cursor-player');
      }
    });

    window.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a, select, input, .glass-card, .hud-panel, .top-nav, .player-drawer')) return;
      this.isDragging = true; this.dragMoved = false;
      this.lastPointer.x = e.clientX; this.lastPointer.y = e.clientY;
    });
    window.addEventListener('pointerup', (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (!this.dragMoved) {
        if (this.scrollCurrent < 0.45) this.boostHeroBall();
        else if (this.scrollCurrent < 1.65) {
          this.rayNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
          this.raycaster.setFromCamera(this.rayNdc, this.camera);
          const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
          if (hits[0]?.object?.userData?.player) {
            const pl = hits[0].object.userData.player;
            this.selectedPlayerId = pl.playerId;
            this.onSelectPlayer(pl);
          }
        }
      }
    });
  }

  _resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.fov = window.innerWidth < 720 ? 54 : 40;
    this.camera.updateProjectionMatrix();
  }

  _computeCameraTarget() {
    const p = this.scrollCurrent;
    const idx = Math.min(CHAPTER_CAMERAS.length - 2, Math.floor(p));
    const frac = smoothstep(0, 1, p - idx);
    const a = idx === 1 ? COURT_PRESETS[this.activePreset] : CHAPTER_CAMERAS[idx];
    const b = idx + 1 === 1 ? COURT_PRESETS[this.activePreset] : CHAPTER_CAMERAS[idx + 1];
    const pos = a.pos.clone().lerp(b.pos, frac);
    const look = a.look.clone().lerp(b.look, frac);
    if (Math.abs(this.orbitYaw) > 0.0005 || Math.abs(this.orbitPitch) > 0.0005) {
      const offset = pos.clone().sub(look);
      const cY = Math.cos(this.orbitYaw), sY = Math.sin(this.orbitYaw);
      offset.set(offset.x * cY - offset.z * sY, Math.max(1.5, offset.y + this.orbitPitch * 8), offset.x * sY + offset.z * cY);
      pos.copy(look).add(offset);
    }
    pos.x += this.pointer.smoothX * 0.85;
    pos.y += this.pointer.smoothY * 0.45;
    return { pos, look };
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    this.scrollCurrent += (this.scrollTarget - this.scrollCurrent) * Math.min(1, dt * 5.2);
    this.pointer.smoothX += (this.pointer.x - this.pointer.smoothX) * Math.min(1, dt * 4.5);
    this.pointer.smoothY += (this.pointer.y - this.pointer.smoothY) * Math.min(1, dt * 4.5);
    if (!this.isDragging) {
      this.orbitYaw += this.orbitVelYaw;
      this.orbitVelYaw *= 0.92;
      if (Math.abs(this.scrollTarget - 1) > 0.35) { this.orbitYaw *= 0.93; this.orbitPitch *= 0.93; }
    }
    this.beamMat.uniforms.uTime.value = t;

    const heroFade = 1 - smoothstep(0.12, 0.82, this.scrollCurrent);
    this.heroGroup.visible = heroFade > 0.01;
    if (this.heroGroup.visible) {
      this.heroGroup.scale.setScalar(0.25 + heroFade * 0.75);
      this.heroGroup.position.y = 4.25 + Math.sin(t * 1.4) * 0.14 + (1 - heroFade) * 1.6;
      this.heroSpinBoost *= 0.95;
      this.heroBall.rotation.y += dt * (0.42 + this.heroSpinBoost);
      this.heroBall.rotation.x = Math.sin(t * 0.6) * 0.16 + this.pointer.smoothY * 0.22;
      this.heroGyro.rotation.z = t * 0.28;
      this.arcDotsGroup.rotation.y = Math.sin(t * 0.5) * 0.18 + this.pointer.smoothX * 0.24;
      for (const dot of this.arcDots) dot.position.y = dot.userData.baseY + Math.sin(t * 2.4 + dot.userData.phase) * 0.06;
    }

    const courtStageVis = smoothstep(0.32, 0.68, this.scrollCurrent) * (1 - smoothstep(1.38, 1.68, this.scrollCurrent));
    this.playersGroup.visible = courtStageVis > 0.02;
    this.playersGroup.position.y = (1 - courtStageVis) * -2.6;
    const figs = this.playerFigures;
    figs.forEach((fig, i) => {
      const [hx, hz] = fig.userData.home;
      fig.position.set(hx + Math.sin(t * 0.65 + i * 1.7) * 1.35, Math.abs(Math.sin(t * 3.8 + i)) * 0.06, hz + Math.cos(t * 0.52 + i * 2.1) * 1.05);
      const isHot = fig === this.hoveredPlayer || fig.userData.player.playerId === this.selectedPlayerId;
      const sc = isHot ? 1.38 + Math.sin(t * 6) * 0.08 : 1;
      fig.userData.halo.scale.lerp(new THREE.Vector3(sc, sc, 1), 0.14);
      fig.userData.haloMat.opacity = isHot ? 0.95 : 0.42;
    });

    const courtVisible = courtStageVis > 0.08;
    this.courtBall.visible = courtVisible;
    if (courtVisible && figs.length) {
      if (!this.shotState && !this.reducedMotion) {
        this.autoShotTimer -= dt;
        if (this.autoShotTimer <= 0) { this.autoShotTimer = 9.5; this.triggerSwishShot(); }
      }
      if (this.shotState) {
        this.shotState.elapsed += dt;
        const u = Math.min(1, this.shotState.elapsed / this.shotState.duration);
        if (u < 0.86) { this.courtBall.position.copy(this.shotState.curve.getPoint(u / 0.86)); this.courtBall.rotation.x -= dt * 11; }
        else {
          if (!this.shotState.scored) {
            this.shotState.scored = true;
            this.netRipples[this.shotState.side] = 1;
            this._burstSparks(this.shotState.end);
            this.swishFlash.position.copy(this.shotState.end);
            this.swishFlash.intensity = 38;
            this.cameraShake = 0.18;
            this.onShotScored(this.shotState.shooterName);
          }
          this.courtBall.position.set(this.shotState.end.x, RIM_Y - ((u - 0.86) / 0.14) * 2.75, this.shotState.end.z);
        }
        if (this.shotArcLine) this.shotArcLine.material.opacity = Math.max(0, (1 - u) * 0.85);
        if (u >= 1) {
          this.shotState = null;
          if (this.shotArcLine) { this.scene.remove(this.shotArcLine); this.shotArcLine.geometry.dispose(); this.shotArcLine.material.dispose(); this.shotArcLine = null; }
        }
      } else {
        const turn = Math.floor(t / 2.4);
        const from = figs[(turn * 3) % figs.length].position;
        const to = figs[((turn + 1) * 3) % figs.length].position;
        const u = (t % 2.4) / 2.4;
        if (u < 0.56) this.courtBall.position.set(from.x + 0.52, 0.32 + Math.abs(Math.sin(t * 9.5)) * 0.92, from.z + 0.35);
        else {
          const v = (u - 0.56) / 0.44;
          this.courtBall.position.set(from.x + 0.52 + (to.x - from.x) * v, 1.25 + Math.sin(Math.PI * v) * 2.0, from.z + 0.35 + (to.z - from.z) * v);
        }
      }
      this.trailPositions.unshift(this.courtBall.position.clone());
      if (this.trailPositions.length > this.trailMeshes.length) this.trailPositions.pop();
      this.trailMeshes.forEach((m, i) => { if (this.trailPositions[i]) { m.visible = true; m.position.copy(this.trailPositions[i]); } });
    } else {
      for (const m of this.trailMeshes) m.visible = false;
    }

    for (const side of ['left', 'right']) {
      if (this.netRipples[side] > 0.005) {
        this.netRipples[side] *= 0.92;
        const f = 1 + Math.sin(t * 28) * this.netRipples[side] * 0.34;
        this.hoops[side].netGroup.scale.set(f, 1 - this.netRipples[side] * 0.14, f);
      } else this.hoops[side].netGroup.scale.set(1, 1, 1);
    }
    this.swishFlash.intensity *= 0.88;
    if (this.sparks.length) {
      const posAttr = this.sparkPoints.geometry.attributes.position;
      let alive = 0;
      for (let i = 0; i < this.sparks.length; i++) {
        const sp = this.sparks[i];
        sp.life -= dt * 1.25;
        if (sp.life > 0) {
          alive++; sp.vy -= 9.8 * dt; sp.x += sp.vx * dt; sp.y = Math.max(0.05, sp.y + sp.vy * dt); sp.z += sp.vz * dt;
          posAttr.setXYZ(i, sp.x, sp.y, sp.z);
        } else posAttr.setXYZ(i, 0, -20, 0);
      }
      posAttr.needsUpdate = true;
      this.sparkMat.opacity = alive ? Math.min(1, alive / 28) : 0;
      if (!alive) this.sparks = [];
    }

    const mvpVis = smoothstep(1.52, 1.82, this.scrollCurrent) * (1 - smoothstep(2.22, 2.52, this.scrollCurrent));
    this.mvpGroup.visible = mvpVis > 0.01;
    if (this.mvpGroup.visible) {
      this.mvpGroup.position.y = (1 - mvpVis) * -3.6;
      if (this.mvpHalos) { this.mvpHalos[0].rotation.z = t * 0.8; this.mvpHalos[1].rotation.z = -t * 0.55; }
      if (this.mvpFigure) this.mvpFigure.rotation.y = Math.sin(t * 0.7) * 0.45;
    }

    const podVis = smoothstep(2.55, 2.88, this.scrollCurrent) * (1 - smoothstep(3.18, 3.48, this.scrollCurrent));
    this.podiumGroup.visible = podVis > 0.01;
    if (this.podiumGroup.visible) {
      this.podiumGroup.position.y = (1 - podVis) * -4.6;
      for (const p of this.podiumPillars) {
        p.currentH += (p.targetH - p.currentH) * Math.min(1, dt * 7.5);
        p.scaleHolder.scale.y = Math.max(0.05, p.currentH);
        p.topGroup.position.y = p.currentH + Math.abs(Math.sin(t * 2.4 + p.phase)) * 0.07;
      }
    }

    const waveVis = smoothstep(3.55, 3.88, this.scrollCurrent) * (1 - smoothstep(4.2, 4.48, this.scrollCurrent));
    this.waveGroup.visible = waveVis > 0.01;
    if (this.waveGroup.visible) { this.waveGroup.scale.y = Math.max(0.01, waveVis); this.waveGroup.position.y = 0.2 + Math.sin(t * 1.2) * 0.08; }

    const nextVis = smoothstep(4.52, 4.88, this.scrollCurrent);
    this.nextRingGroup.visible = nextVis > 0.01;
    if (this.nextRingGroup.visible) {
      this.nextRingGroup.scale.setScalar(nextVis * (1 + Math.sin(t * 2.6) * 0.04));
      this.nextRingOuter.rotation.z = t * 0.35;
      this.nextRingInner.rotation.z = -t * 0.6;
    }

    if (!this.reducedMotion) {
      const dPos = this.dustPoints.geometry.attributes.position;
      for (let i = 0; i < this.dustSpeeds.length; i++) {
        let y = dPos.getY(i) + this.dustSpeeds[i] * dt;
        if (y > 16) y = 0.2;
        dPos.setY(i, y);
      }
      dPos.needsUpdate = true;
    }

    const { pos, look } = this._computeCameraTarget();
    this.camPos.lerp(pos, Math.min(1, dt * 6.5));
    this.camLook.lerp(look, Math.min(1, dt * 6.5));
    this.camera.position.copy(this.camPos);
    if (this.cameraShake > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake *= 0.86;
    }
    this.camera.lookAt(this.camLook);
    this.renderer.render(this.scene, this.camera);
  }
}
