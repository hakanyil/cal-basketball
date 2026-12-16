// Giriş sayfasındaki 3B saha (three.js). Renkler temanın CSS değişkenlerinden okunur.
// WebGL açılamazsa startCourt3d hata fırlatır; çağıran SVG çizimini göstermeye devam eder.

import * as THREE from '../../vendor/three.module.min.js';

const LENGTH = 28; // metre
const WIDTH = 15;
const PX = 40; // zemin dokusunda metre başına piksel
const PASS_SEC = 2.2;

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Parke çizgileri ve saha çizgileri tek dokuya çizilir. */
function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = LENGTH * PX;
  canvas.height = WIDTH * PX;
  const g = canvas.getContext('2d');
  g.fillStyle = css('--court');
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = css('--court-2');
  for (let y = 0, row = 0; y < canvas.height; y += 24, row += 1) {
    g.fillRect(0, y, canvas.width, 2);
    for (let x = (row * 137) % 320; x < canvas.width; x += 320) g.fillRect(x, y, 2, 24);
  }

  const middle = canvas.height / 2;
  g.strokeStyle = css('--court-line');
  g.lineWidth = 4;
  g.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
  g.beginPath();
  g.moveTo(canvas.width / 2, 0);
  g.lineTo(canvas.width / 2, canvas.height);
  g.moveTo(canvas.width / 2 + 1.8 * PX, middle);
  g.arc(canvas.width / 2, middle, 1.8 * PX, 0, Math.PI * 2);
  g.stroke();

  // Bir yarı saha çizilir, diğeri aynalanır: boyalı alan, serbest atış yayı, üçlük çizgisi.
  const basket = 1.575 * PX;
  const corner = 0.9 * PX;
  const arc = 6.75 * PX;
  const angle = Math.asin((middle - corner) / arc);
  for (const mirror of [false, true]) {
    g.save();
    if (mirror) {
      g.translate(canvas.width, 0);
      g.scale(-1, 1);
    }
    g.strokeRect(2, middle - 2.45 * PX, 5.8 * PX, 4.9 * PX);
    g.beginPath();
    g.arc(5.8 * PX, middle, 1.8 * PX, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.moveTo(0, corner);
    g.lineTo(basket + arc * Math.cos(angle), corner);
    g.arc(basket, middle, arc, -angle, angle);
    g.lineTo(0, canvas.height - corner);
    g.stroke();
    g.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function nameSprite(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const g = canvas.getContext('2d');
  g.fillStyle = css('--card');
  g.strokeStyle = css('--ring');
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(4, 4, 248, 72, 18);
  g.fill();
  g.stroke();
  g.fillStyle = css('--text');
  g.font = "700 46px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name.toLocaleUpperCase('tr'), 128, 43, 232);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(2.6, 0.81, 1);
  sprite.position.y = 3.2;
  return sprite;
}

function hoop(side) {
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: css('--text-2') });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.5), dark);
  pole.position.set(side * (LENGTH / 2 + 0.3), 1.75, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), dark);
  arm.position.set(side * (LENGTH / 2 - 0.45), 3.4, 0);
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.05, 1.8),
    new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }),
  );
  board.position.set(side * (LENGTH / 2 - 1.2), 3.45, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 8, 32), new THREE.MeshStandardMaterial({ color: css('--accent') }));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(side * (LENGTH / 2 - 1.5), 3.05, 0);
  group.add(pole, arm, board, rim);
  for (const mesh of group.children) mesh.castShadow = true;
  return group;
}

/** Takım başına beş başlangıç noktası (metre); B takımı aynalanır. */
const SPOTS = [[-11, 0], [-7, -4.5], [-7, 4.5], [-3.5, -2], [-3.5, 2.5]];

function playerFigure(row, index) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: css(row.team === 'A' ? '--team-a' : '--team-b'), roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 6, 16), material);
  body.position.y = 0.97;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), material);
  head.position.y = 2.2;
  body.castShadow = true;
  head.castShadow = true;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.72, 32), new THREE.MeshBasicMaterial({ color: css('--ring') }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  group.add(body, head, ring);
  const [x, z] = SPOTS[index % SPOTS.length];
  group.userData.home = row.team === 'A' ? [x, z] : [-x, -z];
  return group;
}

/**
 * container içine saha tuvalini ekler ve canlandırmayı başlatır.
 * players: kadro satırları ({ team: 'A' | 'B', name }), takım başına en çok beş.
 */
export function startCourt3d(container, players, label) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'court3d';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  container.prepend(canvas);

  // Tarayıcı aynı anda sınırlı sayıda WebGL bağlamı tutar; fazlası açılınca en eskisi düşer ve tuval boş kalır.
  // Sayfadan çıkarken bağlam bırakılır, geri gelindiğinde sayfa yenilenir, düşen tuval kaldırılır (SVG çizimi geri gelir).
  addEventListener('pagehide', () => renderer.forceContextLoss());
  addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
  canvas.addEventListener('webglcontextlost', () => {
    canvas.remove();
    container.classList.remove('has-3d');
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 2, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffffff', '#555555', 1.7));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(-10, 22, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 12, bottom: -12, near: 1, far: 60 });
  scene.add(sun);

  const edge = new THREE.MeshStandardMaterial({ color: css('--court-2') });
  const top = new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.7 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(LENGTH, 0.4, WIDTH), [edge, edge, top, edge, edge, edge]);
  floor.position.y = -0.2;
  floor.receiveShadow = true;
  scene.add(floor, hoop(-1), hoop(1));

  const counts = { A: 0, B: 0 };
  const figures = players.map((row) => {
    const figure = playerFigure(row, counts[row.team]);
    counts[row.team] += 1;
    scene.add(figure);
    return figure;
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), new THREE.MeshStandardMaterial({ color: css('--accent'), roughness: 0.6 }));
  ball.castShadow = true;
  scene.add(ball);

  let dragYaw = 0;
  let portrait = false;

  function place(seconds) {
    figures.forEach((figure, i) => {
      const [x, z] = figure.userData.home;
      figure.position.set(x + Math.sin(seconds * 0.5 + i * 1.7) * 1.6, Math.abs(Math.sin(seconds * 3 + i)) * 0.06, z + Math.cos(seconds * 0.4 + i * 2.3) * 1.3);
    });
    if (figures.length) {
      // Top bir oyuncuda sektirilir, sonra sıradakine yay çizerek gider.
      const turn = Math.floor(seconds / PASS_SEC);
      const from = figures[(turn * 3) % figures.length].position;
      const to = figures[((turn + 1) * 3) % figures.length].position;
      const u = (seconds % PASS_SEC) / PASS_SEC;
      if (u < 0.55) {
        ball.position.set(from.x + 0.55, 0.3 + Math.abs(Math.sin(seconds * 9)) * 0.9, from.z + 0.3);
      } else {
        const v = (u - 0.55) / 0.45;
        ball.position.set(from.x + 0.55 + (to.x - from.x) * v, 1.3 + Math.sin(Math.PI * v) * 1.8, from.z + 0.3 + (to.z - from.z) * v);
      }
    }
    // Dar ekranda saha derinlemesine durur; kamera yavaşça sağa sola salınır.
    const yaw = (portrait ? Math.PI / 2 : 0) + Math.sin(seconds * 0.12) * 0.45 + dragYaw;
    const radius = portrait ? 38 : 27;
    camera.position.set(Math.sin(yaw) * radius, portrait ? 24 : 15, Math.cos(yaw) * radius);
    camera.lookAt(0, 0.5, 0);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const started = performance.now();
  let visible = true;
  let request = 0;
  function frame(now) {
    // İlk karenin zaman damgası started'dan önce olabilir; eksi süre top sırasını dizinin dışına taşır.
    place(still ? 0 : Math.max(0, now - started) / 1000);
    renderer.render(scene, camera);
    request = still || !visible ? 0 : requestAnimationFrame(frame);
  }
  const redraw = () => {
    if (!request) request = requestAnimationFrame(frame);
  };

  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    portrait = camera.aspect < 1.1;
    camera.updateProjectionMatrix();
    redraw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) redraw();
  }).observe(canvas);

  // Yatay sürükleme sahayı çevirir; dikey kaydırma sayfaya kalır (CSS: touch-action: pan-y).
  let lastX = null;
  canvas.addEventListener('pointerdown', (event) => {
    lastX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (lastX === null) return;
    dragYaw -= (event.clientX - lastX) * 0.006;
    lastX = event.clientX;
    redraw();
  });
  const release = () => {
    lastX = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // İsim etiketleri yazı tipi yüklenince eklenir; yüklenemezse yedek yazı tipiyle çizilir.
  document.fonts.load("700 46px 'Barlow Condensed'").catch(() => {}).then(() => {
    figures.forEach((figure, i) => figure.add(nameSprite(players[i].name)));
    redraw();
  });
}
