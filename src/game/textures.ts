import * as THREE from 'three';

export interface ProceduralTextureSet {
  overworldGround: THREE.CanvasTexture;
  curedGround: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  corrugatedMetal: THREE.CanvasTexture;
  bunkerConcrete: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  barkDiffuse: THREE.CanvasTexture;
  obsidianFloor: THREE.CanvasTexture;
  underworldFloor: THREE.CanvasTexture;
  hellFloor: THREE.CanvasTexture;
  lavaFlow: THREE.CanvasTexture;
  frostFloor: THREE.CanvasTexture;
  forestFloor: THREE.CanvasTexture;
  biovaultFloor: THREE.CanvasTexture;
  tombFloor: THREE.CanvasTexture;
  stormfallFloor: THREE.CanvasTexture;
  voidFloor: THREE.CanvasTexture;
  sanctuaryFloor: THREE.CanvasTexture;
  groundBump: THREE.CanvasTexture;
  groundNormal: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  metalRoughness: THREE.CanvasTexture;
  metalNormal: THREE.CanvasTexture;
  fabricGrain: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  plasterWall: THREE.CanvasTexture;
  plasterNormal: THREE.CanvasTexture;
  roadLane: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softParticle: THREE.CanvasTexture;
  fogPlume: THREE.CanvasTexture;
  setAnisotropy: (aniso: number) => void;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function finalizeLinearTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an OpenGL tangent-space Normal Map (THREE.NoColorSpace) from a greyscale height canvas.
 */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.2): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

export function createProceduralTextures(maxAniso = 4): ProceduralTextureSet {
  const created: THREE.Texture[] = [];

  // 1. High-detail 512px Overworld earthy grass, soil, pebbles & dry moss
  const [owC, owCtx] = makeCanvas(512);
  owCtx.fillStyle = '#333e2a';
  owCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6200; i++) {
    const x = (i * 113) % 512;
    const y = (i * 227) % 512;
    const shade = (i % 7) * 5;
    if (i % 4 === 0) {
      owCtx.fillStyle = `rgb(${40 + shade},${54 + shade},${32 + shade})`;
      owCtx.fillRect(x, y, 4, 2);
    } else if (i % 5 === 0) {
      owCtx.fillStyle = `rgb(${64 + shade},${57 + shade},${42 + shade})`;
      owCtx.fillRect(x, y, 3, 3);
    } else {
      owCtx.fillStyle = `rgb(${49 + shade},${58 + shade},${37 + shade})`;
      owCtx.fillRect(x, y, 2, 4);
    }
  }
  // Subtle natural turf blade tufts & soil patches
  for (let p = 0; p < 160; p++) {
    const px = (p * 179) % 512;
    const py = (p * 293) % 512;
    owCtx.fillStyle = p % 2 === 0 ? 'rgba(34, 43, 27, 0.35)' : 'rgba(72, 63, 46, 0.25)';
    owCtx.beginPath();
    owCtx.arc(px, py, 5 + (p % 7), 0, Math.PI * 2);
    owCtx.fill();
  }
  const overworldGround = finalizeColorTexture(owC, 36, 36, maxAniso);
  created.push(overworldGround);

  // 1b. Restored lush green meadow (512px for ending)
  const [cwC, cwCtx] = makeCanvas(512);
  cwCtx.fillStyle = '#3b6d3a';
  cwCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5400; i++) {
    const x = (i * 107) % 512;
    const y = (i * 199) % 512;
    const s = (i % 6) * 5;
    cwCtx.fillStyle = `rgb(${54 + s},${108 + s},${50 + s})`;
    cwCtx.fillRect(x, y, 3, 4);
  }
  for (let f = 0; f < 45; f++) {
    cwCtx.fillStyle = f % 2 === 0 ? 'rgba(253,224,71,0.38)' : 'rgba(255,255,255,0.32)';
    cwCtx.fillRect((f * 97) % 510, (f * 163) % 510, 3, 3);
  }
  const curedGround = finalizeColorTexture(cwC, 36, 36, maxAniso);
  created.push(curedGround);

  // 2. High-detail 512px Cracked asphalt / concrete pad
  const [asC, asCtx] = makeCanvas(512);
  asCtx.fillStyle = '#2b2f35';
  asCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 149) % 512;
    const y = (i * 97) % 512;
    const v = 35 + (i % 26);
    asCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    asCtx.fillRect(x, y, 3, 3);
  }
  asCtx.strokeStyle = '#1b1e23';
  asCtx.lineWidth = 2.5;
  asCtx.beginPath();
  asCtx.moveTo(40, 20);
  asCtx.lineTo(185, 165);
  asCtx.lineTo(290, 260);
  asCtx.moveTo(390, 45);
  asCtx.lineTo(295, 195);
  asCtx.moveTo(85, 360);
  asCtx.lineTo(220, 445);
  asCtx.stroke();
  const asphalt = finalizeColorTexture(asC, 4, 4, maxAniso);
  created.push(asphalt);

  // 3. Detailed Weathered Timber Planks (512px)
  const [wdC, wdCtx] = makeCanvas(512);
  wdCtx.fillStyle = '#5a432d';
  wdCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 12; p++) {
    const y = p * 42.6;
    wdCtx.fillStyle = p % 2 === 0 ? '#5e4630' : '#513c29';
    wdCtx.fillRect(0, y, 512, 40);
    wdCtx.fillStyle = '#261a10';
    wdCtx.fillRect(0, y + 40, 512, 3);
    for (let g = 0; g < 26; g++) {
      wdCtx.fillStyle = g % 3 === 0 ? 'rgba(28,18,10,0.28)' : 'rgba(120,88,58,0.16)';
      wdCtx.fillRect((g * 67 + p * 31) % 512, y + ((g * 11) % 34), 38, 2);
    }
    // Nail heads at plank ends
    wdCtx.fillStyle = '#292524';
    wdCtx.fillRect(14, y + 10, 4, 4);
    wdCtx.fillRect(14, y + 26, 4, 4);
    wdCtx.fillRect(492, y + 10, 4, 4);
    wdCtx.fillRect(492, y + 26, 4, 4);
  }
  const woodPlank = finalizeColorTexture(wdC, 2, 2, maxAniso);
  created.push(woodPlank);

  // 4. Corrugated Rusted Industrial Metal (512px)
  const [mtC, mtCtx] = makeCanvas(512);
  for (let x = 0; x < 512; x += 24) {
    const grad = mtCtx.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0, '#343b42');
    grad.addColorStop(0.5, '#5b656e');
    grad.addColorStop(1, '#2b3137');
    mtCtx.fillStyle = grad;
    mtCtx.fillRect(x, 0, 24, 512);
  }
  for (let i = 0; i < 65; i++) {
    mtCtx.fillStyle = i % 2 === 0 ? 'rgba(132, 64, 28, 0.24)' : 'rgba(24, 28, 32, 0.22)';
    mtCtx.fillRect((i * 73) % 480, (i * 151) % 480, 26, 18);
  }
  // Rivet seams
  mtCtx.fillStyle = 'rgba(203, 213, 225, 0.28)';
  for (let x = 12; x < 512; x += 24) {
    mtCtx.fillRect(x, 12, 3, 3);
    mtCtx.fillRect(x, 256, 3, 3);
    mtCtx.fillRect(x, 496, 3, 3);
  }
  const corrugatedMetal = finalizeColorTexture(mtC, 2, 1, maxAniso);
  created.push(corrugatedMetal);

  // 4b. Reinforced Bunker Concrete + Hazard Stripes
  const [bcC, bcCtx] = makeCanvas(256);
  bcCtx.fillStyle = '#3c434a';
  bcCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 50 + (i % 24);
    bcCtx.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
    bcCtx.fillRect((i * 59) % 256, (i * 107) % 256, 3, 3);
  }
  bcCtx.strokeStyle = '#252a30';
  bcCtx.lineWidth = 3;
  bcCtx.strokeRect(4, 4, 248, 248);
  bcCtx.strokeRect(4, 128, 248, 124);
  const bunkerConcrete = finalizeColorTexture(bcC, 2, 2, maxAniso);
  created.push(bunkerConcrete);

  const [hzC, hzCtx] = makeCanvas(128);
  hzCtx.fillStyle = '#eab308';
  hzCtx.fillRect(0, 0, 128, 128);
  hzCtx.fillStyle = '#18181b';
  for (let i = -128; i < 256; i += 32) {
    hzCtx.beginPath();
    hzCtx.moveTo(i, 0);
    hzCtx.lineTo(i + 16, 0);
    hzCtx.lineTo(i + 144, 128);
    hzCtx.lineTo(i + 128, 128);
    hzCtx.closePath();
    hzCtx.fill();
  }
  const hazardStripe = finalizeColorTexture(hzC, 2, 1, maxAniso);
  created.push(hazardStripe);

  // 4c. Tree Bark Texture
  const [bkC, bkCtx] = makeCanvas(256);
  bkCtx.fillStyle = '#473221';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    bkCtx.fillStyle = x % 24 === 0 ? '#3a2819' : '#523b27';
    bkCtx.fillRect(x, 0, 8, 256);
  }
  for (let i = 0; i < 180; i++) {
    bkCtx.fillStyle = 'rgba(22, 14, 8, 0.32)';
    bkCtx.fillRect((i * 37) % 256, (i * 83) % 256, 3, 18);
  }
  const barkDiffuse = finalizeColorTexture(bkC, 1, 2, maxAniso);
  created.push(barkDiffuse);

  // 5. D1: Dungeon of Crystals (obsidian floor 512px)
  const [obC, obCtx] = makeCanvas(512);
  obCtx.fillStyle = '#141923';
  obCtx.fillRect(0, 0, 512, 512);
  obCtx.strokeStyle = '#243a56';
  obCtx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    obCtx.beginPath();
    obCtx.moveTo((i * 89) % 512, 0);
    obCtx.lineTo(((i + 5) * 113) % 512, 512);
    obCtx.stroke();
  }
  for (let i = 0; i < 360; i++) {
    obCtx.fillStyle = i % 6 === 0 ? 'rgba(56,189,248,0.24)' : 'rgba(255,255,255,0.04)';
    obCtx.fillRect((i * 83) % 512, (i * 151) % 512, 5, 5);
  }
  const obsidianFloor = finalizeColorTexture(obC, 16, 16, maxAniso);
  created.push(obsidianFloor);

  // 6. D2: Dungeon of Underworld (rune stone)
  const [uwC, uwCtx] = makeCanvas(256);
  uwCtx.fillStyle = '#1c1522';
  uwCtx.fillRect(0, 0, 256, 256);
  uwCtx.strokeStyle = '#3b2449';
  uwCtx.lineWidth = 3;
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      uwCtx.strokeRect(x + 2, y + 2, 60, 60);
    }
  }
  uwCtx.strokeStyle = 'rgba(168, 85, 247, 0.38)';
  uwCtx.lineWidth = 2;
  uwCtx.strokeRect(84, 84, 88, 88);
  const underworldFloor = finalizeColorTexture(uwC, 16, 16, maxAniso);
  created.push(underworldFloor);

  // 7. D3: Dungeon of Hell (volcanic basalt + lava)
  const [hlC, hlCtx] = makeCanvas(256);
  hlCtx.fillStyle = '#241614';
  hlCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    hlCtx.fillStyle = i % 10 === 0 ? 'rgba(249,115,22,0.32)' : 'rgba(18,10,9,0.52)';
    hlCtx.fillRect((i * 79) % 256, (i * 113) % 256, 4, 4);
  }
  const hellFloor = finalizeColorTexture(hlC, 16, 16, maxAniso);
  created.push(hellFloor);

  const [lvC, lvCtx] = makeCanvas(256);
  lvCtx.fillStyle = '#d9480f';
  lvCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    lvCtx.fillStyle = i % 2 === 0 ? '#ff922b' : '#7f1d1d';
    lvCtx.beginPath();
    lvCtx.arc((i * 59) % 256, (i * 97) % 256, 6 + (i % 10), 0, Math.PI * 2);
    lvCtx.fill();
  }
  const lavaFlow = finalizeColorTexture(lvC, 10, 10, maxAniso);
  created.push(lavaFlow);

  // 8. D4: Frozen Abyss (glacial ice floor)
  const [frC, frCtx] = makeCanvas(256);
  frCtx.fillStyle = '#1b3545';
  frCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    frCtx.strokeStyle = i % 3 === 0 ? 'rgba(186, 230, 253, 0.42)' : 'rgba(103, 232, 249, 0.18)';
    frCtx.lineWidth = 2;
    frCtx.beginPath();
    frCtx.moveTo((i * 47) % 256, (i * 23) % 256);
    frCtx.lineTo(((i + 4) * 61) % 256, ((i + 7) * 41) % 256);
    frCtx.stroke();
  }
  const frostFloor = finalizeColorTexture(frC, 14, 14, maxAniso);
  created.push(frostFloor);

  // 9. D5: Dungeon of the Lost Forest
  const [foC, foCtx] = makeCanvas(256);
  foCtx.fillStyle = '#162419';
  foCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const shade = (i % 6) * 5;
    foCtx.fillStyle = i % 5 === 0 ? `rgb(${34 + shade},${76 + shade},${42 + shade})` : `rgb(${20 + shade},${34 + shade},${22 + shade})`;
    foCtx.fillRect((i * 61) % 256, (i * 103) % 256, 3, 3);
  }
  foCtx.strokeStyle = 'rgba(74, 222, 128, 0.18)';
  foCtx.lineWidth = 3;
  for (let r = 0; r < 6; r++) {
    foCtx.beginPath();
    foCtx.moveTo(0, r * 44);
    foCtx.quadraticCurveTo(128, r * 44 + (r % 2 ? 18 : -18), 256, r * 44);
    foCtx.stroke();
  }
  const forestFloor = finalizeColorTexture(foC, 18, 18, maxAniso);
  created.push(forestFloor);

  // 10. D6: Biohazard Laboratory
  const [bvC, bvCtx] = makeCanvas(256);
  bvCtx.fillStyle = '#122224';
  bvCtx.fillRect(0, 0, 256, 256);
  bvCtx.strokeStyle = '#1d4044';
  bvCtx.lineWidth = 2;
  for (let x = 0; x < 256; x += 32) bvCtx.strokeRect(x + 1, 1, 30, 254);
  for (let y = 0; y < 256; y += 32) bvCtx.strokeRect(1, y + 1, 254, 30);
  for (let i = 0; i < 110; i++) {
    bvCtx.fillStyle = i % 4 === 0 ? 'rgba(45, 212, 191, 0.24)' : 'rgba(16, 185, 129, 0.09)';
    bvCtx.fillRect((i * 43) % 250, (i * 79) % 250, 6, 6);
  }
  const biovaultFloor = finalizeColorTexture(bvC, 16, 16, maxAniso);
  created.push(biovaultFloor);

  // 11. D7: Tomb of the Forgotten
  const [tbC, tbCtx] = makeCanvas(256);
  tbCtx.fillStyle = '#2a2217';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 256; x += 64) {
      tbCtx.fillStyle = ((x + y) / 32) % 2 === 0 ? '#362b1c' : '#2e2417';
      tbCtx.fillRect(x + offset + 2, y + 2, 60, 28);
    }
  }
  tbCtx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
  tbCtx.lineWidth = 2;
  tbCtx.strokeRect(16, 16, 224, 224);
  const tombFloor = finalizeColorTexture(tbC, 15, 15, maxAniso);
  created.push(tombFloor);

  // 12. D8: Stormfall Dungeon
  const [stC, stCtx] = makeCanvas(256);
  stCtx.fillStyle = '#151c29';
  stCtx.fillRect(0, 0, 256, 256);
  stCtx.strokeStyle = '#25344d';
  stCtx.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) stCtx.strokeRect(x + 2, y + 2, 60, 60);
  }
  stCtx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
  stCtx.beginPath();
  stCtx.moveTo(16, 24);
  stCtx.lineTo(96, 84);
  stCtx.lineTo(74, 148);
  stCtx.lineTo(220, 224);
  stCtx.stroke();
  const stormfallFloor = finalizeColorTexture(stC, 15, 15, maxAniso);
  created.push(stormfallFloor);

  // 13. D9: Cosmic Void
  const [vdC, vdCtx] = makeCanvas(256);
  vdCtx.fillStyle = '#120d21';
  vdCtx.fillRect(0, 0, 256, 256);
  vdCtx.strokeStyle = 'rgba(192, 132, 252, 0.3)';
  vdCtx.lineWidth = 2;
  vdCtx.strokeRect(8, 8, 240, 240);
  vdCtx.strokeRect(64, 64, 128, 128);
  for (let i = 0; i < 180; i++) {
    vdCtx.fillStyle = i % 7 === 0 ? 'rgba(232, 121, 249, 0.48)' : 'rgba(167, 139, 250, 0.2)';
    vdCtx.fillRect((i * 59) % 252, (i * 107) % 252, 3, 3);
  }
  const voidFloor = finalizeColorTexture(vdC, 14, 14, maxAniso);
  created.push(voidFloor);

  // 14. D10: Eternal Life Sanctuary (512px celestial gilded marble)
  const [snC, snCtx] = makeCanvas(512);
  snCtx.fillStyle = '#18211d';
  snCtx.fillRect(0, 0, 512, 512);
  snCtx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  snCtx.lineWidth = 4;
  for (let x = 0; x < 512; x += 128) {
    for (let y = 0; y < 512; y += 128) {
      snCtx.strokeRect(x + 4, y + 4, 120, 120);
    }
  }
  snCtx.fillStyle = 'rgba(16, 185, 129, 0.2)';
  snCtx.fillRect(216, 216, 80, 80);
  const sanctuaryFloor = finalizeColorTexture(snC, 16, 16, maxAniso);
  created.push(sanctuaryFloor);

  // PBR Linear Height, Normal & Roughness Maps (ALL THREE.NoColorSpace!)
  const [gbC, gbCtx] = makeCanvas(256);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 86 + ((i * 37) % 92);
    gbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gbCtx.fillRect((i * 59) % 256, (i * 97) % 256, 4, 4);
  }
  const groundBump = finalizeLinearTexture(gbC, 36, 36, maxAniso);
  const groundNormal = finalizeLinearTexture(heightToNormalCanvas(gbC, 3.1), 36, 36, maxAniso);
  created.push(groundBump, groundNormal);

  const [sbC, sbCtx] = makeCanvas(256);
  sbCtx.fillStyle = '#969696';
  sbCtx.fillRect(0, 0, 256, 256);
  sbCtx.strokeStyle = '#202020';
  sbCtx.lineWidth = 4;
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      sbCtx.strokeRect(x + 2, y + 2, 60, 60);
    }
  }
  for (let i = 0; i < 850; i++) {
    const v = 115 + (i % 58);
    sbCtx.fillStyle = `rgb(${v},${v},${v})`;
    sbCtx.fillRect((i * 47) % 256, (i * 83) % 256, 3, 3);
  }
  const stoneBump = finalizeLinearTexture(sbC, 14, 14, maxAniso);
  const stoneNormal = finalizeLinearTexture(heightToNormalCanvas(sbC, 3.2), 14, 14, maxAniso);
  created.push(stoneBump, stoneNormal);

  const [wbC, wbCtx] = makeCanvas(256);
  wbCtx.fillStyle = '#a8a8a8';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 12; p++) {
    const py = Math.floor(p * 21.3);
    wbCtx.fillStyle = '#262626';
    wbCtx.fillRect(0, py + 19, 256, 2);
  }
  for (let g = 0; g < 280; g++) {
    wbCtx.fillStyle = g % 2 === 0 ? '#808080' : '#c6c6c6';
    wbCtx.fillRect((g * 43) % 256, (g * 71) % 256, 30, 2);
  }
  const woodBump = finalizeLinearTexture(wbC, 2, 2, maxAniso);
  const woodNormal = finalizeLinearTexture(heightToNormalCanvas(wbC, 2.9), 2, 2, maxAniso);
  created.push(woodBump, woodNormal);

  const [mrC, mrCtx] = makeCanvas(256);
  for (let x = 0; x < 256; x += 12) {
    const grad = mrCtx.createLinearGradient(x, 0, x + 12, 0);
    grad.addColorStop(0, 'rgb(88,88,88)');
    grad.addColorStop(0.5, 'rgb(210,210,210)');
    grad.addColorStop(1, 'rgb(76,76,76)');
    mrCtx.fillStyle = grad;
    mrCtx.fillRect(x, 0, 12, 256);
  }
  for (let i = 0; i < 360; i++) {
    const v = 90 + (i % 70);
    mrCtx.fillStyle = `rgb(${v},${v},${v})`;
    mrCtx.fillRect((i * 53) % 256, (i * 79) % 256, 2, 6);
  }
  const metalRoughness = finalizeLinearTexture(mrC, 2, 1, maxAniso);
  const metalNormal = finalizeLinearTexture(heightToNormalCanvas(mrC, 3.3), 2, 1, maxAniso);
  created.push(metalRoughness, metalNormal);

  // 15. Worn fabric weave
  const [fbC, fbCtx] = makeCanvas(128);
  fbCtx.fillStyle = '#d4d4d8';
  fbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    fbCtx.fillStyle = 'rgba(0,0,0,0.08)';
    fbCtx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 4) {
    fbCtx.fillStyle = 'rgba(0,0,0,0.06)';
    fbCtx.fillRect(x, 0, 1, 128);
  }
  const fabricGrain = finalizeColorTexture(fbC, 3, 3, maxAniso);
  created.push(fabricGrain);

  // 15b. Weathered Red/Brown Survival Brick Wall + Normal Map
  const [brC, brCtx] = makeCanvas(256);
  const [brH, brHCtx] = makeCanvas(256);
  brCtx.fillStyle = '#4a3d38'; // mortar bed
  brCtx.fillRect(0, 0, 256, 256);
  brHCtx.fillStyle = '#383838';
  brHCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const shade = ((row * 7 + col * 13) & 7) * 5;
      brCtx.fillStyle = `rgb(${102 + shade},${58 + Math.floor(shade * 0.6)},${46 + Math.floor(shade * 0.4)})`;
      brCtx.fillRect(x + 3, y + 3, 58, 26);
      brHCtx.fillStyle = `rgb(${165 + shade},${165 + shade},${165 + shade})`;
      brHCtx.fillRect(x + 3, y + 3, 58, 26);
      // Subtle soot / grime patch
      if ((row + col) % 3 === 0) {
        brCtx.fillStyle = 'rgba(20, 18, 16, 0.22)';
        brCtx.fillRect(x + 6, y + 8, 24, 14);
      }
    }
  }
  const brickWall = finalizeColorTexture(brC, 2, 1, maxAniso);
  const brickNormal = finalizeLinearTexture(heightToNormalCanvas(brH, 2.5), 2, 1, maxAniso);
  created.push(brickWall, brickNormal);

  // 15c. Cracked Worn Concrete Plaster Wall + Normal Map
  const [plC, plCtx] = makeCanvas(256);
  const [plH, plHCtx] = makeCanvas(256);
  plCtx.fillStyle = '#6f6c64';
  plCtx.fillRect(0, 0, 256, 256);
  plHCtx.fillStyle = '#a0a0a0';
  plHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 92 + (i % 34);
    plCtx.fillStyle = `rgb(${v + 4},${v},${v - 6})`;
    plCtx.fillRect((i * 71) % 256, (i * 113) % 256, 4, 4);
    const hv = 135 + (i % 40);
    plHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    plHCtx.fillRect((i * 71) % 256, (i * 113) % 256, 4, 4);
  }
  // Exposed cracks + weathering streaks
  plCtx.strokeStyle = '#3c3934';
  plCtx.lineWidth = 2;
  plHCtx.strokeStyle = '#303030';
  plHCtx.lineWidth = 2.5;
  const crackPaths = [
    [[36, 12], [68, 72], [58, 134], [92, 188]],
    [[192, 24], [174, 88], [202, 144]],
  ];
  for (const pts of crackPaths) {
    plCtx.beginPath();
    plHCtx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) {
        plCtx.moveTo(px, py);
        plHCtx.moveTo(px, py);
      } else {
        plCtx.lineTo(px, py);
        plHCtx.lineTo(px, py);
      }
    });
    plCtx.stroke();
    plHCtx.stroke();
  }
  const plasterWall = finalizeColorTexture(plC, 2, 1, maxAniso);
  const plasterNormal = finalizeLinearTexture(heightToNormalCanvas(plH, 2.2), 2, 1, maxAniso);
  created.push(plasterWall, plasterNormal);

  // 15d. Weathered Asphalt Road Lane Stripes
  const [rlC, rlCtx] = makeCanvas(128);
  rlCtx.fillStyle = '#2b2f35';
  rlCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    const v = 36 + (i % 24);
    rlCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    rlCtx.fillRect((i * 41) % 128, (i * 83) % 128, 2, 2);
  }
  rlCtx.fillStyle = 'rgba(234, 179, 8, 0.58)';
  rlCtx.fillRect(59, 14, 10, 42);
  rlCtx.fillRect(59, 78, 10, 42);
  const roadLane = finalizeColorTexture(rlC, 1, 14, maxAniso);
  created.push(roadLane);

  // 16. Soft radial contact shadow
  const [csC, csCtx] = makeCanvas(128);
  const csGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  created.push(contactShadow);

  // 17. Soft radial particle glow
  const [spC, spCtx] = makeCanvas(64);
  const spGrad = spCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255,255,255,1)');
  spGrad.addColorStop(0.4, 'rgba(255,255,255,0.68)');
  spGrad.addColorStop(1, 'rgba(255,255,255,0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);
  const softParticle = new THREE.CanvasTexture(spC);
  softParticle.colorSpace = THREE.SRGBColorSpace;
  created.push(softParticle);

  // 18. Volumetric-look cloud / fog / smoke plume sprite
  const [fgC, fgCtx] = makeCanvas(128);
  const blobs = [
    [64, 64, 48, 0.34],
    [46, 54, 34, 0.28],
    [82, 58, 32, 0.26],
    [58, 78, 36, 0.25],
  ];
  for (const [bx, by, br, alpha] of blobs) {
    const g = fgCtx.createRadialGradient(bx, by, 4, bx, by, br);
    g.addColorStop(0, `rgba(255,255,255,${alpha})`);
    g.addColorStop(0.55, `rgba(255,255,255,${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    fgCtx.fillStyle = g;
    fgCtx.fillRect(0, 0, 128, 128);
  }
  const fogPlume = new THREE.CanvasTexture(fgC);
  fogPlume.colorSpace = THREE.SRGBColorSpace;
  created.push(fogPlume);

  return {
    overworldGround,
    curedGround,
    asphalt,
    woodPlank,
    corrugatedMetal,
    bunkerConcrete,
    hazardStripe,
    barkDiffuse,
    obsidianFloor,
    underworldFloor,
    hellFloor,
    lavaFlow,
    frostFloor,
    forestFloor,
    biovaultFloor,
    tombFloor,
    stormfallFloor,
    voidFloor,
    sanctuaryFloor,
    groundBump,
    groundNormal,
    stoneBump,
    stoneNormal,
    woodBump,
    woodNormal,
    metalRoughness,
    metalNormal,
    fabricGrain,
    brickWall,
    brickNormal,
    plasterWall,
    plasterNormal,
    roadLane,
    contactShadow,
    softParticle,
    fogPlume,
    setAnisotropy: (aniso: number) => {
      const clamped = Math.max(1, aniso);
      created.forEach((t) => {
        if (t !== contactShadow && t !== softParticle && t !== fogPlume) {
          t.anisotropy = clamped;
          t.needsUpdate = true;
        }
      });
    },
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
