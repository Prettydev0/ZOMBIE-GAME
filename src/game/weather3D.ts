import * as THREE from 'three';
import { WeatherType } from './types';

const RAIN_COUNT = 680;
const SAND_MOTE_COUNT = 520;
const SAND_STREAK_COUNT = 200;

const BOX_HALF_X = 24;
const BOX_HALF_Z = 22;
const BOX_HEIGHT = 20;

function createSandMoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  grad.addColorStop(0, 'rgba(246, 206, 148, 0.92)');
  grad.addColorStop(0.45, 'rgba(217, 160, 91, 0.55)');
  grad.addColorStop(1, 'rgba(217, 160, 91, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Pooled, zero-GC 3D precipitation & sandstorm particle system centered around
 * the active survivor position in the open-world zone.
 */
export class WeatherParticleSystem {
  public readonly group = new THREE.Group();

  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPosAttr: THREE.BufferAttribute;
  private rainX = new Float32Array(RAIN_COUNT);
  private rainY = new Float32Array(RAIN_COUNT);
  private rainZ = new Float32Array(RAIN_COUNT);
  private rainSpeed = new Float32Array(RAIN_COUNT);

  private sandPoints: THREE.Points;
  private sandMat: THREE.PointsMaterial;
  private sandPosAttr: THREE.BufferAttribute;
  private sandX = new Float32Array(SAND_MOTE_COUNT);
  private sandY = new Float32Array(SAND_MOTE_COUNT);
  private sandZ = new Float32Array(SAND_MOTE_COUNT);
  private sandPhase = new Float32Array(SAND_MOTE_COUNT);
  private sandSpeed = new Float32Array(SAND_MOTE_COUNT);

  private sandStreaks: THREE.LineSegments;
  private sandStreakMat: THREE.LineBasicMaterial;
  private sandStreakAttr: THREE.BufferAttribute;
  private streakX = new Float32Array(SAND_STREAK_COUNT);
  private streakY = new Float32Array(SAND_STREAK_COUNT);
  private streakZ = new Float32Array(SAND_STREAK_COUNT);
  private streakSpeed = new Float32Array(SAND_STREAK_COUNT);

  private sandTex: THREE.CanvasTexture;
  private timeAcc = 0;

  constructor() {
    // 1. Rain streaks (LineSegments, 2 vertices per drop)
    const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainX[i] = (Math.random() - 0.5) * BOX_HALF_X * 2;
      this.rainY[i] = Math.random() * BOX_HEIGHT;
      this.rainZ[i] = (Math.random() - 0.5) * BOX_HALF_Z * 2;
      this.rainSpeed[i] = 24 + Math.random() * 10;
    }
    const rainGeo = new THREE.BufferGeometry();
    this.rainPosAttr = new THREE.BufferAttribute(rainPositions, 3);
    this.rainPosAttr.setUsage(THREE.DynamicDrawUsage);
    rainGeo.setAttribute('position', this.rainPosAttr);

    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xa5d8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;

    // 2. Swirling Sandstorm Motes (Points with soft radial texture)
    this.sandTex = createSandMoteTexture();
    const sandPositions = new Float32Array(SAND_MOTE_COUNT * 3);
    for (let i = 0; i < SAND_MOTE_COUNT; i++) {
      this.sandX[i] = (Math.random() - 0.5) * BOX_HALF_X * 2;
      this.sandY[i] = 0.25 + Math.random() * 11.5;
      this.sandZ[i] = (Math.random() - 0.5) * BOX_HALF_Z * 2;
      this.sandPhase[i] = Math.random() * Math.PI * 2;
      this.sandSpeed[i] = 14 + Math.random() * 10;
    }
    const sandGeo = new THREE.BufferGeometry();
    this.sandPosAttr = new THREE.BufferAttribute(sandPositions, 3);
    this.sandPosAttr.setUsage(THREE.DynamicDrawUsage);
    sandGeo.setAttribute('position', this.sandPosAttr);

    this.sandMat = new THREE.PointsMaterial({
      map: this.sandTex,
      color: 0xe3aa68,
      size: 1.05,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.sandPoints = new THREE.Points(sandGeo, this.sandMat);
    this.sandPoints.frustumCulled = false;
    this.sandPoints.visible = false;

    // 3. Fast wind-blown sand streaks (LineSegments sweeping horizontally)
    const streakPositions = new Float32Array(SAND_STREAK_COUNT * 2 * 3);
    for (let i = 0; i < SAND_STREAK_COUNT; i++) {
      this.streakX[i] = (Math.random() - 0.5) * BOX_HALF_X * 2;
      this.streakY[i] = 0.35 + Math.random() * 9.5;
      this.streakZ[i] = (Math.random() - 0.5) * BOX_HALF_Z * 2;
      this.streakSpeed[i] = 22 + Math.random() * 12;
    }
    const streakGeo = new THREE.BufferGeometry();
    this.sandStreakAttr = new THREE.BufferAttribute(streakPositions, 3);
    this.sandStreakAttr.setUsage(THREE.DynamicDrawUsage);
    streakGeo.setAttribute('position', this.sandStreakAttr);

    this.sandStreakMat = new THREE.LineBasicMaterial({
      color: 0xf1c27d,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.sandStreaks = new THREE.LineSegments(streakGeo, this.sandStreakMat);
    this.sandStreaks.frustumCulled = false;
    this.sandStreaks.visible = false;

    this.group.add(this.rainLines, this.sandPoints, this.sandStreaks);
  }

  public update(
    dt: number,
    centerX: number,
    centerZ: number,
    activeInZone: boolean,
    weather: WeatherType,
    intensity: number,
  ): void {
    if (!activeInZone || weather === 'clear' || intensity <= 0.01) {
      this.rainLines.visible = false;
      this.sandPoints.visible = false;
      this.sandStreaks.visible = false;
      return;
    }

    this.timeAcc += dt;

    if (weather === 'rain') {
      this.rainLines.visible = true;
      this.sandPoints.visible = false;
      this.sandStreaks.visible = false;
      this.rainMat.opacity = 0.68 * intensity;

      const arr = this.rainPosAttr.array as Float32Array;
      const windX = -4.2;
      const windZ = 1.75;
      const streakLen = 1.15;

      for (let i = 0; i < RAIN_COUNT; i++) {
        const spd = this.rainSpeed[i];
        let x = this.rainX[i] + windX * dt;
        let y = this.rainY[i] - spd * dt;
        let z = this.rainZ[i] + windZ * dt;

        if (y < 0.05) {
          y += BOX_HEIGHT;
          x = (Math.random() - 0.5) * BOX_HALF_X * 2;
          z = (Math.random() - 0.5) * BOX_HALF_Z * 2;
        }
        if (x < -BOX_HALF_X) x += BOX_HALF_X * 2;
        else if (x > BOX_HALF_X) x -= BOX_HALF_X * 2;
        if (z < -BOX_HALF_Z) z += BOX_HALF_Z * 2;
        else if (z > BOX_HALF_Z) z -= BOX_HALF_Z * 2;

        this.rainX[i] = x;
        this.rainY[i] = y;
        this.rainZ[i] = z;

        const wx = centerX + x;
        const wz = centerZ + z;
        const baseIdx = i * 6;
        arr[baseIdx] = wx;
        arr[baseIdx + 1] = y;
        arr[baseIdx + 2] = wz;
        arr[baseIdx + 3] = wx - windX * (streakLen / spd);
        arr[baseIdx + 4] = y + streakLen;
        arr[baseIdx + 5] = wz - windZ * (streakLen / spd);
      }
      this.rainPosAttr.needsUpdate = true;
    } else if (weather === 'sandstorm') {
      this.rainLines.visible = false;
      this.sandPoints.visible = true;
      this.sandStreaks.visible = true;
      this.sandMat.opacity = 0.6 * intensity;
      this.sandStreakMat.opacity = 0.44 * intensity;

      const mArr = this.sandPosAttr.array as Float32Array;
      for (let i = 0; i < SAND_MOTE_COUNT; i++) {
        const spd = this.sandSpeed[i];
        let x = this.sandX[i] + spd * dt;
        let z = this.sandZ[i] + (spd * 0.35 + Math.sin(this.timeAcc * 2.1 + this.sandPhase[i]) * 2.2) * dt;
        const y =
          this.sandY[i] + Math.sin(this.timeAcc * 3.0 + this.sandPhase[i]) * 0.25 * dt;

        if (x > BOX_HALF_X) x -= BOX_HALF_X * 2;
        if (z > BOX_HALF_Z) z -= BOX_HALF_Z * 2;
        else if (z < -BOX_HALF_Z) z += BOX_HALF_Z * 2;

        this.sandX[i] = x;
        this.sandZ[i] = z;

        const base = i * 3;
        mArr[base] = centerX + x;
        mArr[base + 1] = y;
        mArr[base + 2] = centerZ + z;
      }
      this.sandPosAttr.needsUpdate = true;

      const sArr = this.sandStreakAttr.array as Float32Array;
      for (let i = 0; i < SAND_STREAK_COUNT; i++) {
        const spd = this.streakSpeed[i];
        let x = this.streakX[i] + spd * dt;
        let z = this.streakZ[i] + spd * 0.32 * dt;
        if (x > BOX_HALF_X) x -= BOX_HALF_X * 2;
        if (z > BOX_HALF_Z) z -= BOX_HALF_Z * 2;
        this.streakX[i] = x;
        this.streakZ[i] = z;

        const wx = centerX + x;
        const wz = centerZ + z;
        const y = this.streakY[i];
        const idx = i * 6;
        sArr[idx] = wx;
        sArr[idx + 1] = y;
        sArr[idx + 2] = wz;
        sArr[idx + 3] = wx - 1.45;
        sArr[idx + 4] = y + 0.08;
        sArr[idx + 5] = wz - 0.48;
      }
      this.sandStreakAttr.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.sandPoints.geometry.dispose();
    this.sandMat.dispose();
    this.sandStreaks.geometry.dispose();
    this.sandStreakMat.dispose();
    this.sandTex.dispose();
  }
}
