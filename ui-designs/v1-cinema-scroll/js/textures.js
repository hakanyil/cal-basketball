// Prosedürel PBR dokuları ve özel GLSL hacimsel ışık gölgelendiricileri
import * as THREE from '../assets/vendor/three.module.min.js';

export const THEMES = {
  arena: {
    id: 'arena',
    label: 'Arena Noir',
    bg: 0x050608,
    fog: 0x06070a,
    fogDensity: 0.0155,
    accent: 0xe8642a,
    accentHex: '#e8642a',
    secondary: 0xffb26b,
    courtBase: '#8f5f34',
    courtDark: '#6e4522',
    courtLight: '#a97543',
    courtKey: '#1d140e',
    courtLine: '#f6efe6',
    lineGlow: false,
    ambientSky: 0xffe4cc,
    ambientGround: 0x161210,
    ambientIntensity: 0.65,
    keyLight: 0xfff0dd,
    keyIntensity: 3.1,
    rimLight: 0xe8642a,
    rimIntensity: 2.8,
    fillLight: 0x5b8cff,
    fillIntensity: 1.1,
    beamColor: 0xffcfa3,
    beamOpacity: 0.085,
    particleColor: 0xff9a52,
    podiumBody: 0x14161b,
    apronColor: 0x0b0c10,
    style: 'wood',
  },
  neon: {
    id: 'neon',
    label: 'Cyber Neon',
    bg: 0x040714,
    fog: 0x050819,
    fogDensity: 0.0165,
    accent: 0x22e1ff,
    accentHex: '#22e1ff',
    secondary: 0xff3df0,
    courtBase: '#091029',
    courtDark: '#060b1f',
    courtLight: '#101a42',
    courtKey: '#131f4d',
    courtLine: '#22e1ff',
    lineGlow: true,
    ambientSky: 0x5be8ff,
    ambientGround: 0x140826,
    ambientIntensity: 0.75,
    keyLight: 0xd8f8ff,
    keyIntensity: 2.5,
    rimLight: 0xff3df0,
    rimIntensity: 3.4,
    fillLight: 0x22e1ff,
    fillIntensity: 2.2,
    beamColor: 0x22e1ff,
    beamOpacity: 0.095,
    particleColor: 0x3ef0ff,
    podiumBody: 0x0b1330,
    apronColor: 0x060918,
    style: 'neon',
  },
  parke: {
    id: 'parke',
    label: 'Parke Gündüz',
    bg: 0xefe3ce,
    fog: 0xede0c9,
    fogDensity: 0.0095,
    accent: 0xc2410c,
    accentHex: '#c2410c',
    secondary: 0xe8642a,
    courtBase: '#dcb67e',
    courtDark: '#c69a5e',
    courtLight: '#e8c796',
    courtKey: '#c2410c',
    courtLine: '#fffaf2',
    lineGlow: false,
    ambientSky: 0xfffaf0,
    ambientGround: 0xb99a74,
    ambientIntensity: 1.45,
    keyLight: 0xfff8eb,
    keyIntensity: 2.9,
    rimLight: 0xffa064,
    rimIntensity: 1.3,
    fillLight: 0xcce4ff,
    fillIntensity: 0.9,
    beamColor: 0xfff0d4,
    beamOpacity: 0.045,
    particleColor: 0xc2410c,
    podiumBody: 0xf7eedc,
    apronColor: 0xd9c29c,
    style: 'wood',
  },
  asfalt: {
    id: 'asfalt',
    label: 'Sokak Asfalt',
    bg: 0x0d1012,
    fog: 0x0e1114,
    fogDensity: 0.016,
    accent: 0xd7ff3e,
    accentHex: '#d7ff3e',
    secondary: 0x5cffb0,
    courtBase: '#23282e',
    courtDark: '#1b1f24',
    courtLight: '#2d333a',
    courtKey: '#181c20',
    courtLine: '#d7ff3e',
    lineGlow: true,
    ambientSky: 0xd4e2e8,
    ambientGround: 0x101316,
    ambientIntensity: 0.72,
    keyLight: 0xf4ffe0,
    keyIntensity: 2.8,
    rimLight: 0xd7ff3e,
    rimIntensity: 2.9,
    fillLight: 0x56778c,
    fillIntensity: 1.2,
    beamColor: 0xd7ff3e,
    beamOpacity: 0.075,
    particleColor: 0xd7ff3e,
    podiumBody: 0x1b1f24,
    apronColor: 0x121518,
    style: 'asphalt',
  },
};

// Basit deterministik pseudo-random
function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Gerçekçi pütürlü deri basketbol topu renk + kabartma dokuları */
export function createBasketballTextures() {
  const W = 1024;
  const H = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const cg = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bg = bumpCanvas.getContext('2d');

  // Zengin deri turuncusu gradyan
  const grad = cg.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#c84b18');
  grad.addColorStop(0.5, '#e8642a');
  grad.addColorStop(1, '#b84214');
  cg.fillStyle = grad;
  cg.fillRect(0, 0, W, H);

  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, W, H);

  // Deri pütürleri (pebble grain)
  for (let y = 0; y < H; y += 4) {
    for (let x = 0; x < W; x += 4) {
      const r = hash2(x, y);
      const shade = r > 0.5 ? 'rgba(255,195,140,0.12)' : 'rgba(65,20,4,0.14)';
      cg.fillStyle = shade;
      cg.beginPath();
      cg.arc(x + (r * 2 - 1), y + ((r * 7) % 2), 1.45, 0, Math.PI * 2);
      cg.fill();

      const bVal = Math.floor(110 + r * 95);
      bg.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bg.fillRect(x, y, 2.5, 2.5);
    }
  }

  // Basketbol siyah oluk dikişleri (hem renk hem derin çukur bump)
  const drawSeams = (ctx, stroke, width) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Ekvator
    ctx.moveTo(0, H / 2);
    ctx.lineTo(W, H / 2);
    // Ana meridyenler
    ctx.moveTo(W * 0.25, 0);
    ctx.lineTo(W * 0.25, H);
    ctx.moveTo(W * 0.75, 0);
    ctx.lineTo(W * 0.75, H);
    // Klasik kıvrımlı yan paneller
    for (const sign of [-1, 1]) {
      for (let x = 0; x <= W; x += 4) {
        const y = H / 2 + sign * (H * 0.275 + H * 0.115 * Math.cos((4 * Math.PI * x) / W));
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  };

  drawSeams(cg, '#16110e', 11);
  drawSeams(cg, '#2b2019', 5);
  drawSeams(bg, '#151515', 13);

  // Altın-siyah kabartmalı CAL BASKETBALL damgası
  cg.save();
  cg.translate(W * 0.5, H * 0.36);
  cg.fillStyle = 'rgba(20, 14, 10, 0.82)';
  cg.font = "700 44px 'Barlow Condensed', sans-serif";
  cg.textAlign = 'center';
  cg.textBaseline = 'middle';
  cg.fillText('CAL', 0, -8);
  cg.font = "700 18px 'Inter', sans-serif";
  cg.fillStyle = 'rgba(255, 232, 205, 0.82)';
  cg.fillText('BASKETBALL · 2026', 0, 22);
  cg.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/** Stadyum kalitesinde prosedürel basketbol sahası dokusu (tema bazlı) */
export function createCourtTextures(theme) {
  const L = 28;
  const W_M = 15;
  const PX = 64; // 1792 x 960 yüksek çözünürlük!
  const cw = L * PX;
  const ch = W_M * PX;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = cw;
  colorCanvas.height = ch;
  const g = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = cw;
  roughCanvas.height = ch;
  const rg = roughCanvas.getContext('2d');

  if (theme.style === 'wood') {
    g.fillStyle = theme.courtBase;
    g.fillRect(0, 0, cw, ch);
    rg.fillStyle = '#555555'; // cilalı parlak parke
    rg.fillRect(0, 0, cw, ch);

    const plankH = 22;
    const plankW = 220;
    const palette = [theme.courtBase, theme.courtDark, theme.courtLight];
    for (let row = 0; row * plankH < ch; row++) {
      const y = row * plankH;
      const offset = ((row * 97) % plankW) - plankW;
      for (let x = offset; x < cw; x += plankW) {
        const h = hash2(x, row);
        const col = palette[Math.floor(h * palette.length)];
        g.fillStyle = col;
        g.fillRect(x, y, plankW - 1, plankH - 1);

        // İnce ahşap damarı çizgileri
        g.fillStyle = h > 0.5 ? 'rgba(255,235,200,0.06)' : 'rgba(30,15,5,0.07)';
        g.fillRect(x, y + Math.floor(h * 12), plankW - 1, 2);

        // Cilalı parlaklık varyasyonu (ışık vurunca tahtalar ayrı ayrı parlar!)
        const rv = Math.floor(58 + h * 46);
        rg.fillStyle = `rgb(${rv},${rv},${rv})`;
        rg.fillRect(x, y, plankW - 1, plankH - 1);
      }
      // Tahta arası ince derz
      g.fillStyle = 'rgba(20, 10, 4, 0.22)';
      g.fillRect(0, y, cw, 1.5);
    }

    // Merkezden kenarlara hafif stadyum vinyeti
    const vig = g.createRadialGradient(cw / 2, ch / 2, ch * 0.15, cw / 2, ch / 2, cw * 0.65);
    vig.addColorStop(0, 'rgba(255, 228, 190, 0.08)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
    g.fillStyle = vig;
    g.fillRect(0, 0, cw, ch);
  } else if (theme.style === 'neon') {
    g.fillStyle = theme.courtBase;
    g.fillRect(0, 0, cw, ch);
    rg.fillStyle = '#363636'; // ayna gibi parlak cyber zemin
    rg.fillRect(0, 0, cw, ch);

    // İnce siber ızgara
    g.strokeStyle = 'rgba(34, 225, 255, 0.09)';
    g.lineWidth = 1.5;
    for (let x = 0; x <= cw; x += PX) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, ch); g.stroke();
    }
    for (let y = 0; y <= ch; y += PX) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(cw, y); g.stroke();
    }
  } else {
    // Sokak asfaltı
    g.fillStyle = theme.courtBase;
    g.fillRect(0, 0, cw, ch);
    rg.fillStyle = '#b8b8b8'; // mat sokak asfaltı
    rg.fillRect(0, 0, cw, ch);

    for (let i = 0; i < 18000; i++) {
      const rx = hash2(i, 1) * cw;
      const ry = hash2(i, 2) * ch;
      const sz = 1 + hash2(i, 3) * 2.5;
      g.fillStyle = hash2(i, 4) > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.16)';
      g.fillRect(rx, ry, sz, sz);
    }
  }

  const midY = ch / 2;
  const midX = cw / 2;

  // Boyalı alanlar (Keys)
  const keyLen = 5.8 * PX;
  const keyW = 4.9 * PX;
  g.save();
  g.fillStyle = theme.courtKey;
  g.globalAlpha = theme.style === 'wood' ? 0.78 : 0.65;
  g.fillRect(6, midY - keyW / 2, keyLen, keyW);
  g.fillRect(cw - keyLen - 6, midY - keyW / 2, keyLen, keyW);
  g.restore();

  // Orta saha dairesi dolgusu & CAL amblemi
  g.save();
  g.beginPath();
  g.arc(midX, midY, 2.05 * PX, 0, Math.PI * 2);
  g.fillStyle = theme.courtKey;
  g.globalAlpha = 0.72;
  g.fill();
  g.restore();

  // CAL logosunun noktalı şut yayı + "CAL" yazısı orta sahada!
  g.save();
  g.translate(midX, midY);
  const dotCount = 9;
  for (let i = 0; i < dotCount; i++) {
    const t = i / (dotCount - 1);
    const ang = -Math.PI * 0.82 + t * Math.PI * 0.64;
    const dx = Math.cos(ang) * 1.48 * PX;
    const dy = Math.sin(ang) * 1.48 * PX - 0.1 * PX;
    g.beginPath();
    g.arc(dx, dy, i === dotCount - 1 ? 10 : 5, 0, Math.PI * 2);
    g.fillStyle = i === dotCount - 1 ? theme.accentHex : theme.courtLine;
    g.globalAlpha = i === dotCount - 1 ? 0.95 : 0.65;
    g.fill();
  }
  g.globalAlpha = 0.92;
  g.fillStyle = theme.courtLine;
  g.font = "italic 700 84px 'Barlow Condensed', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('CAL', -4, 14);
  g.font = "600 18px 'Inter', sans-serif";
  g.fillStyle = theme.accentHex;
  g.fillText('B A S K E T B A L L', 0, 62);
  g.restore();

  // Saha çizgileri (FIBA ölçüleri)
  g.save();
  g.strokeStyle = theme.courtLine;
  g.lineWidth = 5;
  if (theme.lineGlow) {
    g.shadowColor = theme.courtLine;
    g.shadowBlur = 16;
  }

  // Dış çerçeve
  g.strokeRect(6, 6, cw - 12, ch - 12);

  // Orta çizgi & orta daire
  g.beginPath();
  g.moveTo(midX, 6);
  g.lineTo(midX, ch - 6);
  g.stroke();

  g.beginPath();
  g.arc(midX, midY, 1.8 * PX, 0, Math.PI * 2);
  g.stroke();

  g.beginPath();
  g.arc(midX, midY, 2.05 * PX, 0, Math.PI * 2);
  g.strokeStyle = theme.accentHex;
  g.lineWidth = 3;
  g.stroke();

  // Her iki yarı saha çizgileri
  g.strokeStyle = theme.courtLine;
  g.lineWidth = 5;
  const basket = 1.575 * PX;
  const corner = 0.9 * PX;
  const arcR = 6.75 * PX;
  const arcAng = Math.asin((midY - corner) / arcR);

  for (const mirror of [false, true]) {
    g.save();
    if (mirror) {
      g.translate(cw, 0);
      g.scale(-1, 1);
    }
    // Boyalı alan çerçevesi
    g.strokeRect(6, midY - keyW / 2, keyLen, keyW);
    // Serbest atış yayı
    g.beginPath();
    g.arc(keyLen + 6, midY, 1.8 * PX, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    // Serbest atış kesikli iç yay
    g.save();
    g.setLineDash([12, 12]);
    g.beginPath();
    g.arc(keyLen + 6, midY, 1.8 * PX, Math.PI / 2, (3 * Math.PI) / 2);
    g.stroke();
    g.restore();
    // Şarj-yok (restricted area) yayı
    g.beginPath();
    g.arc(basket + 6, midY, 1.25 * PX, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    // 3 sayı yayı
    g.beginPath();
    g.moveTo(6, corner);
    g.lineTo(basket + arcR * Math.cos(arcAng), corner);
    g.arc(basket, midY, arcR, -arcAng, arcAng);
    g.lineTo(6, ch - corner);
    g.stroke();
    // Boyalı alan kenar tırnakları
    for (const d of [1.75, 2.6, 3.45, 4.3]) {
      const hx = d * PX;
      g.beginPath();
      g.moveTo(hx, midY - keyW / 2 - 8);
      g.lineTo(hx, midY - keyW / 2);
      g.moveTo(hx, midY + keyW / 2);
      g.lineTo(hx, midY + keyW / 2 + 8);
      g.stroke();
    }
    g.restore();
  }
  g.restore();

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

/** Cam pota panyası dokusu (şeffaf kenar + şutör karesi) */
export function createBackboardTexture(accentHex = '#e8642a') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 300;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 300);

  // Hafif buzlu cam parlaklığı
  const grad = g.createLinearGradient(0, 0, 512, 300);
  grad.addColorStop(0, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(255,255,255,0.18)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 300);

  // Dış beyaz çerçeve
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 10;
  g.strokeRect(10, 10, 492, 280);

  // Şutör karesi
  g.strokeStyle = accentHex;
  g.lineWidth = 8;
  g.strokeRect(182, 130, 148, 122);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Yumuşak parlayan parçacık / toz bokeh dokusu */
export function createGlowSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,240,220,0.75)');
  grad.addColorStop(0.65, 'rgba(255,180,120,0.18)');
  grad.addColorStop(1, 'rgba(255,140,80,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Oyuncu cam HUD etiket sprite'ı */
export function createPlayerTagSprite(name, team, accentHex = '#e8642a', subtitle = '') {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = subtitle ? 116 : 86;
  const g = c.getContext('2d');

  // Koyu buzlu hap arkaplanı
  g.fillStyle = 'rgba(9, 11, 16, 0.84)';
  g.strokeStyle = team === 'A' ? 'rgba(255,255,255,0.34)' : accentHex;
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(6, 6, c.width - 12, c.height - 12, 24);
  g.fill();
  g.stroke();

  // Takım noktası
  g.beginPath();
  g.arc(38, subtitle ? 42 : 43, 10, 0, Math.PI * 2);
  g.fillStyle = team === 'A' ? '#141414' : '#ffffff';
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = team === 'A' ? '#ffffff' : '#141414';
  g.stroke();

  // Oyuncu adı
  g.fillStyle = '#ffffff';
  g.font = "700 40px 'Barlow Condensed', 'Arial Narrow', sans-serif";
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(name.toLocaleUpperCase('tr-TR'), 62, subtitle ? 44 : 45, 236);

  if (subtitle) {
    g.fillStyle = accentHex;
    g.font = "700 22px 'Inter', sans-serif";
    g.fillText(subtitle, 62, 84, 236);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  const ratio = c.height / c.width;
  sprite.scale.set(2.25, 2.25 * ratio, 1);
  sprite.renderOrder = 20;
  return sprite;
}

/** Mimari podyum ön yüzü için parlak sıralama numarası dokusu (#1 / #2 / #3) */
export function createPodiumFaceTexture(rank, valueText, accentHex = '#e8642a', isFirst = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');

  // Koyu mimari metalik yüzey gradyanı
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, isFirst ? '#1e1612' : '#12151d');
  bg.addColorStop(1, '#07080c');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);

  // Üst parlak vurgu şeridi
  g.fillStyle = isFirst ? accentHex : 'rgba(255,255,255,0.22)';
  g.fillRect(0, 0, 512, isFirst ? 18 : 10);

  // Dikey ince ışık kenarlıkları
  g.strokeStyle = isFirst ? accentHex : 'rgba(255,255,255,0.16)';
  g.lineWidth = 6;
  g.strokeRect(12, 12, 488, 488);

  // Dev sıralama rakamı
  g.fillStyle = isFirst ? accentHex : 'rgba(255,255,255,0.88)';
  g.font = "700 185px 'Barlow Condensed', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`#${rank}`, 256, 220);

  // Alt istatistik değeri
  g.fillStyle = 'rgba(255,255,255,0.72)';
  g.font = "700 66px 'Barlow Condensed', sans-serif";
  g.fillText(String(valueText), 256, 372, 440);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Stadyum hacimsel ışık konisi için özel GLSL ShaderMaterial */
export function createVolumetricBeamMaterial(colorHex = 0xffcfa3, opacity = 0.085) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        // Kenarlara doğru yumuşak fresnel sönümü
        float fresnel = pow(abs(dot(vNormalView, vViewDir)), 1.75);
        // Yukarıdan aşağıya doğal ışık sönümü
        float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        // İnce stadyum sisi dalgalanması
        float haze = 0.88 + 0.12 * sin(vUv.y * 12.0 - uTime * 0.7 + vUv.x * 6.2831);
        float alpha = fresnel * vFade * haze * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}
