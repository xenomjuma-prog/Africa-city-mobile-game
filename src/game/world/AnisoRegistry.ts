import * as THREE from 'three';

const registeredTextures = new Set<THREE.Texture>();

export function registerAnisoTexture<T extends THREE.Texture>(tex: T): T {
  registeredTextures.add(tex);
  return tex;
}

export function setRegisteredAnisotropy(nextAniso: number): void {
  const clamped = Math.max(1, Math.min(16, Math.round(nextAniso)));
  registeredTextures.forEach((tex) => {
    if (tex.anisotropy !== clamped) {
      tex.anisotropy = clamped;
      tex.needsUpdate = true;
    }
  });
}

export function clearAnisoRegistry(): void {
  registeredTextures.clear();
}
