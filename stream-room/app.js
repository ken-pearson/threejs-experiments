import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { buildRoom } from "./room.js";

const $ = id => document.getElementById(id);
const STORE = "stream-room";
const COLORS = ["#ff5d73", "#ffc145", "#3fd6c0", "#7c9cff", "#c77dff", "#8bd450"];
const SIZES = { 360: [640, 360], 720: [1280, 720], 1080: [1920, 1080] };
const LIMITS = new T.Box3(new T.Vector3(-2.2, .15, -1.8), new T.Vector3(2.2, 2.6, 1.8));
const PRESETS = {
  Daylight: { day: 1, room: .3, key: .35, warmth: 5600, fill: .2, rgb: .2 },
  Studio: { day: .2, room: .55, key: .8, warmth: 5000, fill: .45, rgb: .55 },
  "RGB night": { day: 0, room: .03, key: .3, warmth: 4200, fill: .1, rgb: 1 },
  "Screen glow": { day: 0, room: 0, key: 0, warmth: 5000, fill: 0, rgb: .3 },
};
const STARTING_CAMERAS = [
  { name: "Face cam", position: [0, 1.3, 1.6], target: [0, 1.27, .84], focal: 24 },
  { name: "Hands", position: [-.08, 1.9, 1.22], target: [-.08, .78, 1.34], focal: 28 },
  { name: "Wide", position: [2.05, 2.25, 1.6], target: [-.4, .85, 0], focal: 16 },
  { name: "Over shoulder", position: [-1.1, 1.7, -.45], target: [-.2, 1.02, 1.6], focal: 35 },
];

let saved = null;
try { saved = JSON.parse(localStorage.getItem(STORE)); } catch { /* storage unavailable or corrupt */ }
const state = {
  lights: { color: "#8f5bff", ...PRESETS.Studio, ...saved?.lights },
  height: saved?.height in SIZES ? saved.height : 720,
  fps: saved?.fps === 60 ? 60 : 30,
};

const room = buildRoom();
const { scene } = room;

// One WebGL buffer renders every view; each view is then copied to its own 2D canvas,
// so every camera feed is a standalone canvas at the output resolution.
const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = T.ACESFilmicToneMapping;
// Reading shader logs back stalls start-up on some drivers, and they only hold warnings here.
renderer.debug.checkShaderErrors = false;
renderer.setScissorTest(true);
const gl = renderer.domElement;

const stage = $("stage"), feeds = $("feeds"), view = $("room");
const viewContext = view.getContext("2d", { alpha: false });
const editor = new T.PerspectiveCamera(40, 1, .1, 60);
editor.position.set(3.6, 3.4, 5);
const orbit = new OrbitControls(editor, view);
orbit.target.set(0, 1, .2);
orbit.enableDamping = true;
orbit.maxPolarAngle = Math.PI / 2 - .03;
orbit.minDistance = 1.5;
orbit.maxDistance = 12;

const gizmo = new TransformControls(editor, view);
gizmo.setSize(.8);
gizmo.addEventListener("dragging-changed", e => orbit.enabled = !e.value);
gizmo.addEventListener("objectChange", () => {
  selected.camera.position.clamp(LIMITS.min, LIMITS.max);
  save();
});
const gizmoHelper = gizmo.getHelper();
scene.add(gizmoHelper);

const cams = [];
let selected, multiview = false, pending;

function save() {
  clearTimeout(pending);
  pending = setTimeout(() => {
    const cameras = cams.map(c => ({
      name: c.name, focal: c.focal, ev: c.ev,
      position: c.camera.position.toArray(), quaternion: c.camera.quaternion.toArray(),
    }));
    try { localStorage.setItem(STORE, JSON.stringify({ ...state, cameras })); } catch { /* storage unavailable */ }
  }, 250);
}

const rigMaterial = new T.MeshBasicMaterial({ color: 0xd9dce6 });
const hitMaterial = new T.MeshBasicMaterial({ visible: false });
const bodyShape = new T.BoxGeometry(.15, .1, .07).translate(0, 0, .035);
const humpShape = new T.BoxGeometry(.06, .03, .05).translate(0, .065, .035);
const lensShape = new T.CylinderGeometry(.04, .046, .09, 24).rotateX(Math.PI / 2).translate(0, 0, -.045);
const ringShape = new T.TorusGeometry(.043, .008, 8, 24).translate(0, 0, -.09);
const hitShape = new T.BoxGeometry(.3, .26, .34).translate(0, 0, -.02);

function addCamera({ name, position, quaternion, target, focal = 24, ev = 0 }) {
  const color = COLORS.find(c => !cams.some(cam => cam.color === c));
  const camera = new T.PerspectiveCamera(45, 16 / 9, .05, 40);
  camera.position.fromArray(position);
  if (quaternion) camera.quaternion.fromArray(quaternion);
  else camera.lookAt(...target);

  const accent = new T.MeshBasicMaterial({ color });
  const lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color, transparent: true }));
  const hit = new T.Mesh(hitShape, hitMaterial);
  const model = new T.Group();
  model.add(new T.Mesh(bodyShape, rigMaterial), new T.Mesh(humpShape, rigMaterial),
    new T.Mesh(lensShape, rigMaterial), new T.Mesh(ringShape, accent), lines, hit);
  camera.add(model);
  scene.add(camera);

  const li = document.createElement("li");
  const canvas = document.createElement("canvas");
  const caption = document.createElement("span");
  const label = document.createElement("b");
  caption.append(document.createElement("i"), label);
  li.append(canvas, caption);
  li.style.setProperty("--c", color);
  feeds.append(li);

  const cam = { name, focal, ev, color, camera, model, lines, hit, accent, li, label, canvas,
    context: canvas.getContext("2d", { alpha: false }) };
  li.onclick = () => select(cam);
  cams.push(cam);
  setLens(cam);
  return cam;
}

// Focal length on a full-frame sensor cropped to 16:9 (36 x 20.25 mm).
function setLens(cam) {
  const half = 10.125 / cam.focal;
  cam.camera.fov = T.MathUtils.radToDeg(2 * Math.atan(half));
  cam.camera.updateProjectionMatrix();
  const d = .7, y = d * half, x = y * 16 / 9, origin = new T.Vector3();
  const corners = [[-x, -y], [x, -y], [x, y], [-x, y]].map(([a, b]) => new T.Vector3(a, b, -d));
  cam.lines.geometry.setFromPoints(corners.flatMap((corner, i) => [origin, corner, corner, corners[(i + 1) % 4]]));
}

function select(cam) {
  selected = cam;
  gizmo.attach(cam.camera);
  $("name").value = cam.name;
  $("lens").value = cam.focal;
  $("ev").value = cam.ev;
  refresh();
}

function refresh() {
  cams.forEach((cam, i) => {
    cam.li.classList.toggle("selected", cam === selected);
    cam.lines.material.opacity = cam === selected ? 1 : .35;
    cam.label.textContent = `CAM ${i + 1} · ${cam.name}`;
  });
  $("lens").previousElementSibling.textContent = `${selected.focal} mm`;
  $("ev").previousElementSibling.textContent = `${selected.ev > 0 ? "+" : ""}${selected.ev.toFixed(1)} EV`;
  $("add").disabled = cams.length >= COLORS.length;
  $("remove").disabled = cams.length < 2;
}

$("name").oninput = e => { selected.name = e.target.value; refresh(); save(); };
$("lens").oninput = e => { selected.focal = +e.target.value; setLens(selected); refresh(); save(); };
$("ev").oninput = e => { selected.ev = +e.target.value; refresh(); save(); };
$("aim").onclick = () => { selected.camera.lookAt(room.focus); save(); };
$("add").onclick = () => {
  select(addCamera({ name: `Camera ${cams.length + 1}`, position: [1.5, 1.5, -1 + .3 * cams.length], target: room.focus.toArray() }));
  layout();
  schedule();
  save();
};
$("remove").onclick = () => {
  const cam = selected;
  cams.splice(cams.indexOf(cam), 1);
  scene.remove(cam.camera);
  cam.li.remove();
  cam.lines.geometry.dispose();
  cam.lines.material.dispose();
  cam.accent.dispose();
  select(cams[0]);
  layout();
  schedule();
  save();
};

function press(buttons, active) {
  for (const button of buttons) button.setAttribute("aria-pressed", button === active);
}
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const viewButtons = [...document.querySelectorAll("[data-view]")];
function setMode(mode) {
  gizmo.setMode(mode);
  gizmo.setSpace(mode === "rotate" ? "local" : "world");
  press(modeButtons, modeButtons.find(button => button.dataset.mode === mode));
}
for (const button of modeButtons) button.onclick = () => setMode(button.dataset.mode);
addEventListener("keydown", e => {
  if (e.target.matches("input, select") || e.ctrlKey || e.metaKey) return;
  if (e.key === "w") setMode("translate");
  if (e.key === "e") setMode("rotate");
});
for (const button of viewButtons) {
  button.onclick = () => {
    multiview = button.dataset.view === "multiview";
    stage.classList.toggle("multiview", multiview);
    press(viewButtons, button);
    layout();
  };
}

// Click a camera rig in the room to select it; drags belong to orbit and the gizmo.
const ray = new T.Raycaster();
let down;
view.addEventListener("pointerdown", e => down = { x: e.clientX, y: e.clientY, onGizmo: !!gizmo.axis });
view.addEventListener("pointerup", e => {
  if (!down || down.onGizmo || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) return;
  const box = view.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2), editor);
  const hit = ray.intersectObjects(cams.map(cam => cam.hit), false)[0];
  if (hit) select(cams.find(cam => cam.hit === hit.object));
});

const lightInputs = document.querySelectorAll("[data-light]");
let lightsChanged = 0;
function applyLights() {
  for (const input of lightInputs) {
    const key = input.dataset.light, value = state.lights[key];
    input.value = value;
    const output = input.previousElementSibling;
    if (output) output.textContent = key === "warmth" ? `${value} K` : `${Math.round(value * 100)}%`;
  }
  room.setLights(state.lights);
  lightsChanged = performance.now();
}
for (const input of lightInputs) {
  input.oninput = () => {
    state.lights[input.dataset.light] = input.type === "color" ? input.value : +input.value;
    applyLights();
    save();
  };
}
for (const [name, preset] of Object.entries(PRESETS)) {
  const button = document.createElement("button");
  button.textContent = name;
  button.onclick = () => { Object.assign(state.lights, preset); applyLights(); save(); };
  $("presets").append(button);
}

$("res").value = state.height;
$("rate").value = state.fps;
$("res").onchange = e => { state.height = +e.target.value; layout(); save(); };
$("rate").onchange = e => { state.fps = +e.target.value; schedule(); save(); };
$("reset").onclick = () => {
  clearTimeout(pending);
  try { localStorage.removeItem(STORE); } catch { /* storage unavailable */ }
  location.reload();
};

function layout() {
  const [width, height] = SIZES[state.height];
  for (const { canvas } of cams) if (canvas.height !== height) Object.assign(canvas, { width, height });

  const scale = Math.min(devicePixelRatio, 1.5), port = $("viewport");
  const w = Math.round(port.clientWidth * scale), h = Math.round(port.clientHeight * scale);
  if (w && h && (view.width !== w || view.height !== h)) {
    Object.assign(view, { width: w, height: h });
    editor.aspect = w / h;
    editor.updateProjectionMatrix();
  }
  // Assigning a canvas size reallocates its buffer, so only do it on a real change.
  const bufferWidth = Math.max(width, w), bufferHeight = Math.max(height, h);
  if (gl.width !== bufferWidth || gl.height !== bufferHeight) renderer.setSize(bufferWidth, bufferHeight, false);

  // Multiview: pick the column count that gives the largest 16:9 tiles.
  let columns = "";
  if (multiview) {
    const box = feeds.getBoundingClientRect(), gap = 10, frame = 12, caption = 38;
    let best = 0;
    for (let cols = 1; cols <= cams.length; cols++) {
      const rows = Math.ceil(cams.length / cols);
      const tile = Math.min((box.width - 20 - gap * (cols - 1)) / cols - frame,
        ((box.height - 20 - gap * (rows - 1)) / rows - caption) * 16 / 9);
      if (tile > best) { best = tile; columns = `repeat(${cols}, ${Math.floor(tile + frame)}px)`; }
    }
  }
  feeds.style.gridTemplateColumns = columns;
}

function draw(camera, context, exposure) {
  const { width, height } = context.canvas;
  renderer.toneMappingExposure = exposure;
  renderer.setViewport(0, 0, width, height);
  renderer.setScissor(0, 0, width, height);
  renderer.render(scene, camera);
  context.drawImage(gl, 0, gl.height - height, width, height, 0, 0, width, height);
}

// Camera rigs and the gizmo are editing aids: visible in the room view, never in a feed.
function showRigs(visible) {
  for (const cam of cams) cam.model.visible = visible;
  gizmoHelper.visible = visible;
}

// Feeds share the frame interval evenly so they don't all land on the same display frame.
function schedule() {
  const now = performance.now();
  cams.forEach((cam, i) => cam.next = now + i * 1000 / state.fps / cams.length);
}

for (const camera of saved?.cameras?.length ? saved.cameras.slice(0, COLORS.length) : STARTING_CAMERAS) addCamera(camera);
select(cams[0]);
applyLights();
layout();
schedule();
new ResizeObserver(layout).observe($("viewport"));
new ResizeObserver(layout).observe(feeds);

let shadowsDrawn = 0, frames = 0, counted = performance.now();
renderer.setAnimationLoop(now => {
  const interval = 1000 / state.fps;
  room.update(now / 1000);
  if (now - shadowsDrawn > interval - 3) {
    shadowsDrawn = now;
    renderer.shadowMap.needsUpdate = true;
  }
  showRigs(false);
  // Reflections are recaptured once the lighting controls have settled.
  if (room.environmentStale && now - lightsChanged > 200) room.refreshEnvironment(renderer);
  for (const cam of cams) {
    if (now < cam.next - 3) continue;
    cam.next = Math.max(cam.next + interval, now);
    draw(cam.camera, cam.context, 2 ** cam.ev);
  }
  showRigs(true);
  if (!multiview) {
    orbit.update();
    draw(editor, viewContext, 1.2);
  }
  frames++;
  if (now - counted >= 1000) {
    $("fps").textContent = `${Math.round(frames * 1000 / (now - counted))} fps`;
    frames = 0;
    counted = now;
  }
});
