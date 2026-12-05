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

  // 1. High-detail 512px Overworld lush survival grassland (crisp blades, sunlit turf, clover & soil variation)
  const [owC, owCtx] = makeCanvas(512);
  owCtx.fillStyle = '#5d8a42';
  owCtx.fillRect(0, 0, 512, 512);
  // Soft sunlit & dappled soil variations (seamless tiling)
  for (let p = 0; p < 140; p++) {
    const px = (p * 179) % 512;
    const py = (p * 293) % 512;
    owCtx.fillStyle =
      p % 3 === 0
        ? 'rgba(146, 194, 92, 0.30)'
        : p % 3 === 1
        ? 'rgba(74, 114, 52, 0.26)'
        : 'rgba(132, 112, 76, 0.22)';
    owCtx.beginPath();
    owCtx.arc(px, py, 9 + (p % 11), 0, Math.PI * 2);
    owCtx.fill();
  }
  // Crisp individual grass blade clusters (angled multi-tone blades so ground clearly reads as textured grass)
  owCtx.lineWidth = 1.6;
  for (let i = 0; i < 4200; i++) {
    const x = (i * 113 + (i % 7) * 19) % 512;
    const y = (i * 227 + (i % 5) * 23) % 512;
    const shade = (i % 6) * 6;
    if (i % 5 === 0) {
      owCtx.strokeStyle = `rgb(${126 + shade},${181 + shade},${86 + shade})`;
    } else if (i % 5 === 1) {
      owCtx.strokeStyle = `rgb(${96 + shade},${148 + shade},${64 + shade})`;
    } else if (i % 5 === 2) {
      owCtx.strokeStyle = `rgb(${143 + shade},${196 + shade},${98 + shade})`;
    } else if (i % 9 === 0) {
      owCtx.strokeStyle = `rgb(${130 + shade},${118 + shade},${84 + shade})`;
    } else {
      owCtx.strokeStyle = `rgb(${79 + shade},${125 + shade},${56 + shade})`;
    }
    const lean = ((i % 5) - 2) * 1.4;
    const h = 4 + (i % 4) * 1.6;
    owCtx.beginPath();
    owCtx.moveTo(x, y);
    owCtx.lineTo(x + lean, y - h);
    owCtx.stroke();
  }
  // Tiny clover & gravel specks
  for (let c = 0; c < 140; c++) {
    owCtx.fillStyle = c % 4 === 0 ? 'rgba(242, 232, 160, 0.42)' : 'rgba(168, 206, 114, 0.45)';
    owCtx.fillRect((c * 149) % 509, (c * 263) % 509, 2.5, 2.5);
  }
  const overworldGround = finalizeColorTexture(owC, 34, 34, maxAniso);
  created.push(overworldGround);

  // 1b. Restored lush sunlit meadow (512px for ending)
  const [cwC, cwCtx] = makeCanvas(512);
  cwCtx.fillStyle = '#4e8f48';
  cwCtx.fillRect(0, 0, 512, 512);
  cwCtx.lineWidth = 1.6;
  for (let i = 0; i < 4600; i++) {
    const x = (i * 107) % 512;
    const y = (i * 199) % 512;
    const s = (i % 6) * 6;
    cwCtx.strokeStyle = i % 3 === 0 ? `rgb(${98 + s},${172 + s},${82 + s})` : `rgb(${72 + s},${138 + s},${64 + s})`;
    cwCtx.beginPath();
    cwCtx.moveTo(x, y);
    cwCtx.lineTo(x + ((i % 3) - 1) * 1.6, y - (4 + (i % 4) * 1.4));
    cwCtx.stroke();
  }
  for (let f = 0; f < 65; f++) {
    cwCtx.fillStyle = f % 2 === 0 ? 'rgba(253,224,71,0.52)' : 'rgba(255,255,255,0.45)';
    cwCtx.fillRect((f * 97) % 510, (f * 163) % 510, 3, 3);
  }
  const curedGround = finalizeColorTexture(cwC, 34, 34, maxAniso);
  created.push(curedGround);

  // 2. High-detail 512px Weathered Highway Asphalt / Concrete Pad
  const [asC, asCtx] = makeCanvas(512);
  asCtx.fillStyle = '#555d69';
  asCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) {
    const x = (i * 149) % 512;
    const y = (i * 97) % 512;
    const v = 70 + (i % 34);
    asCtx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    asCtx.fillRect(x, y, i % 3 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
  }
  // Subtle aggregate highlights & expansion seam cracks
  asCtx.strokeStyle = '#383e48';
  asCtx.lineWidth = 2.2;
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

  // 3. Detailed Warm Weathered Timber Planks (512px)
  const [wdC, wdCtx] = makeCanvas(512);
  wdCtx.fillStyle = '#78593c';
  wdCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 12; p++) {
    const y = p * 42.6;
    wdCtx.fillStyle = p % 2 === 0 ? '#7d5d3f' : '#6c5035';
    wdCtx.fillRect(0, y, 512, 40);
    wdCtx.fillStyle = '#382717';
    wdCtx.fillRect(0, y + 40, 512, 3);
    for (let g = 0; g < 28; g++) {
      wdCtx.fillStyle = g % 3 === 0 ? 'rgba(42,27,15,0.28)' : 'rgba(154,116,78,0.22)';
      wdCtx.fillRect((g * 67 + p * 31) % 512, y + ((g * 11) % 34), 38, 2);
    }
    wdCtx.fillStyle = '#292524';
    wdCtx.fillRect(14, y + 10, 4, 4);
    wdCtx.fillRect(14, y + 26, 4, 4);
    wdCtx.fillRect(492, y + 10, 4, 4);
    wdCtx.fillRect(492, y + 26, 4, 4);
  }
  const woodPlank = finalizeColorTexture(wdC, 2, 2, maxAniso);
  created.push(woodPlank);

  // 4. Corrugated Industrial Metal with crisp highlights (512px)
  const [mtC, mtCtx] = makeCanvas(512);
  for (let x = 0; x < 512; x += 24) {
    const grad = mtCtx.createLinearGradient(x, 0, x + 24, 0);
    grad.addColorStop(0, '#4a5460');
    grad.addColorStop(0.5, '#7c8996');
    grad.addColorStop(1, '#3e4752');
    mtCtx.fillStyle = grad;
    mtCtx.fillRect(x, 0, 24, 512);
  }
  for (let i = 0; i < 65; i++) {
    mtCtx.fillStyle = i % 2 === 0 ? 'rgba(156, 82, 38, 0.22)' : 'rgba(30, 36, 44, 0.18)';
    mtCtx.fillRect((i * 73) % 480, (i * 151) % 480, 26, 18);
  }
  mtCtx.fillStyle = 'rgba(226, 232, 240, 0.36)';
  for (let x = 12; x < 512; x += 24) {
    mtCtx.fillRect(x, 12, 3, 3);
    mtCtx.fillRect(x, 256, 3, 3);
    mtCtx.fillRect(x, 496, 3, 3);
  }
  const corrugatedMetal = finalizeColorTexture(mtC, 2, 1, maxAniso);
  created.push(corrugatedMetal);

  // 4b. Reinforced Bunker Concrete + Hazard Stripes
  const [bcC, bcCtx] = makeCanvas(256);
  bcCtx.fillStyle = '#68727d';
  bcCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 90 + (i % 30);
    bcCtx.fillStyle = `rgb(${v},${v + 4},${v + 8})`;
    bcCtx.fillRect((i * 59) % 256, (i * 107) % 256, 3, 3);
  }
  bcCtx.strokeStyle = '#474f59';
  bcCtx.lineWidth = 3;
  bcCtx.strokeRect(4, 4, 248, 248);
  bcCtx.strokeRect(4, 128, 248, 124);
  const bunkerConcrete = finalizeColorTexture(bcC, 2, 2, maxAniso);
  created.push(bunkerConcrete);

  const [hzC, hzCtx] = makeCanvas(128);
  hzCtx.fillStyle = '#facc15';
  hzCtx.fillRect(0, 0, 128, 128);
  hzCtx.fillStyle = '#1e2026';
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

  // 4c. Natural Tree Bark Texture
  const [bkC, bkCtx] = makeCanvas(256);
  bkCtx.fillStyle = '#60452e';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    bkCtx.fillStyle = x % 24 === 0 ? '#4e3724' : '#6f5137';
    bkCtx.fillRect(x, 0, 8, 256);
  }
  for (let i = 0; i < 180; i++) {
    bkCtx.fillStyle = 'rgba(30, 19, 11, 0.34)';
    bkCtx.fillRect((i * 37) % 256, (i * 83) % 256, 3, 18);
  }
  const barkDiffuse = finalizeColorTexture(bkC, 1, 2, maxAniso);
  created.push(barkDiffuse);

  // 5. D1: Dungeon of Crystals (brighter luminous obsidian floor 512px)
  const [obC, obCtx] = makeCanvas(512);
  obCtx.fillStyle = '#1e293b';
  obCtx.fillRect(0, 0, 512, 512);
  obCtx.strokeStyle = '#385880';
  obCtx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    obCtx.beginPath();
    obCtx.moveTo((i * 89) % 512, 0);
    obCtx.lineTo(((i + 5) * 113) % 512, 512);
    obCtx.stroke();
  }
  for (let i = 0; i < 360; i++) {
    obCtx.fillStyle = i % 5 === 0 ? 'rgba(56,189,248,0.34)' : 'rgba(255,255,255,0.07)';
    obCtx.fillRect((i * 83) % 512, (i * 151) % 512, 5, 5);
  }
  const obsidianFloor = finalizeColorTexture(obC, 16, 16, maxAniso);
  created.push(obsidianFloor);

  // 6. D2: Dungeon of Underworld (vivid rune stone)
  const [uwC, uwCtx] = makeCanvas(256);
  uwCtx.fillStyle = '#2a2038';
  uwCtx.fillRect(0, 0, 256, 256);
  uwCtx.strokeStyle = '#583870';
  uwCtx.lineWidth = 3;
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      uwCtx.strokeRect(x + 2, y + 2, 60, 60);
    }
  }
  uwCtx.strokeStyle = 'rgba(192, 132, 252, 0.5)';
  uwCtx.lineWidth = 2;
  uwCtx.strokeRect(84, 84, 88, 88);
  const underworldFloor = finalizeColorTexture(uwC, 16, 16, maxAniso);
  created.push(underworldFloor);

  // 7. D3: Dungeon of Hell (volcanic basalt + glowing embers)
  const [hlC, hlCtx] = makeCanvas(256);
  hlCtx.fillStyle = '#35201c';
  hlCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    hlCtx.fillStyle = i % 9 === 0 ? 'rgba(251,146,60,0.42)' : 'rgba(28,16,14,0.45)';
    hlCtx.fillRect((i * 79) % 256, (i * 113) % 256, 4, 4);
  }
  const hellFloor = finalizeColorTexture(hlC, 16, 16, maxAniso);
  created.push(hellFloor);

  const [lvC, lvCtx] = makeCanvas(256);
  lvCtx.fillStyle = '#ea580c';
  lvCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 240; i++) {
    lvCtx.fillStyle = i % 2 === 0 ? '#fdba74' : '#991b1b';
    lvCtx.beginPath();
    lvCtx.arc((i * 59) % 256, (i * 97) % 256, 6 + (i % 10), 0, Math.PI * 2);
    lvCtx.fill();
  }
  const lavaFlow = finalizeColorTexture(lvC, 10, 10, maxAniso);
  created.push(lavaFlow);

  // 8. D4: Frozen Abyss (glacial ice floor)
  const [frC, frCtx] = makeCanvas(256);
  frCtx.fillStyle = '#294f66';
  frCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    frCtx.strokeStyle = i % 3 === 0 ? 'rgba(224, 242, 254, 0.55)' : 'rgba(103, 232, 249, 0.28)';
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
  foCtx.fillStyle = '#223826';
  foCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const shade = (i % 6) * 6;
    foCtx.fillStyle = i % 4 === 0 ? `rgb(${52 + shade},${106 + shade},${58 + shade})` : `rgb(${30 + shade},${52 + shade},${34 + shade})`;
    foCtx.fillRect((i * 61) % 256, (i * 103) % 256, 3, 3);
  }
  foCtx.strokeStyle = 'rgba(74, 222, 128, 0.3)';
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
  bvCtx.fillStyle = '#1b3438';
  bvCtx.fillRect(0, 0, 256, 256);
  bvCtx.strokeStyle = '#2c5e64';
  bvCtx.lineWidth = 2;
  for (let x = 0; x < 256; x += 32) bvCtx.strokeRect(x + 1, 1, 30, 254);
  for (let y = 0; y < 256; y += 32) bvCtx.strokeRect(1, y + 1, 254, 30);
  for (let i = 0; i < 110; i++) {
    bvCtx.fillStyle = i % 4 === 0 ? 'rgba(45, 212, 191, 0.34)' : 'rgba(16, 185, 129, 0.14)';
    bvCtx.fillRect((i * 43) % 250, (i * 79) % 250, 6, 6);
  }
  const biovaultFloor = finalizeColorTexture(bvC, 16, 16, maxAniso);
  created.push(biovaultFloor);

  // 11. D7: Tomb of the Forgotten
  const [tbC, tbCtx] = makeCanvas(256);
  tbCtx.fillStyle = '#443624';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 256; x += 64) {
      tbCtx.fillStyle = ((x + y) / 32) % 2 === 0 ? '#54432d' : '#473824';
      tbCtx.fillRect(x + offset + 2, y + 2, 60, 28);
    }
  }
  tbCtx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
  tbCtx.lineWidth = 2;
  tbCtx.strokeRect(16, 16, 224, 224);
  const tombFloor = finalizeColorTexture(tbC, 15, 15, maxAniso);
  created.push(tombFloor);

  // 12. D8: Stormfall Dungeon
  const [stC, stCtx] = makeCanvas(256);
  stCtx.fillStyle = '#212d42';
  stCtx.fillRect(0, 0, 256, 256);
  stCtx.strokeStyle = '#364d72';
  stCtx.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) {
    for (let y = 0; y < 256; y += 64) stCtx.strokeRect(x + 2, y + 2, 60, 60);
  }
  stCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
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
  vdCtx.fillStyle = '#1c1534';
  vdCtx.fillRect(0, 0, 256, 256);
  vdCtx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
  vdCtx.lineWidth = 2;
  vdCtx.strokeRect(8, 8, 240, 240);
  vdCtx.strokeRect(64, 64, 128, 128);
  for (let i = 0; i < 180; i++) {
    vdCtx.fillStyle = i % 7 === 0 ? 'rgba(232, 121, 249, 0.58)' : 'rgba(167, 139, 250, 0.28)';
    vdCtx.fillRect((i * 59) % 252, (i * 107) % 252, 3, 3);
  }
  const voidFloor = finalizeColorTexture(vdC, 14, 14, maxAniso);
  created.push(voidFloor);

  // 14. D10: Eternal Life Sanctuary (512px celestial gilded marble)
  const [snC, snCtx] = makeCanvas(512);
  snCtx.fillStyle = '#25362f';
  snCtx.fillRect(0, 0, 512, 512);
  snCtx.strokeStyle = 'rgba(250, 204, 21, 0.58)';
  snCtx.lineWidth = 4;
  for (let x = 0; x < 512; x += 128) {
    for (let y = 0; y < 512; y += 128) {
      snCtx.strokeRect(x + 4, y + 4, 120, 120);
    }
  }
  snCtx.fillStyle = 'rgba(16, 185, 129, 0.28)';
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
  const groundBump = finalizeLinearTexture(gbC, 34, 34, maxAniso);
  const groundNormal = finalizeLinearTexture(heightToNormalCanvas(gbC, 3.1), 34, 34, maxAniso);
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
  fbCtx.fillStyle = '#e4e4e7';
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

  // 15b. Warm Red/Terracotta Survival Brick Wall + Normal Map
  const [brC, brCtx] = makeCanvas(256);
  const [brH, brHCtx] = makeCanvas(256);
  brCtx.fillStyle = '#6c5c54';
  brCtx.fillRect(0, 0, 256, 256);
  brHCtx.fillStyle = '#383838';
  brHCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const shade = ((row * 7 + col * 13) & 7) * 6;
      brCtx.fillStyle = `rgb(${138 + shade},${76 + Math.floor(shade * 0.65)},${58 + Math.floor(shade * 0.5)})`;
      brCtx.fillRect(x + 3, y + 3, 58, 26);
      brHCtx.fillStyle = `rgb(${165 + shade},${165 + shade},${165 + shade})`;
      brHCtx.fillRect(x + 3, y + 3, 58, 26);
      if ((row + col) % 3 === 0) {
        brCtx.fillStyle = 'rgba(28, 24, 20, 0.16)';
        brCtx.fillRect(x + 6, y + 8, 24, 14);
      }
    }
  }
  const brickWall = finalizeColorTexture(brC, 2, 1, maxAniso);
  const brickNormal = finalizeLinearTexture(heightToNormalCanvas(brH, 2.5), 2, 1, maxAniso);
  created.push(brickWall, brickNormal);

  // 15c. Clean Warm Sandstone Plaster Wall + Normal Map
  const [plC, plCtx] = makeCanvas(256);
  const [plH, plHCtx] = makeCanvas(256);
  plCtx.fillStyle = '#999284';
  plCtx.fillRect(0, 0, 256, 256);
  plHCtx.fillStyle = '#a0a0a0';
  plHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 132 + (i % 34);
    plCtx.fillStyle = `rgb(${v + 6},${v + 2},${v - 8})`;
    plCtx.fillRect((i * 71) % 256, (i * 113) % 256, 4, 4);
    const hv = 135 + (i % 40);
    plHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    plHCtx.fillRect((i * 71) % 256, (i * 113) % 256, 4, 4);
  }
  plCtx.strokeStyle = '#5a554c';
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

  // 15d. Crisp Highway Asphalt Road with Shoulder Edge Stripes & Dashed Yellow Centerline (256px)
  const [rlC, rlCtx] = makeCanvas(256);
  rlCtx.fillStyle = '#474e59';
  rlCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 60 + (i % 32);
    rlCtx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
    rlCtx.fillRect((i * 41) % 256, (i * 83) % 256, 2, 2);
  }
  // Crisp white/gray shoulder edge stripes
  rlCtx.fillStyle = 'rgba(226, 232, 240, 0.58)';
  rlCtx.fillRect(10, 0, 6, 256);
  rlCtx.fillRect(240, 0, 6, 256);
  // Crisp yellow dashed center stripes
  rlCtx.fillStyle = 'rgba(250, 204, 21, 0.88)';
  rlCtx.fillRect(122, 20, 12, 86);
  rlCtx.fillRect(122, 148, 12, 86);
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
