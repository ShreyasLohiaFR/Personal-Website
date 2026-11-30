import { createQueue, startQueue, advanceQueue, JOB_COUNT } from './simulation.mjs';

const canvas = document.querySelector('#system-canvas');
const controls = document.querySelector('#model-controls');
const run = document.querySelector('#run-jobs');
const reset = document.querySelector('#reset-jobs');
const status = document.querySelector('#model-status');
const fallback = document.querySelector('.scene-fallback');

if (canvas && controls && run && reset && status && fallback) {
  const ctx = canvas.getContext('2d');
  if (ctx) mount(ctx);
}

function mount(ctx) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let state = createQueue();
  let running = false;
  let frame = 0;
  let previous = 0;
  let yaw = -0.65;
  let targetYaw = yaw;
  let lastStatus = '';
  let width = 0;
  let height = 0;

  const view = ([x, y, z]) => {
    const a = x * Math.cos(yaw) - z * Math.sin(yaw);
    const b = x * Math.sin(yaw) + z * Math.cos(yaw);
    const tilt = 0.47;
    return [a, y * Math.cos(tilt) - b * Math.sin(tilt), y * Math.sin(tilt) + b * Math.cos(tilt)];
  };

  const project = point => {
    const [x, y, z] = view(point);
    const scale = Math.min(width, height) / 8.6 * 10 / (10 - z);
    return [width * .5 + x * scale, height * .48 - y * scale, z];
  };

  const path = (points, color, close = false) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    if (close) ctx.closePath();
    ctx.strokeStyle = color;
    ctx.stroke();
  };

  const faces = [];
  // Six faces of a cuboid, projected from world coordinates each frame.
  function box(x, y, z, w, h, d, colors) {
    const v = [
      [x-w/2,y-h/2,z-d/2], [x+w/2,y-h/2,z-d/2],
      [x+w/2,y+h/2,z-d/2], [x-w/2,y+h/2,z-d/2],
      [x-w/2,y-h/2,z+d/2], [x+w/2,y-h/2,z+d/2],
      [x+w/2,y+h/2,z+d/2], [x-w/2,y+h/2,z+d/2]
    ].map(project);
    const sides = [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]];
    sides.forEach((indices, i) => {
      const p = indices.map(index => v[index]);
      const area = (p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);
      if (area <= 0) return;
      faces.push({ points:p, color:colors[i], depth:p.reduce((sum, point) => sum+point[2],0)/4 });
    });
  }

  const metal = ['#364c3c','#263b30','#3f5445','#5b715e','#8da087','#26382d'];
  const dark = ['#273a30','#1c2c25','#34483a','#4a5f4d','#647963','#1b2b23'];
  const light = ['#73936b','#506d4a','#8baa7d','#b0cba2','#d9e9ce','#4a6544'];
  function draw() {
    ctx.clearRect(0,0,width,height);
    const background = ctx.createRadialGradient(width*.52,height*.42,0,width*.52,height*.42,width*.64);
    background.addColorStop(0,'#26372b');
    background.addColorStop(1,'#111a15');
    ctx.fillStyle=background;
    ctx.fillRect(0,0,width,height);
    ctx.lineWidth=0.8;
    for(let i=-4;i<=4;i++){
      path([project([i,-1.38,-4]),project([i,-1.38,4])],'#47604b50');
      path([project([-4,-1.38,i]),project([4,-1.38,i])],'#47604b50');
    }
    for(const x of [-2.5,2.5]){
      path([[0,-1.25,0],[x,-1.25,0],[x,-1.25,1.5]].map(project),'#99b18b');
    }
    faces.length=0;
    // Central queue: stepped aluminium-like plates and six slots.
    box(0,-1.2,0,2.5,.22,2.15,dark);
    box(0,-.92,0,2.2,.27,1.85,metal);
    box(0,-.58,0,2,.25,1.65,dark);
    box(0,-.25,0,1.85,.23,1.45,metal);
    for(let i=0;i<6;i++){
      const x=(i%3-1)*.47, z=(Math.floor(i/3)-.5)*.52;
      box(x,-.07,z,.33,.10,.35,dark);
      if(i<state.waiting.length) box(x,.07,z,.29,.19,.31,light);
    }
    // Independent worker towers; their illuminated caps indicate an active lease.
    for(let i=0;i<2;i++){
      const x=i===0?-2.5:2.5;
      box(x,-1.18,1.5,1.4,.20,1.55,dark);
      for(let level=0;level<3;level++) box(x,-.83+level*.37,1.5,1.18,.26,1.30,metal);
      box(x,.36,1.5,.95,.16,1.07,state.active[i]?light:dark);
      if(state.active[i]){
        const progress=1-state.active[i].left/state.active[i].ms;
        box(x,.54+progress*.35,1.5,.31,.18,.33,light);
      }
    }
    // Completed job tiles accumulate behind the queue.
    box(0,-1.24,-2.48,2.5,.15,1.0,dark);
    for(let i=0;i<state.done;i++) box((i%3-1)*.65,-1.06,-2.48+(Math.floor(i/3)-.5)*.42,.49,.16,.33,light);
    faces.sort((a,b)=>a.depth-b.depth);
    for(const face of faces){
      ctx.beginPath();
      face.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();
      ctx.fillStyle=face.color;
      ctx.fill();
      ctx.strokeStyle='#a0b59a55';
      ctx.lineWidth=.65;
      ctx.stroke();
    }
    ctx.fillStyle='#becfba';
    ctx.font='10px monospace';
    ctx.textAlign='center';
    for(const [label, point] of [['QUEUE',[0,1.2,0]],['W1',[-2.5,1.2,1.5]],['W2',[2.5,1.2,1.5]],['RESULTS',[0,-1.15,-3.15]]]){
      const [x,y]=project(point);
      ctx.fillText(label,x,y);
    }
  }

  function updateStatus(){
    const message = running
      ? state.waiting.length+' queued · '+state.active.filter(Boolean).length+' running · '+state.done+' completed'
      : state.done===JOB_COUNT ? '6 of 6 jobs completed in the illustrative model.' : 'Ready. Two simulated workers, one shared queue.';
    if(message!==lastStatus){status.textContent=message;lastStatus=message;}
    run.disabled=running;
  }

  function render(now){
    frame=0;
    if(running){
      const elapsed=previous ? now-previous : 0;
      state=advanceQueue(state,elapsed);
      if(state.done===JOB_COUNT) running=false;
    }
    previous=now;
    yaw=motion.matches?-.65:yaw+(targetYaw-yaw)*.15;
    draw();
    updateStatus();
    if(running || Math.abs(yaw-targetYaw)>.002 && !motion.matches) requestDraw();
    else previous=0;
  }

  function requestDraw(){
    if(!frame) frame=requestAnimationFrame(render);
  }

  function resize(){
    const rect=canvas.getBoundingClientRect();
    width=rect.width;
    height=rect.height;
    if(!width || !height) return;
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(width*dpr);
    canvas.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    draw();
  }

  canvas.hidden=false;
  fallback.hidden=true;
  controls.hidden=false;
  resize();
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize',resize);
  canvas.addEventListener('pointermove',event=>{
    if(motion.matches || event.pointerType==='touch') return;
    const rect=canvas.getBoundingClientRect();
    targetYaw=-.65+(event.clientX-rect.left-rect.width/2)/rect.width*.8;
    requestDraw();
  });
  canvas.addEventListener('pointerleave',()=>{targetYaw=-.65;requestDraw();});
  run.addEventListener('click',()=>{
    state=startQueue();
    state=advanceQueue(state,motion.matches?10000:0);
    running=state.done<JOB_COUNT;
    previous=0;
    updateStatus();
    requestDraw();
  });
  reset.addEventListener('click',()=>{
    state=createQueue();
    running=false;
    previous=0;
    updateStatus();
    requestDraw();
  });
  motion.addEventListener('change',()=>{
    if(motion.matches && running){state=advanceQueue(state,10000);running=false;}
    targetYaw=-.65;
    requestDraw();
  });
}
