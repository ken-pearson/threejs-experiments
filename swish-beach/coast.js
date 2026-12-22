// Draw the distant scenery once, in screen space, behind the 3D court.
export function coast(c) {
  const { width: w, height: h } = c.canvas;
  const horizon = h * .555;
  const random = (a,b) => a + Math.random()*(b-a);
  function gradient(y, end, colors) {
    const g = c.createLinearGradient(0,y,0,end);
    colors.forEach((color,i) => g.addColorStop(i/(colors.length-1),color));
    c.fillStyle = g;
    c.fillRect(0,y,w,end-y);
  }
  function line(x,y,u,v,color,size) {
    c.strokeStyle = color;
    c.lineWidth = size;
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(u,v);
    c.stroke();
  }
  gradient(0,horizon,["#569bce","#8ec6e5","#cbe3ef","#fff2d8"]);
  const glow = c.createRadialGradient(w*.26,h*.32,0,w*.26,h*.32,h*.47);
  glow.addColorStop(0,"#ffffee");
  glow.addColorStop(.06,"#fffbe7");
  glow.addColorStop(.12,"#fff8da99");
  glow.addColorStop(1,"#ffefd400");
  c.fillStyle = glow;
  c.fillRect(0,0,w,horizon);
  for (let i=0;i<38;i++) {
    const x = Math.random()*w, y = random(130,590);
    for (let j=0;j<95;j++) {
      c.fillStyle = "rgba(255,252,240,.037)";
      c.beginPath();
      const dx = random(-130,130);
      c.ellipse(x+dx,y+Math.sin(dx/60)*10+random(-8,8),random(12,90),random(2,16),-.06,0,2*Math.PI);
      c.fill();
    }
  }
  for (let i=0;i<2;i++) {
    c.beginPath();
    c.moveTo(w,horizon);
    for (let x=w;x>w*.42;x-=3) {
      const slope = Math.max(0,x/w-.47-i*.14);
      c.lineTo(x,horizon-slope*(190+26*Math.sin(x*.02)+12*Math.sin(x*.063)+random(0,6)));
    }
    c.fillStyle = i ? "#93adb7" : "#b5c6cd";
    c.fill();
  }
  gradient(horizon,h*.69,["#4886a0","#4b9cb2","#68c2c4","#edf7e8"]);
  for (let i=0;i<14000;i++) {
    const x = Math.random()*w, y = random(horizon,h*.69);
    const glint = Math.abs(x-w*.26)<random(0,175);
    c.fillStyle = glint ? "#fffadcbb" : Math.random()<.5 ? "#ffffff44" : "#164a6829";
    c.fillRect(x,y,random(1,18),random(.4,2));
  }
  gradient(h*.69,h,["#d7ba91","#f5dcb7","#cfaf82"]);
  for (let i=0;i<7000;i++) {
    c.fillStyle = "#7c553520";
    c.fillRect(Math.random()*w,random(h*.69,h),random(1,5),1);
  }
  for (let i=0;i<4;i++) {
    for (let x=0;x<w;x+=2) {
      const y = h*.68-i*24+Math.sin(x*.012+i*3)*5+random(-2,2);
      c.fillStyle = "#fffdf2ba";
      c.fillRect(x,y,3,random(1,10-i*2));
    }
  }
  // Lifeguard tower and access ramp.
  c.save();
  c.translate(w*.71,h*.715);
  c.scale(Math.min(1,w/1450),Math.min(1,w/1450));
  for (const x of [-46,46]) line(x,0,x*.8,-78,"#526771",7);
  line(5,-72,129,0,"#8da1a1",10);
  line(5,-94,129,-22,"#eff3e8",3);
  c.fillStyle = "#7eb3c1";
  c.fillRect(-54,-138,108,68);
  c.fillStyle = "#315566";
  c.fillRect(-49,-133,98,23);
  c.fillRect(-66,-76,132,7);
  c.fillStyle = "#f9faf0";
  c.fillRect(-65,-144,130,7);
  c.fillRect(-6,-136,4,26);
  c.font = "bold 14px Arial";
  c.fillText("VENICE",-27,-87);
  line(34,-145,34,-187,"#68747e",2);
  line(35,-181,66,-177,"#e5513e",13);
  c.restore();

  function palm(x,scale,lean) {
    c.save();
    c.translate(x,h*.745);
    c.scale(scale,scale);
    for (let j=0;j<480;j+=2) {
      const center = lean*(1-(1-j/480)**2);
      const r = 14-j/60+random(0,2);
      line(center-r,-j,center+r,-j,"#493e35",4);
      line(center-r,-j,center+random(-4,4),-j,`hsl(30 18% ${random(33,55)}%)`,3);
    }
    c.translate(lean,-480);
    for (let i=0;i<32;i++) {
      c.save();
      c.scale(i%2 ? 1 : -1,1);
      c.rotate(random(-1.3,1.45));
      const length = random(95,200), bend = random(35,95);
      const hue = random(66,110), tone = random(14,31);
      for (let j=0;j<100;j++) {
        const t = j/100, x = t*length, y = bend*t*t;
        const size = Math.sin(Math.PI*t)**.6*random(14,43);
        line(x,y,x+size,y+size*(j%2 ? 1.3 : -.42)+random(-4,5),
          `hsl(${hue} 30% ${tone+random(-5,6)}%)`,random(1.2,3));
      }
      line(0,0,length*.4,bend*.12,"#565532",3);
      c.restore();
    }
    c.restore();
  }
  const size = Math.min(1,w/1300);
  palm(w*.19,.58*size,-46);
  palm(w*.83,.69*size,60);
  palm(w*.04,1.21*size,88);
  palm(w*.955,1.06*size,-58);
}
