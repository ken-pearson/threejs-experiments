import * as T from "https://cdn.jsdelivr.net/npm/three@0.183.1/build/three.module.js";
import { coast } from "./coast.js";

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(54, 1, 0.01, 100);
camera.position.set(0, 1.65, 6);
camera.rotation.x = 0.08;
const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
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

function resize() {
  camera.aspect = innerWidth / innerHeight;
  const width = Math.round(T.MathUtils.clamp(camera.aspect*1200,720,3200));
  if (scene.background?.image.width !== width) {
    scene.background?.dispose();
    scene.background = texture(width,1200,coast);
  }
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
const paint = color => new T.MeshStandardMaterial({color,roughness:.62});
function box(w,h,d,color,x,y,z) {
  const obj = mesh(new T.BoxGeometry(w,h,d),paint(color),x,y,z);
  obj.castShadow = obj.receiveShadow = true;
  return obj;
}
const court = texture(2048, 2048, c => {
  c.scale(128,128);
  c.translate(8,1.6);
  c.fillStyle = "#45888b";
  c.fillRect(-8,-1.6,16,16);
  c.fillStyle = "#bb6250";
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
  c.resetTransform();
  const surface = c.getImageData(0,0,2048,2048);
  for (let i=0;i<surface.data.length;i+=4) {
    const grit = (Math.random()-.5)*52;
    for (let j=0;j<3;j++) surface.data[i+j] += grit;
  }
  c.putImageData(surface,0,0);
  for (let i=0;i<2500;i++) {
    c.strokeStyle = i%2 ? "#ffecd61c" : "#32221f20";
    c.lineWidth = Math.random()*3;
    c.beginPath();
    c.arc(Math.random()*2048,Math.random()*900,10+Math.random()*40,i,i+.6);
    c.stroke();
  }
});
court.anisotropy = 8;
const floor = mesh(new T.PlaneGeometry(16,16),new T.MeshStandardMaterial({map:court,roughness:.94}),0,0,6.4);
floor.rotation.x = -pi/2;
floor.receiveShadow = true;

const steel = 0x21213c;
const fence = texture(64,64,c => {
  c.strokeStyle = "#12355255";
  c.lineWidth = 3;
  c.moveTo(0,0); c.lineTo(64,64); c.moveTo(64,0); c.lineTo(0,64); c.stroke();
});
fence.wrapS = fence.wrapT = T.RepeatWrapping;
fence.repeat.set(100,12);
mesh(new T.PlaneGeometry(20,1),new T.MeshBasicMaterial({map:fence,transparent:true}),0,.5,-1.6);
for (let i=-4;i<=4;i++) box(.04,1,.04,steel,i*2.4,.5,-1.6);
box(20,.035,.035,steel,0,1,-1.6);

const height = 3.05, rim = .239, tube = .011, radius = .12, board = -.4;
box(.18,3.5,.18,steel,0,1.75,-1.36);
box(.16,.16,1,steel,0,3.42,-.9);
const glass = new T.MeshPhongMaterial({color:0x9dd6ec,transparent:true,opacity:.29,depthWrite:false});
mesh(new T.BoxGeometry(1.83,1.07,.03),glass,0,3.47,board-.015);
for (const side of [-1,1]) {
  box(.04,1.1,.06,steel,side*.9,3.47,board-.03);
  box(1.84,.04,.06,steel,0,3.47+side*.53,board-.03);
  box(.04,.47,.01,0xffffff,side*.3,3.28,board+.005);
  box(.64,.04,.01,0xffffff,0,3.28+side*.215,board+.005);
  for (const y of [2.99,3.95])
    mesh(new T.SphereGeometry(.014,8,6),paint(0x666c72),side*.85,y,board);
}
box(.18,.055,.18,0xd44228,0,height,-.31);
const ring = mesh(new T.TorusGeometry(rim,tube,16,96),paint(0xff4714),0,height,0);
ring.rotation.x = pi/2;
ring.castShadow = true;
const cords = [];
for (let i=0;i<16;i++) for (const direction of [-1,1]) {
  function point(j) {
    const a = (i+direction*j/2)*pi/8;
    const r = .125+(rim-.125)*(1-j/6)**2;
    return vec(r*Math.cos(a),-j*.067,r*Math.sin(a));
  }
  for (let j=0;j<6;j++) cords.push(point(j),point(j+1));
}
const net = new T.LineSegments(new T.BufferGeometry().setFromPoints(cords),new T.LineBasicMaterial({color:0xfff8ee}));
net.position.y = height;
scene.add(net);

const leather = texture(1024,512,c => {
  c.fillStyle = "#9e3d13";
  c.fillRect(0,0,1024,512);
  for (let y=0;y<512;y+=4) for (let x=0;x<1024;x+=4) {
    c.fillStyle = `hsl(${19+Math.random()*4} 82% ${41+Math.random()*10}%)`;
    c.beginPath();
    c.arc(x+y%8/2,y,1.95,0,2*pi);
    c.fill();
  }
  c.strokeStyle = "#221c19";
  c.lineWidth = 7;
  for (const k of [-1,0,1]) {
    c.beginPath();
    for (let x=0;x<=1024;x++) c.lineTo(x,256+k*(112+60*Math.cos(x*pi/256)));
    c.stroke();
  }
  c.fillStyle = "#221c19";
  for (let x=0;x<=1024;x+=512) c.fillRect(x-4,0,8,512);
});
const ball = mesh(new T.SphereGeometry(radius,64,48),new T.MeshStandardMaterial({
  map:leather,bumpMap:leather,bumpScale:.0018,roughness:.68
}),0,0,0);
ball.castShadow = true;
scene.add(new T.HemisphereLight(0xe2f3ff,0xe1b69a,1.85));
const light = new T.DirectionalLight(0xffecd2,3.1);
light.position.set(-5,8,-4);
light.castShadow = true;
light.shadow.mapSize.set(2048,2048);
Object.assign(light.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.1,far:22});
light.shadow.camera.updateProjectionMatrix();
light.shadow.normalBias = .008;
light.shadow.bias = -.00015;
light.shadow.radius = 3;
scene.add(light);
const dots = Array.from({length:20},()=>mesh(new T.SphereGeometry(.019,10,8),flat(0xffffff),0,0,0));

const start = vec(0,1.27,4.2);
const velocity = vec();
const spin = vec();
const boardBounds = new T.Box3(vec(-.92,2.92,board-.06),vec(.92,4.02,board));
const bracket = new T.Box3(vec(-.09,height-.0275,-.4),vec(.09,height+.0275,-.22));
const post = new T.Box3(vec(-.09,0,-1.45),vec(.09,3.5,-1.27));
const fenceBounds = new T.Box3(vec(-10,0,-1.62),vec(10,1,-1.58));
const gravity = 9.81;
let floorHit, netTime, netSwing, bank, rimHit;
let drag, flying, scored, age, makes=0, shots=0, streak=0;
function ready() {
  flying = scored = false;
  drag = null;
  ball.position.copy(start);
  ball.rotation.set(.14,-pi/2+.18,-.31);
  net.rotation.set(0,0,0);
  net.scale.y = 1;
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
  floorHit = netTime = null;
  bank = rimHit = false;
  spin.set(4*pi,0,0);
  shots++;
  stats();
  dots.forEach(dot => dot.visible=false);
  $("meter").hidden = true;
  document.querySelector("footer").hidden = true;
};

// Contact impulses per unit mass. A hollow ball has I = 2/3 m r².
function rebound(normal, overlap, restitution, friction) {
  if (overlap<=0) return false;
  normal.normalize();
  ball.position.addScaledVector(normal,overlap);
  const speed = velocity.dot(normal);
  if (speed>=0) return false;
  const impulse = -(1+restitution)*speed;
  const arm = normal.clone().multiplyScalar(-radius);
  const slip = vec().crossVectors(spin,arm).add(velocity).addScaledVector(normal,-speed);
  slip.multiplyScalar(-.4).clampLength(0,friction*impulse);
  velocity.addScaledVector(normal,impulse).add(slip);
  spin.addScaledVector(arm.cross(slip),1.5/(radius*radius));
  return true;
}
const contact = vec();
function hitBox(bounds,restitution) {
  const p = ball.position;
  const normal = bounds.clampPoint(p,contact).sub(p).negate();
  return rebound(normal,radius-normal.length(),restitution,.26);
}
function step(dt) {
  const p = ball.position;
  const oldY = p.y;
  age += dt;
  p.addScaledVector(velocity,dt);
  p.y -= gravity*dt*dt/2;
  velocity.y -= gravity*dt;
  ball.rotateOnWorldAxis(spin.clone().normalize(),spin.length()*dt);
  if (hitBox(boardBounds,.73)) bank = true;
  if (hitBox(bracket,.66)) rimHit = true;
  hitBox(post,.55);
  hitBox(fenceBounds,.32);
  const distance = Math.hypot(p.x,p.z);
  if (distance && Math.abs(p.y-height)<radius+tube) {
    const normal = vec(p.x*(1-rim/distance),p.y-height,p.z*(1-rim/distance));
    if (rebound(normal,radius+tube-normal.length(),.66,.32)) rimHit = true;
  }
  if (!scored && floorHit===null && oldY>=height && p.y<height && Math.hypot(p.x,p.z)<rim) {
    scored = true;
    netTime = age;
    netSwing = velocity.clone().multiplyScalar(.09);
    makes++;
    streak++;
    stats();
    $("result").textContent = bank ? "BANK!" : rimHit ? "BUCKET!" : "SWISH!";
  }
  if (netTime!==null) {
    const t = age-netTime;
    const sway = Math.sin(18*t)*Math.exp(-5*t);
    net.rotation.x = -netSwing.z*sway;
    net.rotation.z = netSwing.x*sway;
    net.scale.y = 1+.36*sway;
    if (p.y>height-.41 && p.y<height) {
      velocity.x -= (velocity.x*24+p.x*150)*dt;
      velocity.z -= (velocity.z*24+p.z*150)*dt;
      velocity.y *= Math.exp(-2.6*dt);
    }
  }
  const landed = p.y<radius && p.z>=-1.6;
  if (landed) {
    rebound(vec(0,1,0),radius-p.y,.78,.58);
  }
  if (floorHit===null && (landed || p.y<0 || age>4)) {
    floorHit = age;
    if (!scored) {
      streak = 0;
      stats();
      $("result").textContent = "MISS";
    }
  }
  if (floorHit!==null && age-floorHit>.85) ready();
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
  renderer.render(scene,camera);
});
