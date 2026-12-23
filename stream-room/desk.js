import * as T from "three";
import { pi, random, matte, gloss, lamp, canvasTexture, put, unlit, box, tube, ball, limb, group } from "./kit.js";

const pad = (n, length = 2) => String(n).padStart(length, "0");
const CHAT = [["pixelfox", "#ff7a90", "that shot was clean"], ["nova_", "#7cc4ff", "gg"], ["mossy", "#8bd450", "what lens is that?"],
  ["quill", "#ffc145", "LET'S GO"], ["byte_me", "#c77dff", "lighting looks great"], ["tako", "#3fd6c0", "first time here, hi!"],
  ["juno", "#ff9f5a", "clip it"], ["ember", "#f6f5ff", "audio is perfect now"]];
const BARS = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];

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

// Horizontal textured rectangle, used for surfaces that carry artwork or a display.
function flat(parent, w, d, material, x, y, z) {
  return put(parent, new T.PlaneGeometry(w, d).rotateX(-pi / 2), material, x, y, z);
}
function cable(parent, points, material) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  return put(parent, new T.TubeGeometry(path, 32, .0022, 6), material);
}

// Small drift of the mouse, shared with the hand that holds it.
export const mouseDrift = t => [.012 * Math.sin(t * 1.7) + .006 * Math.sin(t * 4.1), .009 * Math.sin(t * 2.3)];

export function buildDesk(scene, { focus, rgbMaterial }) {
  const dark = matte(0x17181d), plastic = gloss(0x16171b, .55), metal = gloss(0x2b2d33, .4, { metalness: .7 });
  const screens = [];

  // ---- Desk ----
  const grain = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = "#b08a5e";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = `hsl(${26 + random() * 8} ${35 + random() * 15}% ${38 + random() * 30}% / .16)`;
      g.lineWidth = .5 + random() * 1.5;
      const y = random() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * .3, y + random() * 8 - 4, w * .6, y + random() * 8 - 4, w, y + random() * 6 - 3);
      g.stroke();
    }
  });
  box(scene, 1.8, .03, .75, matte(0xffffff, { map: grain }), 0, .745, 1.5, .01);
  for (const s of [-1, 1]) {
    box(scene, .07, .7, .07, metal, s * .78, .38, 1.55);
    box(scene, .08, .03, .68, metal, s * .78, .015, 1.5, .01);
  }
  box(scene, 1.5, .05, .03, metal, 0, .7, 1.72);

  flat(scene, .92, .42, matte(0xffffff, {
    map: canvasTexture(512, 234, (g, w, h) => {
      const fill = g.createLinearGradient(0, 0, w, h);
      fill.addColorStop(0, "#15172a");
      fill.addColorStop(1, "#241634");
      g.fillStyle = fill;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#ffffff12";
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.ellipse(w * .68, h * .4, 30 + i * 26, 18 + i * 17, .3, 0, 2 * pi);
        g.stroke();
      }
    }),
  }), -.05, .7625, 1.34).castShadow = false;

  // ---- Keyboard: individual keycaps over a backlight ----
  box(scene, .325, .016, .136, plastic, .1, .771, 1.36, .006);
  unlit(scene, new T.PlaneGeometry(.31, .125).rotateX(-pi / 2), new T.MeshBasicMaterial({
    map: canvasTexture(64, 8, (g, w, h) => {
      const fill = g.createLinearGradient(0, 0, w, 0);
      ["#ff3d6e", "#ff9a3d", "#f5e63d", "#3dff8a", "#3dc8ff", "#7d5bff", "#ff3dd4"].forEach((c, i) => fill.addColorStop(i / 6, c));
      g.fillStyle = fill;
      g.fillRect(0, 0, w, h);
    }),
  }), .1, .7795, 1.36);
  const u = .0205, cap = u - .0024;
  const rows = [
    [1, -.5, 1, 1, 1, 1, -.25, 1, 1, 1, 1, -.25, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
    [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75, 1],
    [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1],
  ];
  const keys = new T.InstancedMesh(new T.BoxGeometry(cap, .0075, cap), gloss(0xffffff, .55), 77);
  const place = new T.Object3D(), ink = new T.Color();
  let count = 0;
  rows.forEach((row, r) => {
    let offset = 0, index = 0;
    for (const width of row) {
      const w = Math.abs(width);
      if (width > 0) {
        place.position.set(.25375 - (offset + w / 2) * u, .7835, 1.4215 - (r + .5) * u);
        place.scale.set((w * u - .0024) / cap, 1, 1);
        place.updateMatrix();
        keys.setMatrixAt(count, place.matrix);
        // Esc, WASD and Enter get light caps, like a typical gaming set.
        const accent = (r === 0 && index === 0) || (r === 2 && index === 2) || (r === 3 && (index > 0 && index < 4 || index === 12));
        keys.setColorAt(count++, ink.set(accent ? 0xe6e6ec : 0x1c1d23));
        index++;
      }
      offset += w;
    }
  });
  keys.receiveShadow = true;
  scene.add(keys);
  cable(scene, [[.1, .768, 1.43], [.12, .764, 1.52], [.05, .764, 1.68], [.1, .764, 1.86]], dark);

  // ---- Mouse ----
  const mouse = group(scene, -.3, .7645, 1.36);
  mouse.userData.animated = true;
  ball(mouse, 1, plastic, 0, .011, 0).scale.set(.031, .021, .058);
  tube(mouse, .0065, .007, matte(0x3a3c44), 0, .0285, .03).rotation.z = pi / 2;
  cable(scene, [[-.3, .775, 1.415], [-.31, .766, 1.55], [-.24, .764, 1.7], [-.3, .764, 1.86]], dark);

  // ---- Monitors ----
  function monitor(x, z, ry, w, h, draw) {
    const stand = group(scene, x, .76, z, ry), centre = .13 + h / 2;
    for (const s of [-1, 1]) box(stand, .03, .012, .26, metal, s * .075, .006, .06).rotation.y = -s * .45;
    box(stand, .05, centre, .02, metal, 0, centre / 2, .075);
    box(stand, .1, .1, .04, dark, 0, centre, .05, .01);
    box(stand, w * .62, h * .62, .03, dark, 0, centre, .02, .012);
    box(stand, w + .012, h + .022, .012, plastic, 0, centre - .005, 0, .004);
    const texture = canvasTexture(640, 360);
    unlit(stand, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture }), 0, centre, -.0065).rotation.y = pi;
    screens.push({ texture, draw, context: texture.image.getContext("2d") });
    return stand;
  }
  const main = monitor(0, 1.72, 0, .62, .35, drawGame);
  monitor(-.68, 1.6, -.5, .55, .31, drawDashboard);
  box(main, .09, .03, .032, plastic, 0, .498, -.004, .01);
  tube(main, .011, .012, gloss(0x05060a, .1), 0, .498, -.022).rotation.x = pi / 2;

  // ---- PC with a glass side panel ----
  const pc = group(scene, .74, .76, 1.6);
  box(pc, .22, .09, .45, dark, 0, .045, 0);
  box(pc, .22, .012, .45, dark, 0, .454, 0);
  box(pc, .01, .46, .45, dark, .105, .23, 0);
  box(pc, .22, .46, .01, dark, 0, .23, .22);
  box(pc, .22, .46, .012, dark, 0, .23, -.219);
  box(pc, .004, .34, .3, matte(0x10221c), .098, .27, .02);
  box(pc, .1, .045, .27, plastic, .04, .2, 0, .008);
  unlit(pc, new T.BoxGeometry(.004, .008, .22), rgbMaterial, -.012, .2, 0);
  tube(pc, .045, .05, plastic, .06, .34, .05).rotation.z = pi / 2;
  put(pc, new T.TorusGeometry(.04, .006, 8, 24), rgbMaterial, .033, .34, .05).rotation.y = pi / 2;
  for (const z of [-.06, -.08]) unlit(pc, new T.BoxGeometry(.03, .1, .005), rgbMaterial, .08, .34, z);
  const glass = unlit(pc, new T.PlaneGeometry(.44, .36), gloss(0x0b0e16, .04, { transparent: true, opacity: .28 }), -.111, .275, 0);
  glass.rotation.y = -pi / 2;
  glass.userData.keep = true;
  // Lit fans: translucent blades that spin and take the RGB colour.
  const fanMaterial = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: canvasTexture(128, 128, g => {
      g.translate(64, 64);
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 9; i++) {
        g.rotate(2 * pi / 9);
        g.globalAlpha = .55;
        g.beginPath();
        g.moveTo(8, -3);
        g.quadraticCurveTo(40, -22, 58, -6);
        g.lineTo(54, 12);
        g.quadraticCurveTo(34, 2, 8, 6);
        g.fill();
      }
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(0, 0, 13, 0, 2 * pi);
      g.fill();
    }),
  });
  const fans = [.105, .23, .355].map(y => {
    put(pc, new T.TorusGeometry(.052, .006, 8, 28), rgbMaterial, 0, y, -.228);
    const fan = unlit(pc, new T.CircleGeometry(.05, 24), fanMaterial, 0, y, -.2265);
    fan.rotation.y = pi;
    fan.userData.keep = true;
    return fan;
  });

  // ---- Microphone on a boom arm ----
  box(scene, .05, .05, .06, metal, -.86, .775, 1.3);
  for (const o of [-.012, .012]) {
    limb(scene, [-.86, .8, 1.3 + o], [-.8, 1.38, 1.2 + o], .005, metal);
    limb(scene, [-.8, 1.38, 1.2 + o], [-.27, 1.22, 1.09 + o], .005, metal);
  }
  tube(scene, .016, .04, metal, -.8, 1.38, 1.2).rotation.x = pi / 2;
  tube(scene, .014, .04, metal, -.27, 1.22, 1.09).rotation.x = pi / 2;
  limb(scene, [-.27, 1.215, 1.09], [-.26, 1.185, 1.088], .006, metal);
  limb(scene, [-.262, 1.168, 1.088], [-.16, 1.172, 1.022], .027, plastic);
  limb(scene, [-.16, 1.172, 1.022], [-.122, 1.174, .998], .033, matte(0x2a2c33));

  // ---- Key and fill panels on desk poles ----
  function panel(x, y, z, poleX, w, h) {
    limb(scene, [poleX, .76, 1.85], [poleX, y, 1.85], .011, metal);
    limb(scene, [poleX, y, 1.85], [x, y, z], .009, metal);
    const mount = group(scene, x, y, z);
    mount.lookAt(focus);
    box(mount, w + .024, h + .024, .028, plastic, 0, 0, 0, .01);
    const face = lamp();
    unlit(mount, new T.PlaneGeometry(w, h), face, 0, 0, .0145);
    return face;
  }
  const keyFace = panel(-.72, 1.85, 1.7, -.86, .34, .24);
  const fillFace = panel(.82, 1.62, 1.74, .87, .22, .16);

  // ---- Things that end up on a real desk ----
  const deck = group(scene, .47, .762, 1.3);
  deck.rotation.x = -.3;
  box(deck, .118, .03, .084, plastic, 0, .015, 0, .006);
  unlit(deck, new T.PlaneGeometry(.104, .07).rotateX(-pi / 2), new T.MeshBasicMaterial({
    map: canvasTexture(128, 80, (g, w, h) => {
      g.fillStyle = "#0b0c10";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 15; i++) {
        g.fillStyle = `hsl(${i * 47} 75% 58%)`;
        g.beginPath();
        g.roundRect(6 + (i % 5) * 24, 6 + Math.floor(i / 5) * 24, 20, 20, 4);
        g.fill();
      }
    }),
  }), 0, .0305, 0);

  const ceramic = gloss(0xe9e4da, .3);
  tube(scene, .04, .095, ceramic, -.62, .8075, 1.2);
  put(scene, new T.TorusGeometry(.026, .007, 8, 20, pi), ceramic, -.66, .8075, 1.2).rotation.z = pi / 2;
  unlit(scene, new T.CircleGeometry(.034, 24).rotateX(-pi / 2), matte(0x2a1a12), -.62, .8555, 1.2);
  tube(scene, .028, .122, gloss(0x2f8f6b, .3, { metalness: .8 }), .57, .821, 1.5);
  tube(scene, .024, .004, gloss(0xc9ccd2, .3, { metalness: .9 }), .57, .884, 1.5);

  const phone = group(scene, .42, .762, 1.6);
  phone.rotation.set(-.3, .35, 0, "YXZ");
  box(phone, .05, .012, .06, metal, 0, .006, .03);
  box(phone, .074, .152, .009, plastic, 0, .09, 0, .004);
  unlit(phone, new T.PlaneGeometry(.066, .142), new T.MeshBasicMaterial({
    map: canvasTexture(66, 142, (g, w, h) => {
      const fill = g.createLinearGradient(0, 0, w, h);
      fill.addColorStop(0, "#27336b");
      fill.addColorStop(1, "#7a2f6f");
      g.fillStyle = fill;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#ffffffd0";
      g.font = "bold 20px system-ui, sans-serif";
      g.textAlign = "center";
      g.fillText("9:41", w / 2, 40);
    }),
  }), 0, .09, -.0048).rotation.y = pi;

  const notebook = group(scene, -.76, .762, 1.36, .25);
  box(notebook, .15, .012, .21, matte(0x2c4a6e), 0, .006, 0, .004);
  box(notebook, .142, .004, .2, matte(0xf1ede4), 0, .0125, 0);
  limb(notebook, [.03, .019, -.06], [.07, .019, .07], .0045, matte(0xd94f4f));

  const shell = gloss(0xe7e7ec, .45);
  const controller = group(scene, .7, .762, 1.27, -.4);
  box(controller, .15, .034, .07, shell, 0, .028, .01, .016);
  for (const s of [-1, 1]) {
    ball(controller, 1, shell, s * .062, .024, -.03).scale.set(.028, .024, .05);
    tube(controller, .011, .012, plastic, s * .035, .05, .005);
  }

  const succulent = group(scene, .49, .76, 1.79);
  tube(succulent, .035, .06, ceramic, 0, .03, 0, .045);
  const leaf = matte(0x5f9b6b);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = .012 + .003 * i;
    ball(succulent, 1, leaf, r * Math.cos(a), .075 - .002 * i, r * Math.sin(a)).scale.set(.016, .022, .016);
  }

  let screensDrawn = 0;
  function update(t) {
    const [dx, dz] = mouseDrift(t);
    mouse.position.set(-.3 + dx, .7645, 1.36 + dz);
    for (const fan of fans) fan.rotation.z = -t * 9;
    if (t - screensDrawn < 1 / 31) return;
    screensDrawn = t;
    for (const screen of screens) {
      screen.draw(screen.context, 640, 360, t);
      screen.texture.needsUpdate = true;
    }
  }

  return { update, keyFace, fillFace, fanMaterial };
}
