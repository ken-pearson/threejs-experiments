import * as T from "three";
import { pi, random, matte, gloss, lamp, canvasTexture, shade, put, unlit, box, tube, ball, limb, plane, group, wash, mergeStatic, captureReflections } from "./kit.js";
import { buildDesk } from "./desk.js";
import { buildStreamer } from "./streamer.js";

// Room interior in metres: x across, y up, z from the back wall (-) to the desk wall (+).
const W = 4.6, D = 3.8, H = 2.7, X = W / 2, Z = D / 2;
const WARM = new T.Color(0xffb16e), NEUTRAL = new T.Color(0xfff1e0), COOL = new T.Color(0xd6e4ff);
const ROOM_TINT = new T.Color(0xffe2c0), SKY_TINT = new T.Color(0xd3e4ff);

// White wall with ambient occlusion painted in: darker toward the floor, ceiling and corners.
// `extra` adds the soft shadows of furniture standing against the wall.
function wallTexture(w, h, extra) {
  return canvasTexture(Math.round(w * 128), Math.round(h * 128), (g, cw, ch) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = `rgba(0,0,0,${random() * .012})`;
      g.fillRect(random() * cw, random() * ch, 2 + random() * 4, 2 + random() * 4);
    }
    const edge = (x0, y0, x1, y1, alpha) => {
      const fade = g.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, `rgba(0,0,0,${alpha})`);
      fade.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = fade;
      g.fillRect(0, 0, cw, ch);
    };
    edge(0, ch, 0, ch - 64, .4);
    edge(0, 0, 0, 52, .3);
    edge(0, 0, 60, 0, .3);
    edge(cw, 0, cw - 60, 0, .3);
    extra?.(g, cw, ch);
  });
}

function floorMaterial() {
  const size = 1024, rows = 16, row = size / rows, half = size / 2;
  const starts = Array.from({ length: rows }, () => random() * size);
  const each = draw => starts.forEach((start, r) => {
    for (let k = 0; k < 2; k++) for (const wrap of [0, -size]) draw((start + k * half) % size + wrap, r * row);
  });
  const map = canvasTexture(size, size, g => {
    each((x, y) => {
      g.fillStyle = `hsl(${26 + random() * 6} ${30 + random() * 10}% ${42 + random() * 9}%)`;
      g.fillRect(x, y, half, row);
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = `rgba(40,20,5,${.04 + random() * .09})`;
        g.lineWidth = 1 + random() * 2;
        const gy = y + random() * row;
        g.beginPath();
        g.moveTo(x, gy);
        g.bezierCurveTo(x + half * .3, gy + random() * 6 - 3, x + half * .7, gy + random() * 6 - 3, x + half, gy);
        g.stroke();
      }
    });
    g.fillStyle = "#1e1208a0";
    each((x, y) => {
      g.fillRect(x, y, half, 1.5);
      g.fillRect(x, y, 1.5, row);
    });
  }, [2, 1.65]);
  return gloss(0xffffff, .42, { map, reflect: .16 });
}

export function buildRoom() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b0d14);
  const focus = new T.Vector3(0, 1.29, .84);
  const trim = matte(0xf1efe9), dark = matte(0x17181d), metal = gloss(0x2b2d33, .4, { metalness: .7 });
  const rgbMaterial = lamp();

  // ---- Shell ----
  put(scene, new T.PlaneGeometry(W, D), floorMaterial()).rotation.x = -pi / 2;
  put(scene, new T.PlaneGeometry(W, D), matte(0xf4f3ef, { map: wallTexture(W, D) }), 0, H, 0).rotation.x = pi / 2;
  const white = 0xdedbd5;
  plane(scene, W, H, matte(0x3d4259, {
    map: wallTexture(W, H, g => {
      shade(g, (X + 1.3) * 128, (H - 1.55) * 128, .86 * 128, 1.55 * 128, 34, .55);
    }),
  }), 0, H / 2, -Z);
  plane(scene, W, H, matte(white, { map: wallTexture(W, H) }), 0, H / 2, Z, pi);
  plane(scene, D, H, matte(white, { map: wallTexture(D, H) }), X, H / 2, 0, -pi / 2);

  // Left wall is one sheet with a real opening, so daylight enters through the window.
  const wz = .5, ww = 1.5, wy = 1.55, wh = 1.2;
  const sheet = new T.Shape([[0, 0], [1, 0], [1, 1], [0, 1]].map(p => new T.Vector2(...p)));
  const u0 = .5 - (wz + ww / 2) / D, u1 = .5 - (wz - ww / 2) / D, v0 = (wy - wh / 2) / H, v1 = (wy + wh / 2) / H;
  sheet.holes.push(new T.Path([[u0, v0], [u0, v1], [u1, v1], [u1, v0]].map(p => new T.Vector2(...p))));
  const leftWall = put(scene, new T.ShapeGeometry(sheet).translate(-.5, -.5, 0), matte(white, { map: wallTexture(D, H) }), -X, H / 2, 0);
  leftWall.rotation.y = pi / 2;
  leftWall.scale.set(D, H, 1);

  for (const s of [-1, 1]) {
    box(scene, .1, .05, ww + .1, trim, -X, wy + s * wh / 2, wz);
    box(scene, .1, wh, .05, trim, -X, wy, wz + s * ww / 2);
  }
  box(scene, .04, wh, .03, trim, -X, wy, wz);
  box(scene, .04, .03, ww, trim, -X, wy, wz);
  box(scene, .16, .03, ww + .16, trim, -X + .05, wy - wh / 2 - .02, wz);
  const pane = unlit(scene, new T.PlaneGeometry(ww, wh), gloss(0xd5e4f2, .03, { transparent: true, opacity: .1 }), -X - .015, wy, wz);
  pane.rotation.y = pi / 2;
  pane.userData.keep = true;

  const linen = matte(0xe8e2d5, { side: T.DoubleSide });
  for (const z of [wz - ww / 2 - .27, wz + ww / 2 + .27]) {
    const folds = new T.PlaneGeometry(.5, 2.25, 28, 1), p = folds.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, .035 * Math.sin(p.getX(i) * 40));
    folds.computeVertexNormals();
    put(scene, folds, linen, -X + .1, 1.26, z).rotation.y = pi / 2;
  }
  limb(scene, [-X + .1, 2.41, wz - ww / 2 - .6], [-X + .1, 2.41, wz + ww / 2 + .6], .011, metal);

  // View outside: a day sky and a layer of lit windows that takes over at night.
  const towers = [];
  for (let x = 0; x < 1024;) {
    const w = 34 + random() * 70;
    towers.push([x, w, 70 + random() * 150, 52 + random() * 16]);
    x += w + 3;
  }
  const windows = (g, paint) => {
    for (const [x, w, h] of towers) {
      for (let wx = x + 5; wx < x + w - 8; wx += 11) for (let y = 512 - h + 8; y < 500; y += 14) paint(g, wx, y);
    }
  };
  const skyMaterial = new T.MeshBasicMaterial({
    map: canvasTexture(1024, 512, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h * .7);
      sky.addColorStop(0, "#4f9be6");
      sky.addColorStop(1, "#dcebf7");
      g.fillStyle = sky;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        const x = random() * w, y = 30 + random() * 170, r = 50 + random() * 90;
        const cloud = g.createRadialGradient(x, y, 0, x, y, r);
        cloud.addColorStop(0, "#ffffffb0");
        cloud.addColorStop(1, "#ffffff00");
        g.fillStyle = cloud;
        g.fillRect(x - r, y - r * .45, 2 * r, r * .9);
      }
      for (const [x, tw, th, light] of towers) {
        g.fillStyle = `hsl(214 14% ${light}%)`;
        g.fillRect(x, h - th, tw, th);
      }
      windows(g, (c, x, y) => {
        c.fillStyle = "#5d7187a0";
        c.fillRect(x, y, 6, 8);
      });
    }),
  });
  const nightMaterial = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    map: canvasTexture(1024, 512, (g, w, h) => {
      const dusk = g.createLinearGradient(0, h * .2, 0, h);
      dusk.addColorStop(0, "#000");
      dusk.addColorStop(1, "#1c2444");
      g.fillStyle = dusk;
      g.fillRect(0, 0, w, h);
      windows(g, (c, x, y) => {
        if (random() > .38) return;
        c.fillStyle = random() < .2 ? "#bfe0ff" : "#ffd58a";
        c.fillRect(x, y, 6, 8);
      });
    }),
  });
  unlit(scene, new T.PlaneGeometry(10, 6), skyMaterial, -X - 1.2, 1.8, wz).rotation.y = pi / 2;
  const night = unlit(scene, new T.PlaneGeometry(10, 6), nightMaterial, -X - 1.19, 1.8, wz);
  night.rotation.y = pi / 2;
  night.userData.keep = true;
  const windowWash = wash(scene, 2.5, 2.1, -X + .04, wy, wz);
  windowWash.rotation.y = pi / 2;

  // Flat, one-sided decor on the see-through walls.
  plane(scene, W, .09, trim, 0, .045, -Z + .012);
  plane(scene, W, .09, trim, 0, .045, Z - .012, pi);
  plane(scene, D, .09, trim, X - .012, .045, 0, -pi / 2);
  plane(scene, D, .09, trim, -X + .012, .045, 0, pi / 2);
  plane(scene, .9, 2.06, matte(0xffffff, {
    map: canvasTexture(180, 412, (g, w, h) => {
      g.fillStyle = "#c9c5bd";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#efece5";
      g.fillRect(8, 8, w - 16, h - 8);
      g.strokeStyle = "#00000022";
      g.lineWidth = 3;
      g.strokeRect(26, 30, w - 52, 150);
      g.strokeRect(26, 206, w - 52, 180);
      g.fillStyle = "#3a3c42";
      g.fillRect(w - 38, 196, 22, 6);
      g.beginPath();
      g.arc(w - 24, 199, 7, 0, 2 * pi);
      g.fill();
    }),
  }), 1.65, 1.03, Z - .006, pi);
  plane(scene, .08, .12, trim, 1.08, 1.15, Z - .006, pi);

  plane(scene, .93, .93, matte(0xffffff, {
    map: canvasTexture(384, 384, g => {
      for (let i = 0; i < 9; i++) {
        const x = i % 3 * 128, y = Math.floor(i / 3) * 128;
        for (let r = 0; r < 8; r++) {
          const across = i % 2, ridge = across ? g.createLinearGradient(x + r * 16, 0, x + r * 16 + 16, 0) : g.createLinearGradient(0, y + r * 16, 0, y + r * 16 + 16);
          ridge.addColorStop(0, "#111216");
          ridge.addColorStop(.45, "#41444f");
          ridge.addColorStop(1, "#1c1d23");
          g.fillStyle = ridge;
          g.fillRect(across ? x + r * 16 : x, across ? y : y + r * 16, across ? 16 : 128, across ? 128 : 16);
        }
        g.strokeStyle = "#08080a";
        g.strokeRect(x, y, 128, 128);
      }
    }),
  }), X - .008, 1.56, 1.36, -pi / 2);

  [[-.3, 300], [-1, 20]].forEach(([z, hue]) => {
    plane(scene, .47, .64, dark, X - .006, 1.55, z, -pi / 2);
    plane(scene, .44, .61, trim, X - .009, 1.55, z, -pi / 2);
    plane(scene, .36, .53, matte(0xffffff, {
      map: canvasTexture(256, 376, (g, w, h) => {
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
      }),
    }), X - .012, 1.55, z, -pi / 2);
  });

  // ---- Floor dressing ----
  const rug = put(scene, new T.PlaneGeometry(2.3, 1.5), matte(0xffffff, {
    map: canvasTexture(512, 334, (g, w, h) => {
      g.fillStyle = "#343b55";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = random() < .5 ? "#ffffff0a" : "#0000001c";
        g.fillRect(random() * w, random() * h, 2, 2);
      }
      g.strokeStyle = "#cfc7b4";
      g.lineWidth = 5;
      g.strokeRect(22, 22, w - 44, h - 44);
      g.lineWidth = 2;
      g.strokeRect(36, 36, w - 72, h - 72);
      g.strokeStyle = "#cfc7b430";
      for (let i = -6; i < 14; i++) {
        g.beginPath();
        g.moveTo(i * 60, 40);
        g.lineTo(i * 60 + 254, h - 40);
        g.moveTo(i * 60 + 254, 40);
        g.lineTo(i * 60, h - 40);
        g.stroke();
      }
    }),
  }), 0, .004, -.25);
  rug.rotation.x = -pi / 2;
  rug.castShadow = false;

  // Contact shadows: where furniture meets the floor, and along the walls.
  const contact = unlit(scene, new T.PlaneGeometry(W, D), new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: canvasTexture(920, 760, (g, w, h) => {
      const at = (x, z, sx, sz, blur, alpha) => shade(g, (x - sx / 2 + X) * 200, (z - sz / 2 + Z) * 200, sx * 200, sz * 200, blur, alpha);
      at(0, -Z, W, .08, 26, .6);
      at(0, Z, W, .08, 26, .6);
      at(-X, 0, .08, D, 26, .6);
      at(X, 0, .08, D, 26, .6);
      at(-.6, -1.42, 1.86, .82, 30, .75);
      at(1.72, -1.7, .8, .38, 24, .75);
      at(-1.95, -1.5, .3, .3, 26, .7);
      at(0, 1.5, 1.7, .66, 40, .5);
      at(0, .82, .5, .5, 40, .55);
      for (const s of [-1, 1]) at(s * .14, 1.235, .1, .26, 10, .7);
    }),
  }), 0, .007, 0);
  contact.rotation.x = -pi / 2;
  contact.userData.keep = true;

  // ---- Back wall: slatted wood panel, neon, light panels ----
  plane(scene, 1.95, 2.42, matte(0x111216), -.615, 1.21, -Z + .004);
  const slats = new T.InstancedMesh(new T.BoxGeometry(.03, 2.42, .024), matte(0xffffff), 43);
  const spot = new T.Object3D(), tint = new T.Color();
  for (let i = 0; i < 43; i++) {
    spot.position.set(-1.56 + i * .045, 1.21, -Z + .03);
    spot.updateMatrix();
    slats.setMatrixAt(i, spot.matrix);
    slats.setColorAt(i, tint.setHSL(.07, .38, .3 + random() * .06));
  }
  slats.castShadow = slats.receiveShadow = true;
  scene.add(slats);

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
  unlit(scene, new T.PlaneGeometry(1.15, .36), neonMaterial, -.6, 1.85, -Z + .062).userData.keep = true;
  const neonWash = wash(scene, 2.2, 1.2, -.6, 1.85, -Z + .05, 0xff3d9a);

  const hexShape = new T.CylinderGeometry(.125, .125, .02, 6).rotateX(pi / 2);
  const hexes = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [-1, 2], [0, 2], [2, -1], [1, -1]].map(([q, r]) =>
    unlit(scene, hexShape, lamp(), .62 + .234 * (q + r / 2), 1.5 + .2025 * r, -Z + .012));
  const hexWash = wash(scene, 1.5, 1.5, .86, 1.6, -Z + .006);
  unlit(scene, new T.BoxGeometry(W - .2, .02, .02), rgbMaterial, 0, H - .06, -Z + .03);
  const coveWash = wash(scene, W * 1.1, 1.3, 0, H - .1, -Z + .008);

  // ---- Sofa ----
  const fabric = matte(0x565d74), cushion = matte(0x666d86);
  const walnut = gloss(0x5c3d28, .55);
  box(scene, 1.6, .2, .82, fabric, -.6, .2, -1.41, .04);
  box(scene, 1.6, .6, .16, fabric, -.6, .5, -1.76, .05);
  for (const s of [-1, 1]) {
    box(scene, .2, .46, .86, fabric, -.6 + s * .9, .37, -1.41, .07);
    box(scene, .78, .15, .64, cushion, -.6 + s * .395, .37, -1.33, .05);
    box(scene, .76, .4, .16, cushion, -.6 + s * .395, .62, -1.63, .06).rotation.x = -.15;
    for (const z of [-1.75, -1.07]) tube(scene, .02, .1, walnut, -.6 + s * .72, .05, z);
  }
  box(scene, .34, .32, .11, matte(0xc23a4a), -1.14, .62, -1.5, .045).rotation.set(-.35, .25, .1);
  box(scene, .34, .32, .11, matte(0xe0a93b), -.08, .62, -1.5, .045).rotation.set(-.35, -.25, -.1);

  // ---- Shelf and collectibles ----
  const shelf = group(scene, 1.72, 0, -Z + .19);
  for (const x of [-.385, 0, .385]) box(shelf, .03, 1.5, .36, trim, x, .75, 0);
  for (let i = 0; i < 5; i++) box(shelf, .8, .03, .36, trim, 0, .015 + i * .3675, 0);
  unlit(shelf, new T.BoxGeometry(.74, .008, .008), rgbMaterial, 0, 1.465, .15);
  const cell = (col, row) => group(shelf, (col - .5) * .385, .03 + row * .3675, 0);
  const leaf = matte(0x4a8f55, { side: T.DoubleSide });
  for (const [col, hue] of [[0, 0x8f96ad], [1, 0xc23a4a]]) box(cell(col, 0), .3, .27, .3, matte(hue), 0, .135, 0, .03);
  const gameBox = cell(0, 1);
  box(gameBox, .26, .06, .2, gloss(0xe8e8ec, .4), 0, .03, 0, .015);
  ball(gameBox, .012, matte(0xc23a4a), .09, .065, .05);
  const stack = cell(1, 1);
  [0x3f6fd8, 0xffc145, 0x3fd6c0].forEach((hue, i) => box(stack, .24 - i * .02, .035, .17, matte(hue), 0, .018 + i * .036, 0));
  ball(stack, .045, gloss(0xf2f2f2, .2), .02, .153, 0);
  const books = cell(0, 2);
  for (let i = 0, x = -.14; i < 7; i++) {
    const w = .028 + random() * .016, h = .2 + random() * .08;
    box(books, w, h, .16, matte(new T.Color().setHSL(random(), .5, .45)), x + w / 2, h / 2, 0);
    x += w + .003;
  }
  const figure = cell(1, 2);
  limb(figure, [0, .06, 0], [0, .12, 0], .05, gloss(0x3fd6c0, .35));
  ball(figure, .055, gloss(0xffe0c2, .35), 0, .22, 0);
  const pot = cell(0, 3);
  tube(pot, .05, .1, trim, 0, .05, 0, .06);
  for (let i = 0; i < 5; i++) ball(pot, .05, leaf, .06 * Math.cos(i * 1.9), .15 + .03 * (i % 2), .06 * Math.sin(i * 1.9));
  const trophy = cell(1, 3), gold = gloss(0xe8b23a, .25, { metalness: 1 });
  box(trophy, .1, .03, .1, dark, 0, .015, 0);
  tube(trophy, .012, .1, gold, 0, .08, 0);
  ball(trophy, .055, gold, 0, .17, 0).scale.y = 1.2;

  // ---- Floor plant with broad leaves ----
  const plant = group(scene, -1.95, 0, -1.5);
  tube(plant, .13, .36, gloss(0xe9e4da, .5), 0, .18, 0, .17);
  tube(plant, .15, .02, matte(0x2e2018), 0, .34, 0);
  limb(plant, [0, .34, 0], [.03, 1.25, -.02], .016, matte(0x5c4634));
  const blade = new T.Shape();
  blade.moveTo(0, 0);
  blade.bezierCurveTo(.13, .06, .13, .28, 0, .4);
  blade.bezierCurveTo(-.13, .28, -.13, .06, 0, 0);
  const frond = new T.ShapeGeometry(blade, 10), fp = frond.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setZ(i, -.9 * fp.getY(i) ** 2 + 1.6 * fp.getX(i) ** 2);
  frond.computeVertexNormals();
  for (let i = 0; i < 12; i++) {
    const stem = group(plant, .03 * i / 12, .5 + i * .065, 0, i * 2.4);
    const one = put(stem, frond, leaf);
    one.rotation.x = .55 + .5 * random();
    one.scale.setScalar(.75 + .45 * random());
  }

  // ---- Ceiling lights ----
  const ceilingLamp = lamp(0xfff1dd);
  unlit(scene, new T.CylinderGeometry(.22, .22, .04, 32), ceilingLamp, 0, H - .02, 0);
  const ceilingWashes = [[0, 0, 1.6]].concat([-1, 1].flatMap(sx => [-1, 1].map(sz => [sx * 1.4, sz * 1.1, .7]))).map(([x, z, size]) => {
    if (size < 1) unlit(scene, new T.CircleGeometry(.05, 20).rotateX(pi / 2), ceilingLamp, x, H - .004, z);
    const glow = wash(scene, size, size, x, H - .008, z, 0xffe9c9);
    glow.rotation.x = pi / 2;
    return glow;
  });

  const desk = buildDesk(scene, { focus, rgbMaterial });
  const streamer = buildStreamer(scene);

  // ---- Lights ----
  const ambient = new T.HemisphereLight(0xffffff, 0x8a7566, 0);
  const ceiling = new T.PointLight(0xffe3bd, 0, 0, 2);
  ceiling.position.set(0, H - .3, 0);
  const sun = new T.DirectionalLight(0xfff0d8, 0);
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
  key.shadow.normalBias = .03;
  const fill = new T.SpotLight(NEUTRAL, 0, 7, .9, .8, 2);
  fill.position.set(.82, 1.62, 1.74);
  fill.target.position.copy(focus);
  const backGlow = new T.PointLight(0xffffff, 0, 5, 2);
  backGlow.position.set(.3, 2.1, -1.45);
  const screenGlow = new T.PointLight(0xa9c2ff, .9, 2.2, 2);
  screenGlow.position.set(-.15, 1.1, 1.4);
  scene.add(ambient, ceiling, sun, sun.target, key, key.target, fill, fill.target, backGlow, screenGlow);
  mergeStatic(scene);

  const rgb = new T.Color();
  const api = { scene, focus, environmentStale: true, setLights, update, refreshEnvironment };

  function setLights(s) {
    ambient.color.lerpColors(ROOM_TINT, SKY_TINT, s.day / (s.day + s.room + .001));
    ambient.intensity = .06 + .9 * s.room + 1.2 * s.day;
    ceiling.intensity = 7 * s.room;
    ceilingLamp.emissiveIntensity = 3 * s.room;
    for (const glow of ceilingWashes) glow.material.opacity = .55 * s.room;
    sun.intensity = 4.5 * s.day;
    skyMaterial.color.setScalar(.03 + 1.3 * s.day);
    nightMaterial.opacity = 1 - s.day;
    windowWash.material.opacity = .45 * s.day;

    if (s.warmth < 5000) key.color.lerpColors(WARM, NEUTRAL, (s.warmth - 2700) / 2300);
    else key.color.lerpColors(NEUTRAL, COOL, (s.warmth - 5000) / 1500);
    key.intensity = 6 * s.key;
    desk.keyFace.emissive.copy(key.color);
    desk.keyFace.emissiveIntensity = 4 * s.key;
    fill.intensity = 3.5 * s.fill;
    desk.fillFace.emissiveIntensity = 4 * s.fill;

    rgb.set(s.color);
    backGlow.color.copy(rgb);
    backGlow.intensity = 6 * s.rgb;
    rgbMaterial.emissive.copy(rgb);
    rgbMaterial.emissiveIntensity = 3 * s.rgb;
    desk.fanMaterial.color.copy(rgb).multiplyScalar(.25 + 1.5 * s.rgb);
    for (const hex of hexes) hex.material.emissiveIntensity = 2.5 * s.rgb;
    hexWash.material.color.copy(rgb);
    hexWash.material.opacity = .5 * s.rgb;
    coveWash.material.color.copy(rgb);
    coveWash.material.opacity = .6 * s.rgb;
    neonMaterial.color.setScalar(.06 + 1.4 * s.rgb);
    neonWash.material.opacity = .45 * s.rgb;
    api.environmentStale = true;
  }

  function update(t) {
    streamer.update(t);
    desk.update(t);
    hexes.forEach((hex, i) =>
      hex.material.emissive.copy(rgb).offsetHSL(.06 * Math.sin(i * 2.4), 0, .1 * Math.sin(t * .9 + i * 1.7)));
  }

  // Glossy surfaces reflect the room itself: a cube capture from the middle of the room,
  // retaken whenever the lighting changes.
  const probeAt = new T.Vector3(0, 1.25, .1);
  function refreshEnvironment(renderer) {
    captureReflections(renderer, scene, probeAt);
    api.environmentStale = false;
  }

  return api;
}
