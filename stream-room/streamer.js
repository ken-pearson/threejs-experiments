import * as T from "three";
import { pi, matte, gloss, canvasTexture, bumpTexture, put, unlit, box, tube, ball, limb, group } from "./kit.js";
import { mouseDrift } from "./desk.js";

// Shapes a unit sphere into a head: narrower than it is deep, with a tapering jaw and a
// flatter face. `grow` adds thickness per vertex, so hair made this way always fits the skull.
function sculpt(geometry, grow = () => 0) {
  const p = geometry.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const jaw = Math.max(0, -v.y), extra = grow(i);
    // Below the cheekbones the outline is squarer than an ellipse: a jaw, not an egg.
    const square = jaw ? (Math.hypot(v.x, v.z) ** 3 + jaw ** 3) ** (-1 / 3) : 1;
    const sx = (.076 + extra) * square * (1 - .22 * jaw ** 1.5);
    const sy = ((v.y > 0 ? .104 : .118) + extra) * square;
    const sz = (.094 + extra) * square * (v.z > 0 ? .95 - .08 * jaw : 1 - .38 * jaw);
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Hair is a shell over the skull whose edge follows a hairline: high at the forehead,
// level with the eyes at the sides and down to the nape at the back.
function hairCap() {
  const geometry = new T.SphereGeometry(1, 48, 20, 0, 2 * pi, 0, pi / 2), p = geometry.attributes.position;
  const thickness = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), ring = Math.hypot(x, z) || 1;
    const down = Math.acos(Math.min(1, p.getY(i))) / (pi / 2), around = Math.atan2(z, x), front = Math.sin(around);
    const angle = down * (1 - (front > 0 ? .5 : .32) * front + .015 * Math.sin(around * 11)) * pi / 2;
    p.setXYZ(i, x / ring * Math.sin(angle), Math.cos(angle), z / ring * Math.sin(angle));
    thickness.push(.012 * (1 - .8 * down ** 4));
  }
  return sculpt(geometry, i => thickness[i]);
}

const ease = x => x * x * (3 - 2 * x);
// 0..1 pulse that is on for `length` seconds out of every `period`, with soft edges.
function pulse(t, period, length, offset = 0) {
  const p = (t + offset) % period;
  return p < length ? ease(Math.min(1, p / .35, (length - p) / .35)) : 0;
}
const blink = p => p < .16 ? Math.sin(p / .16 * pi) : 0;
const along = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export function buildStreamer(scene) {
  const dark = matte(0x17181d), plastic = gloss(0x16171b, .55), metal = gloss(0x2b2d33, .4, { metalness: .7 });
  const leather = gloss(0x1b1c21, .65), red = gloss(0xc23a4a, .65);

  // ---- Chair ----
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * pi / 5 + .3;
    box(scene, .3, .028, .05, metal, .15 * Math.cos(a), .085, .82 + .15 * Math.sin(a), .01).rotation.y = -a;
    tube(scene, .028, .03, dark, .3 * Math.cos(a), .028, .82 + .3 * Math.sin(a)).rotation.x = pi / 2;
  }
  tube(scene, .028, .26, metal, 0, .23, .82);
  box(scene, .22, .035, .22, dark, 0, .385, .82);
  box(scene, .5, .11, .5, leather, 0, .455, .82, .045);
  const back = group(scene, 0, .5, .57);
  back.rotation.x = -.12;
  box(back, .46, .86, .09, leather, 0, .45, 0, .04);
  box(back, .26, .13, .07, red, 0, .79, .06, .03);
  box(back, .3, .15, .07, red, 0, .16, .055, .03);
  for (const s of [-1, 1]) {
    box(scene, .075, .1, .46, leather, s * .25, .485, .83, .035).rotation.z = s * .3;
    box(scene, .035, .2, .05, metal, s * .31, .575, .86);
    box(scene, .085, .03, .27, dark, s * .31, .69, .88, .012);
    box(back, .07, .3, .07, leather, s * .235, .62, .02, .03).rotation.y = -s * .25;
    box(back, .07, .34, .07, leather, s * .235, .22, .02, .03).rotation.y = -s * .2;
    box(back, .025, .8, .094, red, s * .16, .45, .002, .01);
  }

  // ---- Materials ----
  const hoodie = matte(0x3f6c7a), rib = matte(0x34596a), jeans = matte(0x2c3a55);
  const skin = gloss(0xcf9872, .6), cord = matte(0xeeeae0);
  const hair = gloss(0x2b1c16, .7, {
    side: T.DoubleSide,
    bumpScale: 1.2,
    bumpMap: bumpTexture(256, 32, (g, w, h) => {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x++) {
        g.fillStyle = `hsl(0 0% ${25 + 55 * Math.abs(Math.sin(x * 12.9898) * 43758.5453 % 1)}%)`;
        g.fillRect(x, 0, 1, h);
      }
    }),
  });

  // ---- Legs ----
  const sole = matte(0xf0f0f0), shoe = matte(0xdfe3ea);
  for (const s of [-1, 1]) {
    limb(scene, [s * .1, .585, .8], [s * .14, .575, 1.2], .088, jeans, .07);
    limb(scene, [s * .14, .56, 1.215], [s * .14, .15, 1.19], .064, jeans, .05);
    tube(scene, .046, .06, cord, s * .14, .12, 1.19);
    box(scene, .105, .032, .27, sole, s * .14, .016, 1.235, .012);
    ball(scene, 1, shoe, s * .14, .062, 1.225).scale.set(.05, .048, .128);
  }

  // ---- Torso and arms ----
  const torso = group(scene, 0, .59, .78);
  torso.userData.animated = true;
  ball(torso, 1, hoodie, 0, .03, .02).scale.set(.17, .115, .145);
  ball(torso, 1, hoodie, 0, .25, .04).scale.set(.175, .25, .125);
  limb(torso, [-.13, .41, .045], [.13, .41, .045], .068, hoodie);
  for (const s of [-1, 1]) limb(torso, [0, .5, .02], [s * .13, .435, .04], .05, hoodie);
  ball(torso, 1, hoodie, 0, .49, -.055).scale.set(.11, .08, .07);
  put(torso, new T.TorusGeometry(.066, .03, 10, 28), hoodie, 0, .505, .038).rotation.x = pi / 2 + .2;
  box(torso, .24, .1, .03, hoodie, 0, .1, .128, .012).rotation.x = -.12;
  tube(torso, .044, .08, skin, 0, .56, .028, .041).rotation.x = .12;

  // Fingers curl from the knuckle; `thumb` is the x direction the thumb points in.
  function hand(at, thumb, curl) {
    const palm = group(torso, ...at);
    box(palm, .082, .024, .092, skin, 0, 0, .05, .011);
    limb(palm, [thumb * .036, -.003, .03], [thumb * .06, -.01, .078], .0105, skin);
    const fingers = [.03, .034, .032, .026].map((length, i) => {
      const finger = group(palm, thumb * (1.5 - i) * .0205, .001, .094);
      finger.rotation.x = curl;
      limb(finger, [0, 0, 0], [0, 0, length], .0088, skin);
      const tip = group(finger, 0, 0, length);
      tip.rotation.x = curl * 1.2;
      limb(tip, [0, 0, 0], [0, 0, length * .85], .0078, skin);
      return finger;
    });
    return { palm, fingers };
  }
  // The streamer's right is -x: mouse hand there, keyboard hand on +x.
  const wrists = { [-1]: [-.3, .228, .47], 1: [.195, .225, .42] };
  for (const s of [-1, 1]) {
    const shoulder = [s * .19, .4, .045], elbow = [s * .27, .2, .22], wrist = wrists[s];
    limb(torso, shoulder, elbow, .055, hoodie);
    limb(torso, elbow, wrist, .05, hoodie, .04);
    limb(torso, along(elbow, wrist, .86), wrist, .042, rib);
    limb(torso, [s * .022, .49, .112], [s * .03, .37, .13], .0035, cord);
  }
  const mouseHand = hand(wrists[-1], 1, .22).palm;
  mouseHand.userData.animated = true;
  const keys = hand(wrists[1], -1, .3).fingers;
  for (const finger of keys) finger.userData.animated = true;

  // ---- Head ----
  const head = group(torso, 0, .6, .045);
  head.userData.animated = true;
  head.scale.setScalar(1.05);
  const cy = .1, cz = .012;
  put(head, sculpt(new T.SphereGeometry(1, 48, 36)), skin, 0, cy, cz);
  put(head, hairCap(), hair, 0, cy, cz);

  limb(head, [0, cy + .004, cz + .087], [0, cy - .034, cz + .104], .0055, skin, .009);
  ball(head, .0105, skin, 0, cy - .037, cz + .1045);
  const lips = matte(0xb07267);
  const upperLip = put(head, new T.TorusGeometry(.08, .0024, 6, 18, .58), lips, 0, cy + .0155, cz + .0805);
  upperLip.rotation.z = -(pi / 2 + .29);
  upperLip.scale.z = .7;
  const lowerLip = put(head, new T.TorusGeometry(.08, .0034, 6, 18, .46), lips, 0, cy + .0095, cz + .0805);
  lowerLip.rotation.z = -(pi / 2 + .23);
  lowerLip.scale.z = .7;
  lowerLip.userData.keep = true;
  unlit(head, new T.CircleGeometry(1, 16), matte(0x34130f), 0, cy - .068, cz + .0803).scale.set(.019, .005, 1);

  const iris = canvasTexture(32, 128, (g, w, h) => {
    g.fillStyle = "#f1ece6";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2a1a10";
    g.fillRect(0, 0, w, 24);
    g.fillStyle = "#74502f";
    g.fillRect(0, 0, w, 21);
    g.fillStyle = "#060606";
    g.fillRect(0, 0, w, 8);
  });
  const eyeMaterial = gloss(0xffffff, .08, { map: iris, specular: new T.Color(0xffffff) }), lash = matte(0x1a120e);
  const eyeShape = new T.SphereGeometry(.0122, 24, 24).rotateX(pi / 2);
  const lidShape = new T.SphereGeometry(.0132, 20, 8, 0, 2 * pi, 0, pi * .36);
  const lashShape = new T.TorusGeometry(.012, .0009, 4, 14, pi).rotateX(pi / 2).translate(0, .0056, 0);
  const frame = gloss(0x101114, .35), lens = gloss(0xbfd4ff, .05, { transparent: true, opacity: .14 });
  const eyes = [], lids = [];
  for (const s of [-1, 1]) {
    const socket = group(head, s * .031, cy + .008, cz + .0715);
    const eye = put(socket, eyeShape, eyeMaterial);
    eye.castShadow = false;
    eye.userData.keep = true;
    eyes.push(eye);
    const lid = group(socket);
    lid.userData.animated = true;
    put(lid, lidShape, skin);
    put(lid, lashShape, lash);
    lids.push(lid);
    put(socket, lidShape, skin).rotation.x = pi - .1;

    limb(head, [s * .014, cy + .0245, cz + .086], [s * .032, cy + .029, cz + .082], .0028, hair);
    limb(head, [s * .032, cy + .029, cz + .082], [s * .049, cy + .024, cz + .072], .0024, hair);
    ball(head, .007, skin, s * .011, cy - .041, cz + .095);
    ball(head, 1, skin, s * .074, cy - .005, cz - .005).scale.set(.008, .02, .012);

    put(head, new T.TorusGeometry(.0195, .0016, 6, 28), frame, s * .031, cy + .006, cz + .094).scale.y = .86;
    unlit(head, new T.CircleGeometry(.019, 24), lens, s * .031, cy + .006, cz + .094).scale.y = .86;
    limb(head, [s * .051, cy + .01, cz + .092], [s * .079, cy + .012, cz], .0013, frame);

    tube(head, .041, .024, plastic, s * .095, cy - .005, cz - .004).rotation.z = pi / 2;
    put(head, new T.TorusGeometry(.03, .012, 10, 24), dark, s * .083, cy - .005, cz - .004).rotation.y = pi / 2;
    put(head, new T.TorusGeometry(.036, .003, 6, 24), red, s * .108, cy - .005, cz - .004).rotation.y = pi / 2;
  }
  limb(head, [-.0115, cy + .01, cz + .094], [.0115, cy + .01, cz + .094], .0014, frame);
  put(head, new T.TorusGeometry(.097, .008, 8, 32, pi), plastic, 0, cy - .005, cz - .004).scale.set(1, 1.3, 2.2);

  const lipRest = lowerLip.position.y, handRest = mouseHand.position.clone();
  function update(t) {
    // Mostly watches the game, glances at the second monitor and looks into the face cam.
    const glance = pulse(t, 9, 1.8), toCamera = pulse(t, 13, 1.6, 5);
    head.rotation.set(.12 - .11 * toCamera + .02 * Math.sin(t * .9), -.42 * glance + .04 * Math.sin(t * .5), .02 * Math.sin(t * .7));
    torso.rotation.set(.012 * Math.sin(t * .45), 0, .01 * Math.sin(t * .6));
    const closed = Math.max(blink(t % 3.7), blink((t + 1.3) % 5.9));
    for (const lid of lids) lid.rotation.x = closed - .12;
    for (const eye of eyes) eye.rotation.set(.1 - .09 * toCamera, -.2 * glance + .03 * Math.sign(Math.sin(t * 1.9)), 0);

    const talking = pulse(t, 11, 4.5, 2) * (.5 + .5 * Math.sin(t * 13)) * (.6 + .4 * Math.sin(t * 7.3));
    lowerLip.position.y = lipRest - .006 * talking;

    keys.forEach((finger, i) => finger.rotation.x = .3 + .22 * Math.max(0, Math.sin(t * (4.5 + i * 1.1) + i * 2.1)) ** 6);
    const [dx, dz] = mouseDrift(t);
    mouseHand.position.set(handRest.x + dx, handRest.y, handRest.z + dz);
  }

  return { update };
}
