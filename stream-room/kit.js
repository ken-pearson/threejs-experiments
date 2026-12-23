import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const pi = Math.PI;

// Shadows use one hardware-filtered tap instead of the library's five. Every camera redraws the
// room, and on integrated graphics the extra taps were a large share of the cost of each pixel.
T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(
  /shadow = \(\s*texture\( shadowMap,[\s\S]*?\) \* 0\.2;/, "shadow = texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) );");

// Seeded so the room is identical on every load, which keeps test captures repeatable.
let seed = 7;
export const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// Matte surfaces use Lambert shading and glossy ones Phong with a shared reflection map.
// Full PBR cost about three times as much per pixel on integrated graphics, which several
// simultaneous 720p feeds cannot afford.
export const matte = (color, options) => new T.MeshLambertMaterial({ color, ...options });
export const lamp = (color = 0xffffff) => new T.MeshLambertMaterial({ color: 0x0c0c10, emissive: color, emissiveIntensity: 0 });

// Two cube captures of the room: glossy materials sample one while the other is redrawn.
const probes = [0, 1].map(() => new T.CubeCamera(.05, 12, new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType })));
const glossy = [];
let live = 0;
// Phong has no Fresnel term, so `reflect` is set per surface: low for things seen head-on,
// higher for the floor, which is mostly seen at a glancing angle.
export function gloss(color, roughness = .5, { metalness = 0, reflect = .06 * (1 - roughness), ...options } = {}) {
  const tone = new T.Color(color);
  const material = new T.MeshPhongMaterial({
    color: tone.clone().multiplyScalar(1 - .75 * metalness),
    specular: new T.Color().setScalar(.14 * (1 - roughness)).lerp(tone, metalness),
    shininess: Math.min(1000, 2 / roughness ** 4),
    envMap: probes[live].renderTarget.texture,
    combine: metalness ? T.MixOperation : T.AddOperation,
    reflectivity: metalness ? .3 * metalness : reflect,
    ...options,
  });
  glossy.push(material);
  return material;
}
export function captureReflections(renderer, scene, position) {
  const probe = probes[live ^= 1];
  probe.position.copy(position);
  probe.update(renderer, scene);
  for (const material of glossy) material.envMap = probe.renderTarget.texture;
}

export function canvasTexture(w, h, draw, repeat) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  if (draw) draw(canvas.getContext("2d"), w, h);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  if (repeat) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
}
// Height maps are data, not colour.
export function bumpTexture(w, h, draw, repeat) {
  const texture = canvasTexture(w, h, draw, repeat);
  texture.colorSpace = T.NoColorSpace;
  return texture;
}

// Blurred dark rectangle, for painting ambient occlusion and contact shadows into textures.
// Drawn as an offset shadow so it works without canvas filters.
export function shade(g, x, y, w, h, blur, alpha) {
  g.save();
  g.shadowColor = `rgba(0,0,0,${alpha})`;
  g.shadowBlur = blur;
  g.shadowOffsetX = 5000;
  g.fillRect(x - 5000, y, w, h);
  g.restore();
}

export function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export function unlit(parent, geometry, material, x, y, z) {
  const mesh = put(parent, geometry, material, x, y, z);
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}
export const box = (parent, w, h, d, material, x, y, z, radius = 0) =>
  put(parent, radius ? new RoundedBoxGeometry(w, h, d, 3, radius) : new T.BoxGeometry(w, h, d), material, x, y, z);
export const tube = (parent, r, h, material, x, y, z, top = r) => put(parent, new T.CylinderGeometry(top, r, h, 28), material, x, y, z);
export const ball = (parent, r, material, x, y, z) => put(parent, new T.SphereGeometry(r, 24, 16), material, x, y, z);

// Capsule between two points; `end` gives a tapered limb with a different radius at `to`.
export function limb(parent, from, to, r, material, end = r) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to), length = a.distanceTo(b);
  const shape = end === r ? new T.CapsuleGeometry(r, length, 6, 16) : new T.CylinderGeometry(end, r, length, 16);
  const mesh = put(parent, shape, material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  if (end !== r) {
    ball(parent, r, material, ...from);
    ball(parent, end, material, ...to);
  }
  return mesh;
}
// One-sided, so walls and wall decor never block the view into the room from outside.
export function plane(parent, w, h, material, x, y, z, ry = 0) {
  const mesh = put(parent, new T.PlaneGeometry(w, h), material, x, y, z);
  mesh.rotation.y = ry;
  return mesh;
}
export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

// Soft additive glow on a surface: the bloom a real lens shows around a light source.
const halo = canvasTexture(128, 128, g => {
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, "#ffffff");
  fade.addColorStop(.3, "#ffffff70");
  fade.addColorStop(1, "#ffffff00");
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
});
export function wash(parent, w, h, x, y, z, color = 0xffffff) {
  const material = new T.MeshBasicMaterial({ map: halo, color, opacity: 0, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const mesh = unlit(parent, new T.PlaneGeometry(w, h), material, x, y, z);
  mesh.userData.keep = true;
  return mesh;
}

// Every camera redraws the whole room, so meshes that share a material and move together are
// merged into one draw call. Groups flagged `animated` keep their own transform, and meshes
// flagged `keep` are left alone.
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const batches = new Map();
  root.traverse(mesh => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.userData.keep || Array.isArray(mesh.material)) return;
    let owner = mesh.parent;
    while (owner !== root && !owner.userData.animated) owner = owner.parent;
    const key = [owner.uuid, mesh.material.uuid, mesh.castShadow, mesh.receiveShadow].join();
    if (!batches.has(key)) batches.set(key, { owner, meshes: [] });
    batches.get(key).meshes.push(mesh);
  });
  const toOwner = new T.Matrix4();
  for (const { owner, meshes } of batches.values()) {
    if (meshes.length < 2) continue;
    toOwner.copy(owner.matrixWorld).invert();
    // Capsules are non-indexed, so everything is merged non-indexed.
    const parts = meshes.map(({ geometry, matrixWorld }) =>
      (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(new T.Matrix4().multiplyMatrices(toOwner, matrixWorld)));
    const merged = new T.Mesh(mergeGeometries(parts), meshes[0].material);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    for (const mesh of meshes) mesh.removeFromParent();
    owner.add(merged);
  }
}
