// Arena temasının 3B sahneleri (three.js): logolu arka plan topları, podyum, sütun grafiği.
// Yalnızca page.js'teki scene3d() / with3d() üzerinden, tema "arena" iken yüklenir.
// Renkler temanın CSS değişkenlerinden okunur. Giriş sayfasındaki saha ayrı dosyadadır (court3d.js).

import * as THREE from '../../vendor/three.module.min.js';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const RISE_SEC = 0.9;

/** Yazı etiketi: her zaman kameraya bakar. plate: arkasında kart zemini. */
function label(text, { plate = true, color = css('--text'), width = 2.6 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const g = canvas.getContext('2d');
  if (plate) {
    g.fillStyle = css('--card-2');
    g.strokeStyle = css('--border-2');
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(4, 4, 248, 72, 18);
    g.fill();
    g.stroke();
  }
  g.fillStyle = color;
  g.font = "700 46px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(text).toLocaleUpperCase('tr'), 128, 43, 232);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Sahne dönerken etiket kutuların arkasında kalmasın diye derinlik sınaması kapalıdır.
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.renderOrder = 1;
  sprite.scale.set(width, (width * 80) / 256, 1);
  return sprite;
}

function figure(team) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: css(team === 'A' ? '--team-a' : '--team-b'), roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 6, 16), material);
  body.position.y = 0.97;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), material);
  head.position.y = 2.2;
  // Siyah takım koyu zeminde kaybolmasın diye figürün çevresi çizilir.
  const outline = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: css('--ring') }));
  outline.rotation.x = Math.PI / 2;
  outline.position.y = 0.04;
  group.add(body, head, outline);
  body.castShadow = true;
  head.castShadow = true;
  return group;
}

/** Kenarları çizili kutu; taban y = 0'dadır. */
function block(width, height, depth, color) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: css('--ring'), transparent: true, opacity: 0.55 })));
  mesh.position.y = height / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Top dokusu: dikişler ve iki yüzde site logosu. Logo yüklenince onChange çağrılır. */
function basketballTexture(onChange) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = css('--accent');
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#1a1208';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(0, 128);
  g.lineTo(512, 128);
  for (const x of [128, 384]) {
    g.moveTo(x, 0);
    g.lineTo(x, 256);
  }
  for (const sign of [-1, 1]) {
    for (let x = 0; x <= 512; x += 8) {
      const y = 128 + sign * (72 + 28 * Math.cos((4 * Math.PI * x) / 512));
      if (x) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
  }
  g.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const logo = new Image();
  logo.onload = () => {
    // Dikişlerin arasındaki iki boş yüze basılır (doku yatayda 512 px = 360°).
    for (const x of [0, 256, 512]) g.drawImage(logo, x - 52, 76, 104, 104);
    texture.needsUpdate = true;
    onChange();
  };
  logo.src = 'img/logo-mark.png';
  return texture;
}

function dispose(group) {
  group.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) {
      material?.map?.dispose();
      material?.dispose();
    }
  });
  group.clear();
}

/**
 * Ortak sahne: tuval, ışık, boyutlandırma, görünürlük, sürükleyerek çevirme.
 * span: sahnenin genişliği (birim); kamera her en-boy oranında bunu sığdıracak kadar uzaklaşır.
 * onTick(seconds, since): since, son restart()'tan beri geçen süredir. "Hareketi azalt" ayarında tek kare çizilir.
 */
function stage(container, { aria, eye, target = [0, 1.2, 0], span = 8, className = 'scene3d', sway = true }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = className;
  if (aria) {
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', aria);
  } else {
    canvas.setAttribute('aria-hidden', 'true');
  }
  container.append(canvas);

  // Tarayıcı aynı anda sınırlı sayıda WebGL bağlamı tutar; fazlası açılınca en eskisi düşer ve tuval boş kalır.
  // Sayfadan çıkarken bağlam bırakılır, geri gelindiğinde sayfa yenilenir, düşen tuval kaldırılır.
  addEventListener('pagehide', () => renderer.forceContextLoss());
  addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
  canvas.addEventListener('webglcontextlost', () => {
    canvas.remove();
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 2, 0.1, 200);
  const root = new THREE.Group();
  scene.add(root, new THREE.HemisphereLight('#ffffff', '#554466', 1.6));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(-6, 14, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -6, near: 1, far: 40 });
  scene.add(sun);

  const look = new THREE.Vector3(...target);
  const direction = new THREE.Vector3(...eye).sub(look);
  const distance = direction.length();
  direction.normalize();

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const started = performance.now();
  let tick = () => {};
  let dragYaw = 0;
  let visible = true;
  let request = 0;
  let restartAt = started;

  function frame(now) {
    const seconds = still ? RISE_SEC : Math.max(0, now - started) / 1000;
    tick(seconds, still ? RISE_SEC * 3 : Math.max(0, now - restartAt) / 1000);
    root.rotation.y = (sway && !still ? Math.sin(seconds * 0.35) * 0.3 : 0) + dragYaw;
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
    const fit = (span / 2 / (Math.tan(THREE.MathUtils.degToRad(18)) * camera.aspect)) * 1.12;
    camera.position.copy(look).addScaledVector(direction, Math.max(distance, fit));
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    redraw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) redraw();
  }).observe(canvas);

  // Yatay sürükleme sahneyi çevirir; dikey kaydırma sayfaya kalır (CSS: touch-action: pan-y).
  let lastX = null;
  canvas.addEventListener('pointerdown', (event) => {
    lastX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (lastX === null) return;
    dragYaw -= (event.clientX - lastX) * 0.008;
    lastX = event.clientX;
    redraw();
  });
  const release = () => {
    lastX = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    root,
    redraw,
    onTick: (fn) => {
      tick = fn;
    },
    /** İçerik değişince yükselme canlandırması baştan oynar. */
    restart: () => {
      restartAt = performance.now();
      redraw();
    },
  };
}

/** 0 → 1, sonda yavaşlayan yükselme. */
const rise = (seconds, delay = 0) => 1 - (1 - Math.min(1, Math.max(0, (seconds - delay) / RISE_SEC))) ** 3;

/** Sayfanın arkasında sabit duran logolu toplar; kaydırdıkça döner. */
export function startBackdrop() {
  const view = stage(document.body, { eye: [0, 0, 16], target: [0, 0, 0], className: 'backdrop3d', sway: false });
  const material = new THREE.MeshStandardMaterial({ map: basketballTexture(() => view.redraw()), roughness: 0.75 });
  const balls = [[5.2, 1.4, 0, 2.6], [-6, -2.6, -4, 1.3], [-3.6, 3.6, -7, 0.9], [2, -4, -3, 0.7], [7.5, -3.2, -8, 1.1]].map(([x, y, z, radius], i) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 28), material);
    ball.position.set(x, y, z);
    ball.userData = { y, phase: i * 1.9 };
    view.root.add(ball);
    return ball;
  });
  view.onTick((seconds) => {
    const scroll = scrollY * 0.002;
    for (const ball of balls) {
      ball.position.y = ball.userData.y + Math.sin(seconds * 0.5 + ball.userData.phase) * 0.35 + scroll * 0.8;
      ball.rotation.set(seconds * 0.12 + scroll * 1.5, seconds * 0.2 + ball.userData.phase, 0);
    }
  });
  addEventListener('scroll', view.redraw, { passive: true });
}

/**
 * Podyum: yan yana basamaklar, üstlerinde takım renginde figürler.
 * Dönen fonksiyon girişleri alır: [{ name, value, height, team?, accent? }] (soldan sağa); boş liste sahneyi gizler.
 */
export function startPodium3d(container, aria) {
  const view = stage(container, { aria, eye: [0, 5.2, 14.5], target: [0, 3, 0], span: 9 });
  const steps = [];
  view.onTick((seconds, since) => {
    steps.forEach((step, i) => {
      const { height, top, player } = step.userData;
      step.scale.y = Math.max(0.001, rise(since, i * 0.12));
      top.position.y = height * step.scale.y;
      player?.position.setY(Math.abs(Math.sin(seconds * 2.4 + i)) * 0.08);
    });
  });

  return (entries) => {
    dispose(view.root);
    steps.length = 0;
    container.hidden = !entries.length;
    entries.forEach((entry, i) => {
      const x = (i - (entries.length - 1) / 2) * 2.5;
      // Kutu ölçeklenince tabanı yerde kalsın diye bir gruba alınır.
      const holder = new THREE.Group();
      holder.position.x = x;
      holder.add(block(2.2, entry.height, 2.2, css(entry.accent ? '--accent' : '--court')));
      const top = new THREE.Group();
      top.position.x = x;
      const player = entry.team ? figure(entry.team) : null;
      if (player) top.add(player);
      const name = label(entry.name);
      name.position.y = player ? 3.2 : 0.7;
      top.add(name);
      const value = label(entry.value, { plate: false, color: css(entry.accent ? '--on-accent' : '--text'), width: 2 });
      value.position.set(x, Math.max(0.5, entry.height / 2), 1.2);
      holder.userData = { height: entry.height, top, player };
      view.root.add(holder, top, value);
      steps.push(holder);
    });
    view.restart();
  };
}

/**
 * Sütun grafiği. Dönen fonksiyon grupları alır:
 * [{ label, bars: [{ value, text, team? ('A' | 'B'), accent? }] }]; boş liste sahneyi gizler.
 */
export function startBars3d(container, aria) {
  const BAR = 0.9;
  const GAP = 1;
  const HEIGHT = 3.2;
  const view = stage(container, { aria, eye: [0, 5, 12], target: [0, 1.5, 0], span: 10 });
  const bars = [];
  view.onTick((_, since) => {
    bars.forEach((bar, i) => {
      bar.scale.y = Math.max(0.001, rise(since, i * 0.05));
      bar.userData.value.position.y = bar.userData.height * bar.scale.y + 0.5;
    });
  });

  return (groups) => {
    dispose(view.root);
    bars.length = 0;
    container.hidden = !groups.length;
    if (!groups.length) return;
    const max = Math.max(1, ...groups.flatMap((group) => group.bars.map((bar) => bar.value)));
    const widths = groups.map((group) => group.bars.length * BAR);
    const total = widths.reduce((sum, width) => sum + width, 0) + GAP * (groups.length - 1);
    view.root.scale.setScalar(Math.min(1, 9 / total));
    const floor = block(total + 1.2, 0.2, 2.4, css('--court'));
    floor.position.y = -0.1;
    view.root.add(floor);

    let left = -total / 2;
    groups.forEach((group, g) => {
      group.bars.forEach((data, b) => {
        const height = Math.max(0.05, (data.value / max) * HEIGHT);
        const color = css(data.accent ? '--accent' : data.team === 'A' ? '--team-a' : data.team === 'B' ? '--team-b' : '--text');
        const holder = new THREE.Group();
        holder.position.x = left + b * BAR + BAR / 2;
        holder.add(block(BAR * 0.82, height, BAR * 0.82, color));
        const value = label(data.text, { plate: false, width: 2.4 });
        value.position.x = holder.position.x;
        holder.userData = { height, value };
        view.root.add(holder, value);
        bars.push(holder);
      });
      const name = label(group.label, { width: 1.9 });
      name.position.set(left + widths[g] / 2, -0.75, 1.3);
      view.root.add(name);
      left += widths[g] + GAP;
    });
    view.restart();
  };
}
