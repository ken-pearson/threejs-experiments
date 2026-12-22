import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Room interior in metres: x across, y up, z from the back wall (-) to the desk wall (+).
const W = 4.6, D = 3.8, H = 2.7, X = W / 2, Z = D / 2, pi = Math.PI;
const WARM = new T.Color(0xffb16e), NEUTRAL = new T.Color(0xfff1e0), COOL = new T.Color(0xd6e4ff);

// Seeded so the room is identical on every load, which keeps test captures repeatable.
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// Lambert shading keeps several 720p feeds affordable on integrated graphics.
const mat = (color, map = null) => new T.MeshLambertMaterial({ color, map });
const lamp = () => new T.MeshLambertMaterial({ color: 0x0c0c10, emissive: 0xffffff, emissiveIntensity: 0 });

function canvasTexture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  if (draw) draw(canvas.getContext("2d"), w, h);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function unlit(parent, geometry, material, x, y, z) {
  const mesh = put(parent, geometry, material, x, y, z);
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}
const box = (parent, w, h, d, material, x, y, z, radius = 0) =>
  put(parent, radius ? new RoundedBoxGeometry(w, h, d, 3, radius) : new T.BoxGeometry(w, h, d), material, x, y, z);
const tube = (parent, r, h, material, x, y, z) => put(parent, new T.CylinderGeometry(r, r, h, 24), material, x, y, z);
const ball = (parent, r, material, x, y, z) => put(parent, new T.SphereGeometry(r, 24, 16), material, x, y, z);
function limb(parent, from, to, r, material) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to);
  const mesh = put(parent, new T.CapsuleGeometry(r, a.distanceTo(b), 6, 14), material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
  return mesh;
}
// Walls are one-sided so the room view can look in from outside.
function plane(parent, w, h, material, x, y, z, ry = 0) {
  const mesh = put(parent, new T.PlaneGeometry(w, h), material, x, y, z);
  mesh.rotation.y = ry;
  return mesh;
}
function group(parent, x, y, z, ry = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  return g;
}

// Every camera redraws the whole room, so static meshes sharing a material are merged
// into one draw call each. Anything under `animated` keeps its own transform.
function mergeStatic(scene, animated) {
  scene.updateMatrixWorld(true);
  const batches = new Map();
  scene.traverse(mesh => {
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    for (let node = mesh; node; node = node.parent) if (node === animated) return;
    const key = `${mesh.material.uuid}/${mesh.castShadow}/${mesh.receiveShadow}`;
    batches.set(key, [...batches.get(key) ?? [], mesh]);
  });
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    // Capsules are non-indexed, so everything is merged non-indexed.
    const parts = meshes.map(({ geometry, matrixWorld }) =>
      (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(matrixWorld));
    const merged = new T.Mesh(mergeGeometries(parts), meshes[0].material);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    for (const mesh of meshes) mesh.removeFromParent();
    scene.add(merged);
  }
}

function drawGame(g, w, h, t) {
  const sky = g.createLinearGradient(0, 0, 0, h * .56);
  sky.addColorStop(0, "#1a0b3d");
  sky.addColorStop(1, "#ff5f9e");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#ffd166";
  g.beginPath();
  g.arc(w / 2, h * .5, h * .2, 0, 2 * pi);
  g.fill();
  g.fillStyle = "#12072b";
  g.fillRect(0, h * .56, w, h);
  g.strokeStyle = "#39e6ff";
  g.lineWidth = 2;
  g.beginPath();
  for (let i = -12; i <= 12; i++) {
    g.moveTo(w / 2 + i * 14, h * .56);
    g.lineTo(w / 2 + i * 120, h);
  }
  for (let i = 0; i < 10; i++) {
    const k = (i + t * 1.5) % 10 / 10, y = h * (.56 + .44 * k * k);
    g.moveTo(0, y);
    g.lineTo(w, y);
  }
  g.stroke();
  g.fillStyle = "#fff";
  g.font = "bold 22px system-ui, sans-serif";
  g.fillText(`${Math.round(212 + 20 * Math.sin(t))} km/h`, 20, h - 18);
  g.fillText("LAP 2/3", w - 112, 32);
}

const CHAT = [["pixelfox", "#ff7a90", "that shot was clean"], ["nova_", "#7cc4ff", "gg"], ["mossy", "#8bd450", "what lens is that?"],
  ["quill", "#ffc145", "LET'S GO"], ["byte_me", "#c77dff", "lighting looks great"], ["tako", "#3fd6c0", "first time here, hi!"],
  ["juno", "#ff9f5a", "clip it"], ["ember", "#f6f5ff", "audio is perfect now"]];
const BARS = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
const pad = (n, length = 2) => String(n).padStart(length, "0");

// The wall-clock readout and colour bars double as latency and colour references.
function drawDashboard(g, w, h, t) {
  g.fillStyle = "#14151d";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#ff4d5e";
  g.beginPath();
  g.arc(30, 34, 9, 0, 2 * pi);
  g.fill();
  g.fillStyle = "#fff";
  g.font = "bold 24px system-ui, sans-serif";
  g.fillText("LIVE", 48, 43);
  const now = new Date();
  g.font = "bold 58px monospace";
  g.fillText(`${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${pad(now.getMilliseconds(), 3)}`, 22, 118);
  BARS.forEach((color, i) => {
    g.fillStyle = color;
    g.fillRect(22 + i * (w - 44) / 7, 142, (w - 44) / 7 + 1, 46);
  });
  g.font = "18px system-ui, sans-serif";
  const first = Math.floor(t / 1.6);
  for (let i = 0; i < 5; i++) {
    const [user, color, text] = CHAT[(first + i) % CHAT.length], y = 226 + i * 27;
    g.fillStyle = color;
    g.fillText(user, 22, y);
    g.fillStyle = "#c0c1d6";
    g.fillText(text, 30 + g.measureText(user).width, y);
  }
}

export function buildRoom() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b0d14);
  const focus = new T.Vector3(0, 1.29, .84);
  const screens = [];

  // ---- Shell ----
  const wood = canvasTexture(512, 512, g => {
    g.fillStyle = "#3d2a1c";
    g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      for (let x = -(row % 2) * 128; x < 512; x += 256) {
        g.fillStyle = `hsl(${27 + random() * 7} ${30 + random() * 12}% ${50 + random() * 10}%)`;
        g.fillRect(x + 1, row * 64 + 1, 254, 62);
      }
    }
    g.strokeStyle = "#0000000f";
    for (let i = 0; i < 400; i++) {
      const x = random() * 512, y = random() * 512;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 40 + random() * 120, y);
      g.stroke();
    }
  });
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  wood.repeat.set(3, 2.5);
  put(scene, new T.PlaneGeometry(W, D), mat(0xffffff, wood)).rotation.x = -pi / 2;
  put(scene, new T.PlaneGeometry(W, D), mat(0xf2f2ef), 0, H, 0).rotation.x = pi / 2;

  const paint = mat(0xd4d7de), trim = mat(0xf4f4f0), dark = mat(0x17181d);
  plane(scene, W, H, mat(0x474c63), 0, H / 2, -Z);
  plane(scene, W, H, paint, 0, H / 2, Z, pi);
  plane(scene, D, H, paint, X, H / 2, 0, -pi / 2);

  // Left wall, built around the window opening so daylight really enters through it.
  const wz = .5, ww = 1.5, wy = 1.55, wh = 1.2;
  plane(scene, D, wy - wh / 2, paint, -X, (wy - wh / 2) / 2, 0, pi / 2);
  plane(scene, D, H - wy - wh / 2, paint, -X, (H + wy + wh / 2) / 2, 0, pi / 2);
  plane(scene, wz - ww / 2 + Z, wh, paint, -X, wy, (wz - ww / 2 - Z) / 2, pi / 2);
  plane(scene, Z - wz - ww / 2, wh, paint, -X, wy, (wz + ww / 2 + Z) / 2, pi / 2);
  for (const s of [-1, 1]) {
    box(scene, .1, .05, ww + .1, trim, -X, wy + s * wh / 2, wz);
    box(scene, .1, wh, .05, trim, -X, wy, wz + s * ww / 2);
  }
  box(scene, .04, wh, .03, trim, -X, wy, wz);
  box(scene, .04, .03, ww, trim, -X, wy, wz);
  box(scene, .16, .03, ww + .16, trim, -X + .05, wy - wh / 2 - .02, wz);
  const skyMaterial = new T.MeshBasicMaterial({
    map: canvasTexture(512, 256, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#5aa6e8");
      sky.addColorStop(.75, "#d5e9f8");
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#ffffffa0";
      for (let i = 0; i < 26; i++) {
        g.beginPath();
        g.ellipse(random() * w, 30 + random() * 90, 20 + random() * 50, 6 + random() * 9, 0, 0, 2 * pi);
        g.fill();
      }
      for (let x = 0; x < w;) {
        const bw = 14 + random() * 26, bh = 30 + random() * 75;
        g.fillStyle = `hsl(215 18% ${60 + random() * 16}%)`;
        g.fillRect(x, h - bh, bw, bh);
        x += bw + 2;
      }
    }),
  });
  unlit(scene, new T.PlaneGeometry(10, 6), skyMaterial, -X - 1.2, 1.8, wz).rotation.y = pi / 2;

  // Decor on the two see-through walls is flat and one-sided so it never blocks the room view.
  plane(scene, .95, 2.08, mat(0x9a9da6), 1.65, 1.04, Z - .004, pi);
  plane(scene, .85, 2.03, trim, 1.65, 1.015, Z - .008, pi);

  const foam = [mat(0x25272f), mat(0x30333d)];
  for (let i = 0; i < 9; i++) plane(scene, .28, .28, foam[i % 2], X - .008, 1.25 + .31 * Math.floor(i / 3), 1.05 + .31 * (i % 3), -pi / 2);

  [[-.3, 300], [-1, 20]].forEach(([z, hue]) => {
    plane(scene, .47, .64, dark, X - .006, 1.55, z, -pi / 2);
    plane(scene, .42, .59, mat(0xffffff, canvasTexture(256, 352, (g, w, h) => {
      const fill = g.createLinearGradient(0, 0, w, h);
      fill.addColorStop(0, `hsl(${hue} 70% 55%)`);
      fill.addColorStop(1, `hsl(${hue + 70} 70% 30%)`);
      g.fillStyle = fill;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `hsl(${hue + i * 25} 80% ${45 + i * 6}% / .7)`;
        g.beginPath();
        g.arc(random() * w, random() * h, 20 + random() * 60, 0, 2 * pi);
        g.fill();
      }
    })), X - .012, 1.55, z, -pi / 2);
  });

  const rug = put(scene, new T.PlaneGeometry(2.3, 1.5), mat(0xffffff, canvasTexture(256, 168, (g, w, h) => {
    g.fillStyle = "#39405a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9c2b2";
    g.lineWidth = 4;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeRect(24, 24, w - 48, h - 48);
  })), 0, .004, -.25);
  rug.rotation.x = -pi / 2;
  rug.castShadow = false;

  // ---- Desk and setup ----
  const oak = mat(0xb98d5f);
  box(scene, 1.8, .04, .75, oak, 0, .74, 1.5, .012);
  for (const s of [-1, 1]) box(scene, .05, .72, .65, dark, s * .84, .36, 1.5);
  box(scene, .95, .006, .42, mat(0x1b1d26), -.05, .763, 1.36);

  const keys = canvasTexture(256, 88, (g, w, h) => {
    g.fillStyle = "#101116";
    g.fillRect(0, 0, w, h);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 14; col++) {
        g.fillStyle = `hsl(${col * 24 + row * 12} 90% 62%)`;
        g.fillRect(6 + col * 17.6, 6 + row * 15.6, 14, 12);
      }
    }
  });
  box(scene, .36, .022, .125, [dark, dark, new T.MeshBasicMaterial({ map: keys }), dark, dark, dark], .1, .777, 1.36);
  ball(scene, 1, trim, -.3, .778, 1.39).scale.set(.03, .018, .05);

  const deck = canvasTexture(128, 80, (g, w, h) => {
    g.fillStyle = "#101116";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 15; i++) {
      g.fillStyle = `hsl(${i * 47} 80% 60%)`;
      g.fillRect(6 + (i % 5) * 24, 6 + Math.floor(i / 5) * 24, 20, 20);
    }
  });
  box(scene, .12, .03, .085, [dark, dark, new T.MeshBasicMaterial({ map: deck }), dark, dark, dark], .47, .78, 1.3).rotation.x = -.25;
  tube(scene, .04, .09, mat(0xe2495b), -.6, .805, 1.22);

  function monitor(x, z, ry, w, h, draw) {
    const stand = group(scene, x, .76, z, ry);
    box(stand, .24, .015, .17, dark, 0, .008, .04);
    box(stand, .045, .3, .03, dark, 0, .15, .05);
    box(stand, w + .02, h + .02, .028, dark, 0, .12 + h / 2, 0, .008);
    const texture = canvasTexture(640, 360);
    unlit(stand, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture }), 0, .12 + h / 2, -.0155).rotation.y = pi;
    screens.push({ texture, draw, context: texture.image.getContext("2d") });
  }
  monitor(0, 1.72, 0, .62, .35, drawGame);
  monitor(-.68, 1.6, -.5, .55, .31, drawDashboard);

  const rgbMaterial = lamp();
  box(scene, .21, .45, .44, dark, .74, .985, 1.6, .01);
  for (const y of [.86, .985, 1.11]) put(scene, new T.TorusGeometry(.05, .008, 8, 24), rgbMaterial, .74, y, 1.378);
  put(scene, new T.TorusGeometry(.06, .008, 8, 24), rgbMaterial, .632, 1.06, 1.64).rotation.y = pi / 2;
  unlit(scene, new T.BoxGeometry(W - .2, .02, .02), rgbMaterial, 0, H - .06, -Z + .03);

  // Microphone on a boom arm.
  box(scene, .05, .04, .06, dark, -.86, .775, 1.3);
  limb(scene, [-.86, .78, 1.3], [-.8, 1.4, 1.2], .012, dark);
  limb(scene, [-.8, 1.4, 1.2], [-.22, 1.25, 1.08], .012, dark);
  limb(scene, [-.22, 1.25, 1.08], [-.14, 1.215, 1.02], .03, dark);
  ball(scene, .037, mat(0x2a2c34), -.125, 1.208, 1.01);

  // Key and fill panels on desk poles.
  function panel(x, y, z, poleX, w, h) {
    limb(scene, [poleX, .76, 1.85], [poleX, y, 1.85], .012, dark);
    limb(scene, [poleX, y, 1.85], [x, y, z], .01, dark);
    const mount = group(scene, x, y, z);
    mount.lookAt(focus);
    box(mount, w + .03, h + .03, .03, dark, 0, 0, 0, .01);
    const face = lamp();
    unlit(mount, new T.PlaneGeometry(w, h), face, 0, 0, .016);
    return face;
  }
  const keyFace = panel(-.72, 1.85, 1.7, -.86, .34, .24);
  const fillFace = panel(.82, 1.62, 1.74, .87, .22, .16);

  // ---- Chair ----
  const accent = mat(0xe2495b);
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * pi / 5;
    box(scene, .28, .03, .05, dark, .15 * Math.cos(a), .075, .82 + .15 * Math.sin(a)).rotation.y = -a;
    ball(scene, .03, dark, .29 * Math.cos(a), .03, .82 + .29 * Math.sin(a));
  }
  tube(scene, .03, .32, dark, 0, .24, .82);
  box(scene, .52, .1, .5, dark, 0, .45, .82, .04);
  const back = group(scene, 0, .5, .56);
  back.rotation.x = -.1;
  box(back, .5, .8, .09, dark, 0, .43, 0, .04);
  box(back, .26, .12, .06, accent, 0, .72, .05, .025);
  for (const s of [-1, 1]) {
    box(back, .05, .72, .11, accent, s * .25, .43, .01, .02);
    box(scene, .03, .2, .03, dark, s * .31, .56, .86);
    box(scene, .07, .03, .28, dark, s * .31, .67, .86, .012);
  }

  // ---- Streamer ----
  const hoodie = mat(0x6d5bd0), skin = mat(0xdfa27c), hair = mat(0x33241e), pants = mat(0x2b2e3b);
  for (const s of [-1, 1]) {
    limb(scene, [s * .1, .58, .8], [s * .13, .58, 1.2], .075, pants);
    limb(scene, [s * .13, .56, 1.2], [s * .13, .13, 1.17], .06, pants);
    box(scene, .1, .07, .25, trim, s * .13, .04, 1.22, .03);
  }
  const torso = group(scene, 0, .59, .78);
  limb(torso, [0, 0, 0], [0, .38, .05], .155, hoodie);
  tube(torso, .045, .1, skin, 0, .57, .05);
  [[-.3, .22, .56], [.14, .22, .55]].forEach((hand, i) => {
    const s = i ? 1 : -1;
    limb(torso, [s * .2, .4, .05], [s * .28, .22, .22], .052, hoodie);
    limb(torso, [s * .28, .22, .22], hand, .042, hoodie);
    ball(torso, .045, skin, ...hand);
  });
  const head = group(torso, 0, .6, .05);
  ball(head, .11, skin, 0, .1, .01).scale.y = 1.08;
  put(head, new T.SphereGeometry(.117, 24, 12, 0, 2 * pi, 0, pi / 2), hair, 0, .112, 0).rotation.x = -.4;
  put(head, new T.TorusGeometry(.127, .011, 8, 24, pi), dark, 0, .105, .005);
  ball(head, .013, skin, 0, .09, .118);
  put(head, new T.TorusGeometry(.022, .0045, 6, 14, pi), mat(0x8a3b3b), 0, .068, .108).rotation.z = pi;
  const eyes = [-1, 1].map(s => {
    tube(head, .048, .04, dark, s * .118, .1, .01).rotation.z = pi / 2;
    box(head, .036, .007, .01, hair, s * .04, .148, .108);
    const eye = ball(head, .013, dark, s * .04, .115, .108);
    eye.scale.z = .5;
    return eye;
  });

  // ---- Back of the room ----
  const fabric = mat(0x5b6178), cushion = mat(0x6d7490);
  box(scene, 1.6, .36, .8, fabric, -.6, .25, -1.45, .05);
  box(scene, 1.6, .5, .2, fabric, -.6, .62, -1.75, .06);
  for (const s of [-1, 1]) {
    box(scene, .2, .52, .8, fabric, -.6 + s * .9, .4, -1.45, .06);
    box(scene, .76, .12, .58, cushion, -.6 + s * .39, .47, -1.37, .04);
  }
  box(scene, .32, .3, .1, accent, -1.15, .67, -1.55, .04).rotation.set(-.3, .2, .1);
  box(scene, .32, .3, .1, mat(0xffc145), -.08, .67, -1.55, .04).rotation.set(-.3, -.2, -.1);

  const neonMaterial = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: canvasTexture(512, 160, (g, w, h) => {
      g.font = "italic 900 92px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      g.shadowColor = "#ff3d9a";
      g.shadowBlur = 26;
      g.strokeStyle = "#ff7dbb";
      g.lineWidth = 7;
      for (let i = 0; i < 3; i++) g.strokeText("GAME ON", w / 2, h / 2);
      g.shadowBlur = 0;
      g.strokeStyle = "#fff";
      g.lineWidth = 2.5;
      g.strokeText("GAME ON", w / 2, h / 2);
    }),
  });
  unlit(scene, new T.PlaneGeometry(1.15, .36), neonMaterial, -.6, 1.8, -Z + .02);

  const hexShape = new T.CylinderGeometry(.125, .125, .02, 6).rotateX(pi / 2);
  const hexes = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [-1, 2], [0, 2], [2, -1], [1, -1]].map(([q, r]) =>
    unlit(scene, hexShape, lamp(), .62 + .234 * (q + r / 2), 1.5 + .2025 * r, -Z + .012));

  const shelf = group(scene, 1.72, 0, -Z + .19);
  for (const x of [-.385, 0, .385]) box(shelf, .03, 1.5, .36, trim, x, .75, 0);
  for (let i = 0; i < 5; i++) box(shelf, .8, .03, .36, trim, 0, .015 + i * .3675, 0);
  const cell = (col, row) => group(shelf, (col - .5) * .385, .03 + row * .3675, 0);
  const leaf = mat(0x4f9a5b);
  for (const [col, hue] of [[0, 0x8f96ad], [1, 0xe2495b]]) box(cell(col, 0), .3, .27, .3, mat(hue), 0, .135, 0, .03);
  const gameBox = cell(0, 1);
  box(gameBox, .26, .06, .2, mat(0xe8e8ec), 0, .03, 0, .015);
  ball(gameBox, .012, accent, .09, .065, .05);
  const stack = cell(1, 1);
  [0x3f6fd8, 0xffc145, 0x3fd6c0].forEach((hue, i) => box(stack, .24 - i * .02, .035, .17, mat(hue), 0, .018 + i * .036, 0));
  ball(stack, .045, mat(0xf2f2f2), .02, .153, 0);
  const books = cell(0, 2);
  for (let i = 0, x = -.14; i < 7; i++) {
    const w = .028 + random() * .016, h = .2 + random() * .08;
    box(books, w, h, .16, mat(new T.Color().setHSL(random(), .55, .5)), x + w / 2, h / 2, 0);
    x += w + .003;
  }
  const figure = cell(1, 2);
  limb(figure, [0, .06, 0], [0, .12, 0], .05, mat(0x3fd6c0));
  ball(figure, .055, mat(0xffe0c2), 0, .22, 0);
  const pot = cell(0, 3);
  tube(pot, .06, .1, trim, 0, .05, 0);
  for (let i = 0; i < 5; i++) ball(pot, .05, leaf, .06 * Math.cos(i * 1.9), .15 + .03 * (i % 2), .06 * Math.sin(i * 1.9));
  const trophy = cell(1, 3);
  const gold = mat(0xe8b23a);
  box(trophy, .1, .03, .1, dark, 0, .015, 0);
  tube(trophy, .012, .1, gold, 0, .08, 0);
  ball(trophy, .055, gold, 0, .17, 0).scale.y = 1.2;

  const plant = group(scene, -1.95, 0, -1.5);
  tube(plant, .16, .34, trim, 0, .17, 0);
  tube(plant, .02, .5, mat(0x5c4634), 0, .55, 0);
  const frond = new T.SphereGeometry(1, 12, 8).scale(.075, .32, .02).translate(0, .32, 0);
  for (let i = 0; i < 10; i++) {
    const pivot = group(plant, 0, .62 + .03 * (i % 3), 0, i * 2.4);
    put(pivot, frond, leaf).rotation.z = .35 + .5 * random();
  }

  const ceilingLamp = lamp();
  unlit(scene, new T.CylinderGeometry(.22, .22, .04, 32), ceilingLamp, 0, H - .02, 0);

  // ---- Lights ----
  const ambient = new T.HemisphereLight(0xffffff, 0x8a7f78, 0);
  const ceiling = new T.PointLight(0xfff1dd, 0, 0, 2);
  ceiling.position.set(0, H - .3, 0);
  const sun = new T.DirectionalLight(0xfff3e0, 0);
  // Low enough that light through the window reaches the streamer, not just the floor.
  sun.position.set(-6.6, 3, 1.2);
  sun.target.position.set(.4, .9, .5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: 1, far: 16 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .02;
  const key = new T.SpotLight(0xffffff, 0, 7, .75, .7, 2);
  key.position.set(-.72, 1.85, 1.7);
  key.target.position.copy(focus);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -.0005;
  const fill = new T.SpotLight(NEUTRAL, 0, 7, .9, .8, 2);
  fill.position.set(.82, 1.62, 1.74);
  fill.target.position.copy(focus);
  const backGlow = new T.PointLight(0xffffff, 0, 5, 2);
  backGlow.position.set(.3, 2.1, -1.45);
  const screenGlow = new T.PointLight(0xa9c2ff, .9, 2.2, 2);
  screenGlow.position.set(-.15, 1.1, 1.4);
  scene.add(ambient, ceiling, sun, sun.target, key, key.target, fill, fill.target, backGlow, screenGlow);
  mergeStatic(scene, torso);

  const rgb = new T.Color();
  function setLights(s) {
    ambient.intensity = .08 + 1.1 * s.room + 1.4 * s.day;
    ceiling.intensity = 7 * s.room;
    ceilingLamp.emissiveIntensity = 3 * s.room;
    sun.intensity = 4.5 * s.day;
    skyMaterial.color.setRGB(.02 + 1.3 * s.day, .03 + 1.3 * s.day, .07 + 1.3 * s.day);

    if (s.warmth < 5000) key.color.lerpColors(WARM, NEUTRAL, (s.warmth - 2700) / 2300);
    else key.color.lerpColors(NEUTRAL, COOL, (s.warmth - 5000) / 1500);
    key.intensity = 6 * s.key;
    keyFace.emissive.copy(key.color);
    keyFace.emissiveIntensity = 4 * s.key;
    fill.intensity = 3.5 * s.fill;
    fillFace.emissiveIntensity = 4 * s.fill;

    rgb.set(s.color);
    backGlow.color.copy(rgb);
    backGlow.intensity = 6 * s.rgb;
    rgbMaterial.emissive.copy(rgb);
    rgbMaterial.emissiveIntensity = 3 * s.rgb;
    for (const hex of hexes) hex.material.emissiveIntensity = 2.5 * s.rgb;
    neonMaterial.color.setScalar(.06 + 1.4 * s.rgb);
  }

  let screensDrawn = 0;
  function update(t) {
    head.rotation.set(.05 * Math.sin(t * .8), .2 * Math.sin(t * .5) + .06 * Math.sin(t * 1.3), .02 * Math.sin(t * .7));
    torso.rotation.set(.015 * Math.sin(t * .45), 0, .012 * Math.sin(t * .6));
    for (const eye of eyes) eye.scale.y = t % 4.2 < .13 ? .15 : 1.25;
    hexes.forEach((hex, i) =>
      hex.material.emissive.copy(rgb).offsetHSL(.06 * Math.sin(i * 2.4), 0, .1 * Math.sin(t * .9 + i * 1.7)));
    if (t - screensDrawn < 1 / 31) return;
    screensDrawn = t;
    for (const screen of screens) {
      screen.draw(screen.context, 640, 360, t);
      screen.texture.needsUpdate = true;
    }
  }

  return { scene, focus, setLights, update };
}
