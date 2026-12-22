import * as T from "https://cdn.jsdelivr.net/npm/three@0.183.1/build/three.module.js";

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(54, 1, 0.01, 100);
camera.position.set(0, 1.65, 6);
camera.rotation.x = 0.08;
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const canvas = renderer.domElement;
document.body.append(canvas);
const $ = id => document.getElementById(id);
const pi = Math.PI;
const vec = (x, y, z) => new T.Vector3(x, y, z);

function texture(w, h, draw) {
  const image = document.createElement("canvas");
  image.width = w;
  image.height = h;
  draw(image.getContext("2d"));
  const map = new T.CanvasTexture(image);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function skyline(c) {
  const sky = c.createLinearGradient(0, 0, 0, 690);
  ["#302856", "#795396", "#ef8291", "#ffbe78"].forEach((color, i) =>
    sky.addColorStop(i / 3, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, 2048, 1200);
  c.fillStyle = "#fff9";
  for (let i = 0; i < 130; i++) c.fillRect(Math.random()*2048, Math.random()*360, 2, 2);
  c.shadowBlur = 90;
  c.shadowColor = "#fff084";
  c.fillStyle = "#ffe3a0";
  c.beginPath();
  c.arc(672, 525, 78, 0, 2*pi);
  c.fill();
  c.shadowBlur = 0;
  for (let layer = 0; layer < 3; layer++) {
    for (let x = 0; x < 2048;) {
      const w = 42 + Math.random()*80;
      const y = 480 + layer*90 + Math.random()*190;
      c.fillStyle = ["#ad607b", "#654674", "#292948"][layer];
      c.fillRect(x, y, w, 1200-y);
      c.fillRect(x+w/4, y-15, w/2, 16);
      if (Math.random() < .3) c.fillRect(x+w/2, y-57, 3, 50);
      c.fillStyle = ["#ffc48b88","#ffac84aa","#ffd299"][layer];
      for (let a = x+7; a < x+w-7; a += 13)
        for (let b = y+10; b < 920; b += 18)
          if (Math.random() < .28) c.fillRect(a,b,5,8);
      x += w+2;
    }
  }
}
scene.background = texture(2048, 1200, skyline);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  const crop = Math.min(1, camera.aspect * 1200 / 2048);
  scene.background.repeat.x = crop;
  scene.background.offset.x = (1-crop) * .33;
  camera.fov = T.MathUtils.radToDeg(2*Math.atan(Math.max(.51, .235/camera.aspect)));
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
resize();
addEventListener("resize", resize);

function mesh(shape, material, x, y, z) {
  const obj = new T.Mesh(shape, material);
  obj.position.set(x,y,z);
  scene.add(obj);
  return obj;
}
const flat = color => new T.MeshBasicMaterial({ color });
const box = (w,h,d,color,x,y,z) => mesh(new T.BoxGeometry(w,h,d),flat(color),x,y,z);
const court = texture(2048, 2048, c => {
  c.scale(128,128);
  c.translate(8,1.6);
  c.fillStyle = "#24637b";
  c.fillRect(-8,-1.6,16,16);
  c.fillStyle = "#ce5860";
  c.fillRect(-1.8,-1.2,3.6,5.4);
  c.strokeStyle = "#ffe6cf";
  c.lineWidth = .046;
  c.strokeRect(-7,-1.2,14,14);
  c.strokeRect(-1.8,-1.2,3.6,5.4);
  for (const [z,r] of [[4.2,1.8],[0,6.75],[0,1.25]]) {
    c.beginPath();
    c.arc(0,z,r,0,pi);
    c.stroke();
  }
  for (const side of [-1,1])
    for (let i=0; i<4; i++) c.fillRect(side*1.8,.4+i*.86,side*.22,.06);
  const shade = c.createLinearGradient(0,0,0,6);
  shade.addColorStop(0,"#ffb27644");
  shade.addColorStop(1,"#10163b99");
  c.fillStyle = shade;
  c.fillRect(-8,-1.6,16,16);
});
court.anisotropy = 8;
mesh(new T.PlaneGeometry(16,16),new T.MeshBasicMaterial({map:court}),0,0,6.4).rotation.x = -pi/2;

const steel = 0x21213c;
const fence = texture(64,64,c => {
  c.strokeStyle = "#26234288";
  c.lineWidth = 3;
  c.moveTo(0,0); c.lineTo(64,64); c.moveTo(64,0); c.lineTo(0,64); c.stroke();
});
fence.wrapS = fence.wrapT = T.RepeatWrapping;
fence.repeat.set(100,12);
mesh(new T.PlaneGeometry(20,2.4),new T.MeshBasicMaterial({map:fence,transparent:true}),0,1.2,-1.6);
for (let i=-4;i<=4;i++) box(.06,2.45,.06,steel,i*2.4,1.22,-1.6);
box(20,.055,.055,steel,0,2.4,-1.6);
for (const side of [-1,1]) {
  const x = side*4.5;
  box(.09,5,.09,steel,x,2.5,-1.5);
  box(1.22,.48,.16,steel,x,5,-1.5);
  for (let i=-2;i<=2;i++) for (const y of [4.9,5.1])
    box(.17,.15,.02,0xfff2cf,x+i*.23,y,-1.41);
}

const height = 3.05, rim = .24, radius = .12, board = -.4;
box(.18,3.5,.18,steel,0,1.75,-1.36);
box(.16,.16,1,steel,0,3.42,-.9);
box(1.86,1.12,.08,steel,0,3.47,board-.05);
box(1.79,1.05,.02,0xffeee1,0,3.47,board-.01);
for (const side of [-1,1]) {
  box(.04,.47,.01,steel,side*.3,3.28,board+.005);
  box(.64,.04,.01,steel,0,3.28+side*.215,board+.005);
}
box(.18,.055,.18,0xd44228,0,height,-.31);
mesh(new T.TorusGeometry(rim,.018,12,64),flat(0xff5428),0,height,0).rotation.x = pi/2;
const cords = [];
for (let i=0;i<16;i++) for (const direction of [-1,1]) {
  function point(j) {
    const a = (i+direction*j/2)*pi/8;
    const r = .15+.09*(1-j/6)**2;
    return vec(r*Math.cos(a),height-j*.067,r*Math.sin(a));
  }
  for (let j=0;j<6;j++) cords.push(point(j),point(j+1));
}
scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(cords),new T.LineBasicMaterial({color:0xfff8ee})));

const leather = texture(1024,512,c => {
  c.fillStyle = "#fa691c";
  c.fillRect(0,0,1024,512);
  c.fillStyle = "#91270066";
  for (let y=0;y<512;y+=5) for (let x=0;x<1024;x+=5) c.fillRect(x+y%2*2,y,3,3);
  c.strokeStyle = "#241829";
  c.lineWidth = 9;
  for (const k of [-1,0,1]) {
    c.beginPath();
    for (let x=0;x<=1024;x++) c.lineTo(x,256+k*(112+60*Math.cos(x*pi/256)));
    c.stroke();
  }
  c.fillStyle = "#241829";
  for (let x=0;x<=1024;x+=512) c.fillRect(x-5,0,10,512);
});
const ball = mesh(new T.SphereGeometry(radius,64,48),new T.MeshStandardMaterial({map:leather}),0,0,0);
scene.add(new T.HemisphereLight(0xfffaff,0xa386bb,1.55));
const light = new T.DirectionalLight(0xffe2ba,2.6);
light.position.set(-4,6,3);
scene.add(light);
const shadow = mesh(new T.CircleGeometry(.18,32),new T.MeshBasicMaterial({color:0x16112e,transparent:true,opacity:.45}),0,.005,0);
shadow.rotation.x = -pi/2;
const dots = Array.from({length:20},()=>mesh(new T.SphereGeometry(.019,10,8),flat(0xffffff),0,0,0));

const start = vec(0,1.27,4.2);
const velocity = vec();
const gravity = 9.81;
let drag, flying, scored, age, makes=0, shots=0, streak=0;
function ready() {
  flying = scored = false;
  drag = null;
  ball.position.copy(start);
  ball.rotation.set(.14,-pi/2+.18,-.31);
  dots.forEach(dot => dot.visible=false);
  $("result").textContent = "";
  document.querySelector("footer").hidden = false;
  $("hint").hidden = false;
  $("meter").hidden = true;
}
function stats() {
  $("made").textContent = makes;
  $("shots").textContent = shots;
  $("streak").textContent = streak;
}
document.querySelector("button").onclick = () => {
  makes = shots = streak = 0;
  stats();
  ready();
};
function aim(e) {
  if (drag?.id !== e.pointerId) return;
  const scale = Math.min(innerHeight*.46,innerWidth*.75);
  const power = T.MathUtils.clamp((drag.y-e.clientY)/scale,0,1);
  const side = T.MathUtils.clamp((e.clientX-drag.x)/scale,-1,1);
  drag.power = power;
  $("marker").style.left = `${power*100}%`;
  velocity.set(side*2.4, 6.685+(power-.68)*2, -4.2-(power-.68)*3);
  dots.forEach((dot,i) => {
    const t = (i+1)*.05;
    dot.visible = true;
    dot.position.copy(start).addScaledVector(velocity,t);
    dot.position.y -= gravity*t*t/2;
  });
}
canvas.onpointerdown = e => {
  if (flying || drag || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag = {id:e.pointerId,x:e.clientX,y:e.clientY};
  $("hint").hidden = true;
  $("meter").hidden = false;
  aim(e);
};
canvas.onpointermove = aim;
canvas.onlostpointercapture = e => {
  if (drag?.id === e.pointerId) ready();
};
canvas.onpointerup = e => {
  if (drag?.id !== e.pointerId) return;
  aim(e);
  if (drag.power < .06) return ready();
  drag = null;
  flying = true;
  age = 0;
  shots++;
  stats();
  dots.forEach(dot => dot.visible=false);
  $("meter").hidden = true;
  document.querySelector("footer").hidden = true;
};

function step(dt) {
  const p = ball.position;
  const oldY = p.y;
  age += dt;
  p.addScaledVector(velocity,dt);
  p.y -= gravity*dt*dt/2;
  velocity.y -= gravity*dt;
  ball.rotation.x += 6*dt;
  if (velocity.z<0 && p.z-radius<=board && p.z>board && Math.abs(p.x)<.93+radius && Math.abs(p.y-3.47)<.56+radius) {
    p.z = board+radius;
    velocity.z *= -.65;
  }
  const distance = Math.hypot(p.x,p.z);
  if (distance && Math.abs(p.y-height)<radius+.018) {
    const normal = vec(p.x*(1-rim/distance),p.y-height,p.z*(1-rim/distance));
    const overlap = radius+.018-normal.length();
    if (overlap>0) {
      normal.normalize();
      p.addScaledVector(normal,overlap);
      const speed = velocity.dot(normal);
      if (speed<0) velocity.addScaledVector(normal,-1.58*speed);
    }
  }
  if (!scored && oldY>=height && p.y<height && distance<rim) {
    scored = true;
    velocity.x *= .2;
    velocity.z *= .2;
    makes++;
    streak++;
    stats();
    $("result").textContent = "BUCKET!";
  }
  if (p.y<radius) {
    p.y = radius;
    velocity.y *= -.54;
    if (!scored) {
      streak = 0;
      stats();
      $("result").textContent = "MISS";
    }
  }
  if (age>2.3) ready();
}
ready();
let last = performance.now();
renderer.setAnimationLoop(now => {
  let dt = Math.min(.15,(now-last)/1000);
  last = now;
  while (flying && dt>0) {
    const slice = Math.min(dt,1/180);
    step(slice);
    dt -= slice;
  }
  shadow.position.set(ball.position.x,.005,ball.position.z);
  shadow.visible = flying && ball.position.z > -1.6;
  renderer.render(scene,camera);
});
