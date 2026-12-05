// Extracts clean, aspect-preserved weapon, armour, item, and UI sprites
// directly from the user's uploaded asset sheets in /public/assets/aistudio/.

export interface LoadedSpriteBank {
  ready: boolean;
  weapons: string[]; // up to ~52 individual weapon thumbnails (data URLs)
  armours: string[]; // 20 individual armour vest thumbnails (data URLs)
  shopCartIcon: string;
  shelfItems: {
    heart: string;
    crystal: string;
    goldBar: string;
    wood: string;
    ore: string;
    redPotion: string;
    sticks: string;
    elixirCanister: string;
  };
  woodIcons: {
    play: string;
    close: string;
    home: string;
    settings: string;
    reload: string;
    pause: string;
    check: string;
    lock: string;
    sellDollar: string;
  };
}

const SHEET_URLS = {
  weapons: '/assets/aistudio/1-cartoon-weapons-low-poly-pack-presets-overview-scaled_0fdc43ab.webp',
  armours: '/assets/aistudio/20-low-poly-medieval-fantasy-body-armor-base-mesh-imm-brush-01_93da7eda.jpg',
  shopCart: '/assets/aistudio/images__10__06f64046.jpeg',
  shelf: '/assets/aistudio/images__9__cc7dc0c2.jpeg',
  woodUi: '/assets/aistudio/images__11__7aaaa206.jpeg',
};

let cachedBank: LoadedSpriteBank = {
  ready: false,
  weapons: [],
  armours: [],
  shopCartIcon: SHEET_URLS.shopCart,
  shelfItems: {
    heart: '',
    crystal: '',
    goldBar: '',
    wood: '',
    ore: '',
    redPotion: '',
    sticks: '',
    elixirCanister: '',
  },
  woodIcons: {
    play: '',
    close: '',
    home: '',
    settings: '',
    reload: '',
    pause: '',
    check: '',
    lock: '',
    sellDollar: '',
  },
};

let loadingPromise: Promise<LoadedSpriteBank> | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function cropCanvas(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  removeBgColor?: { r: number; g: number; b: number; tol: number },
  targetMax = 192,
): string {
  if (sw <= 0 || sh <= 0) return '';
  const scale = Math.min(1, targetMax / Math.max(sw, sh));
  const dw = Math.max(16, Math.round(sw * scale));
  const dh = Math.max(16, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  if (removeBgColor) {
    const imgData = ctx.getImageData(0, 0, dw, dh);
    const d = imgData.data;
    const { r: br, g: bg, b: bb, tol } = removeBgColor;
    for (let i = 0; i < d.length; i += 4) {
      const dist = Math.abs(d[i] - br) + Math.abs(d[i + 1] - bg) + Math.abs(d[i + 2] - bb);
      if (dist < tol) {
        d[i + 3] = 0;
      } else if (dist < tol * 1.45) {
        d[i + 3] = Math.round(((dist - tol) / (tol * 0.45)) * 255);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas.toDataURL('image/png');
}

/**
 * Finds individual non-background weapon islands via sampled background delta
 * + 2D connected components on a 640x360 proxy, sorted in reading order.
 */
function extractWeaponsFromSheet(img: HTMLImageElement): string[] {
  const w = img.width;
  const h = img.height;
  const pw = 960;
  const ph = 540;
  const scanH = Math.floor(ph * 0.87); // Exclude bottom text caption strip
  const pCanvas = document.createElement('canvas');
  pCanvas.width = pw;
  pCanvas.height = ph;
  const pCtx = pCanvas.getContext('2d');
  if (!pCtx) return [];
  pCtx.drawImage(img, 0, 0, pw, ph);
  const data = pCtx.getImageData(0, 0, pw, scanH).data;

  // Sample background RGB from corner (3, 3)
  const bgIdx = (3 * pw + 3) * 4;
  const bgR = data[bgIdx];
  const bgG = data[bgIdx + 1];
  const bgB = data[bgIdx + 2];

  // Build foreground binary mask with 2px dilation to merge detached attachments/lasers inside one weapon
  const rawFg = new Uint8Array(pw * scanH);
  for (let y = 0; y < scanH; y++) {
    for (let x = 0; x < pw; x++) {
      const idx = (y * pw + x) * 4;
      const diff =
        Math.abs(data[idx] - bgR) +
        Math.abs(data[idx + 1] - bgG) +
        Math.abs(data[idx + 2] - bgB);
      if (diff > 22) {
        rawFg[y * pw + x] = 1;
      }
    }
  }

  const fg = new Uint8Array(pw * scanH);
  for (let y = 2; y < scanH - 2; y++) {
    for (let x = 2; x < pw - 2; x++) {
      let hit = false;
      for (let dy = -2; dy <= 2 && !hit; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (rawFg[(y + dy) * pw + (x + dx)]) {
            hit = true;
            break;
          }
        }
      }
      if (hit) fg[y * pw + x] = 1;
    }
  }

  interface BBox {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    cy: number;
  }

  const visited = new Uint8Array(pw * scanH);
  const rawBoxes: BBox[] = [];
  const queue = new Int32Array(pw * scanH);

  for (let y = 0; y < scanH; y++) {
    for (let x = 0; x < pw; x++) {
      const start = y * pw + x;
      if (!fg[start] || visited[start]) continue;

      let qHead = 0;
      let qTail = 0;
      queue[qTail++] = start;
      visited[start] = 1;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let count = 0;

      while (qHead < qTail) {
        const curr = queue[qHead++];
        const cx = curr % pw;
        const cy = (curr - cx) / pw;
        count++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (cx > 0 && fg[curr - 1] && !visited[curr - 1]) {
          visited[curr - 1] = 1;
          queue[qTail++] = curr - 1;
        }
        if (cx + 1 < pw && fg[curr + 1] && !visited[curr + 1]) {
          visited[curr + 1] = 1;
          queue[qTail++] = curr + 1;
        }
        if (cy > 0 && fg[curr - pw] && !visited[curr - pw]) {
          visited[curr - pw] = 1;
          queue[qTail++] = curr - pw;
        }
        if (cy + 1 < scanH && fg[curr + pw] && !visited[curr + pw]) {
          visited[curr + pw] = 1;
          queue[qTail++] = curr + pw;
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (bw >= 10 && bh >= 6 && count >= 40) {
        rawBoxes.push({
          x0: minX,
          y0: minY,
          x1: maxX + 1,
          y1: maxY + 1,
          cy: (minY + maxY) * 0.5,
        });
      }
    }
  }

  // Merge nearby bounding boxes belonging to the same gun (e.g. scope/muzzle separated by thin gap)
  const merged: BBox[] = [];
  const used = new Uint8Array(rawBoxes.length);
  for (let i = 0; i < rawBoxes.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const cur = { ...rawBoxes[i] };
    let changed = true;
    while (changed) {
      changed = false;
      for (let j = 0; j < rawBoxes.length; j++) {
        if (used[j]) continue;
        const o = rawBoxes[j];
        const horizGap = Math.max(0, Math.max(cur.x0, o.x0) - Math.min(cur.x1, o.x1));
        const vertGap = Math.max(0, Math.max(cur.y0, o.y0) - Math.min(cur.y1, o.y1));
        if (horizGap <= 10 && vertGap <= 8) {
          cur.x0 = Math.min(cur.x0, o.x0);
          cur.y0 = Math.min(cur.y0, o.y0);
          cur.x1 = Math.max(cur.x1, o.x1);
          cur.y1 = Math.max(cur.y1, o.y1);
          cur.cy = (cur.y0 + cur.y1) * 0.5;
          used[j] = 1;
          changed = true;
        }
      }
    }
    if (cur.x1 - cur.x0 >= 18 && cur.y1 - cur.y0 >= 10) {
      merged.push(cur);
    }
  }

  // Sort reading order: cluster into rows (~27px vertical tolerance on 540px proxy), then left-to-right
  merged.sort((a, b) => a.cy - b.cy);
  const rows: BBox[][] = [];
  for (const b of merged) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(lastRow[0].cy - b.cy) < 27) {
      lastRow.push(b);
    } else {
      rows.push([b]);
    }
  }

  const ordered: BBox[] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x0 - b.x0);
    ordered.push(...row);
  }

  const scaleX = w / pw;
  const scaleY = h / ph;
  const pad = 5;

  return ordered.map((b) => {
    const sx = Math.max(0, Math.floor((b.x0 - pad) * scaleX));
    const sy = Math.max(0, Math.floor((b.y0 - pad) * scaleY));
    const sw = Math.min(w - sx, Math.ceil((b.x1 - b.x0 + pad * 2) * scaleX));
    const sh = Math.min(h - sy, Math.ceil((b.y1 - b.y0 + pad * 2) * scaleY));
    return cropCanvas(img, sx, sy, sw, sh, { r: bgR, g: bgG, b: bgB, tol: 28 }, 240);
  });
}

function extractArmoursFromSheet(img: HTMLImageElement): string[] {
  const w = img.width;
  const h = img.height;
  const out: string[] = [];
  const rowY = [
    [0.03, 0.34],
    [0.35, 0.66],
    [0.67, 0.98],
  ];
  const rowCounts = [7, 7, 6];
  for (let r = 0; r < 3; r++) {
    const count = rowCounts[r];
    const y0 = Math.floor(rowY[r][0] * h);
    const y1 = Math.floor(rowY[r][1] * h);
    const padX = r === 2 ? 0.065 : 0.015;
    const usableW = 1 - padX * 2;
    for (let c = 0; c < count; c++) {
      const x0 = Math.floor((padX + (c / count) * usableW) * w);
      const x1 = Math.floor((padX + ((c + 1) / count) * usableW) * w);
      out.push(
        cropCanvas(img, x0, y0, x1 - x0, y1 - y0, { r: 58, g: 58, b: 58, tol: 44 }, 180),
      );
    }
  }
  return out;
}

export function loadSpriteBank(): Promise<LoadedSpriteBank> {
  if (cachedBank.ready) return Promise.resolve(cachedBank);
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const [weaponsRes, armoursRes, shelfRes, woodRes, cartRes] = await Promise.allSettled([
      loadImage(SHEET_URLS.weapons),
      loadImage(SHEET_URLS.armours),
      loadImage(SHEET_URLS.shelf),
      loadImage(SHEET_URLS.woodUi),
      loadImage(SHEET_URLS.shopCart),
    ]);

    let weapons: string[] = [];
    if (weaponsRes.status === 'fulfilled') {
      try {
        weapons = extractWeaponsFromSheet(weaponsRes.value);
      } catch {
        weapons = [];
      }
    }

    let armours: string[] = [];
    if (armoursRes.status === 'fulfilled') {
      try {
        armours = extractArmoursFromSheet(armoursRes.value);
      } catch {
        armours = [];
      }
    }

    let shopCartIcon = SHEET_URLS.shopCart;
    if (cartRes.status === 'fulfilled') {
      try {
        const cartImg = cartRes.value;
        shopCartIcon =
          cropCanvas(
            cartImg,
            24,
            24,
            cartImg.width - 48,
            cartImg.height - 48,
            { r: 215, g: 215, b: 215, tol: 65 },
            128,
          ) || SHEET_URLS.shopCart;
      } catch {
        shopCartIcon = SHEET_URLS.shopCart;
      }
    }

    let shelfItems = cachedBank.shelfItems;
    if (shelfRes.status === 'fulfilled') {
      try {
        const shelfImg = shelfRes.value;
        const cropShelf = (xPct: number, yPct: number, wPct = 0.11, hPct = 0.17) =>
          cropCanvas(
            shelfImg,
            Math.floor(xPct * shelfImg.width),
            Math.floor(yPct * shelfImg.height),
            Math.floor(wPct * shelfImg.width),
            Math.floor(hPct * shelfImg.height),
            undefined,
            128,
          );
        shelfItems = {
          heart: cropShelf(0.165, 0.325),
          crystal: cropShelf(0.585, 0.325),
          goldBar: cropShelf(0.165, 0.525),
          wood: cropShelf(0.305, 0.525),
          ore: cropShelf(0.585, 0.525),
          redPotion: cropShelf(0.725, 0.525),
          sticks: cropShelf(0.165, 0.72),
          elixirCanister: cropShelf(0.725, 0.72),
        };
      } catch {
        // Keep empty shelf fallbacks
      }
    }

    let woodIcons = cachedBank.woodIcons;
    if (woodRes.status === 'fulfilled') {
      try {
        const woodImg = woodRes.value;
        const cropWood = (col: number, row: number) => {
          const cellW = woodImg.width / 4;
          const cellH = woodImg.height / 4;
          return cropCanvas(
            woodImg,
            Math.floor(col * cellW + 14),
            Math.floor(row * cellH + 14),
            Math.floor(cellW - 28),
            Math.floor(cellH - 28),
            { r: 44, g: 44, b: 44, tol: 40 },
            96,
          );
        };
        woodIcons = {
          play: cropWood(0, 0),
          close: cropWood(1, 0),
          home: cropWood(3, 0),
          settings: cropWood(0, 1),
          reload: cropWood(2, 1),
          pause: cropWood(3, 1),
          check: cropWood(1, 2),
          lock: cropWood(0, 3),
          sellDollar: cropWood(3, 3),
        };
      } catch {
        // Keep empty wood icon fallbacks
      }
    }

    cachedBank = {
      ready: true,
      weapons,
      armours,
      shopCartIcon,
      shelfItems,
      woodIcons,
    };
    return cachedBank;
  })();

  return loadingPromise;
}

export function getCachedSpriteBank(): LoadedSpriteBank {
  return cachedBank;
}
