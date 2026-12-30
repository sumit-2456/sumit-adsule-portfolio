const theme = document.querySelector('#theme');
theme.onclick = () => {
  theme.textContent = document.body.classList.toggle('light') ? '☾' : '☼';
};
const track = document.querySelector('main');
const panels = Array.from(track.children);
let initialized = false;
let lap = 0, edges = [], phase = 0;
const end = () => lap - track.clientWidth;
let viewport, diameter, center;
function measureLoop() {
  const fraction = lap ? phase/lap : 0;
  stop();
  lap = 0;
  edges = panels.map(panel => lap += panel.getBoundingClientRect().width);
  viewport = track.clientWidth;
  diameter = Math.max(1,disc.offsetWidth);
  center = disc.parentElement.offsetLeft + (diameter-viewport)/2;
  position = target = fraction*lap;
  render();
}
function navigateTo(point) {
  glide(point + Math.round((position-point)/lap)*lap);
}
const disc = document.querySelector('.disc');
const quotePath = disc.querySelector('textPath');
const journey = document.querySelector('#journey');
let rimPixels, rimSize, spinDegrees = 0, tiltDegrees = 0;
const gradient = document.querySelector('#rimColors');
const stops = Array.from({length:37},(_,i)=>{
  const stop = document.createElementNS('http://www.w3.org/2000/svg','stop');
  const theta = Math.PI * (i/36-1);
  stop.setAttribute('offset',(1+Math.cos(theta))/2);
  gradient.append(stop);
  return {stop,theta};
});
// Sample the same ray as each letter, lifting dark shades for legibility.
// The SVG and disc share the drag transform, so drag is already accounted for.
let lastRimAngle = Infinity;
function paintRim() {
  if (!rimPixels) return;
  const degrees = spinDegrees + tiltDegrees;
  if (Math.abs(degrees-lastRimAngle)<.6) return;
  lastRimAngle = degrees;
  const rotation = degrees*Math.PI/180;
  for (const {stop,theta} of stops) {
    const x = Math.floor(rimSize*(.5+.47*Math.cos(theta-rotation)));
    const y = Math.floor(rimSize*(.5+.47*Math.sin(theta-rotation)));
    const k = 4*(y*rimSize+x);
    const r=rimPixels[k],g=rimPixels[k+1],b=rimPixels[k+2];
    const peak = Math.max(r,g,b,1);
    const channel = v => Math.round(106+v/peak*140+v*.15);
    stop.setAttribute('stop-color','rgb('+[channel(r),channel(g),channel(b)].join(',')+')');
  }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let target = 0, position = 0, previous = 0, frame = 0;

const projects = document.querySelector('#projects');

const projectStart = () => Math.min(end(), projects.offsetLeft + (compactLayout.matches ? projects.firstElementChild.offsetLeft + (projects.firstElementChild.offsetWidth-track.clientWidth)/2 : 0));
const compactLayout = matchMedia('(max-width:900px)');
document.querySelector('#tryDisc').onclick = () => navigateTo(center);
document.querySelector('.flats').innerHTML = Array.from({length:24},(_,n)=>'<span style="--n:'+n+'"></span>').join('');
function render() {
  // Keep one physical copy of each panel. Reposition it only offscreen.
  phase = ((position % lap) + lap) % lap;
  panels.forEach((panel,i) => {
    const shift = (edges[i] <= phase ? lap : 0) - phase;
    panel.style.transform = 'translate3d(' + shift + 'px,0,0)';
  });
  const travel = phase >= edges[1] ? phase-lap : phase;
  const offset = (travel-center) / diameter;
  journey.style.opacity = Math.min(1,Math.max(0,(Math.abs(offset)-.42)*4));
  if (initialized) syncMotionPanel();
  if (Math.abs(travel-center) > viewport/2+diameter*.68) return;
  const progress = travel / Math.max(1,center);
  spinDegrees = reduced.matches ? 0 : progress * 240;
  disc.style.setProperty('--spin', spinDegrees + 'deg');
  paintRim();
  disc.style.setProperty('--light', (reduced.matches ? 0 : Math.max(0,Math.min(1,progress))*55) + 'deg');

  const arcPosition = Math.max(-40,Math.min(140,50-offset*82));
  quotePath.setAttribute('startOffset', (reduced.matches ? 50 : arcPosition)+'%');
}
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
}
function animate(now) {
  const dt = Math.max(1, Math.min(64, now - previous));
  previous = now;
  position += (target - position) * (1 - Math.exp(-dt / 105));
  if (Math.abs(target - position) < .45 || reduced.matches) position = target;
  render();
  frame = position === target ? 0 : requestAnimationFrame(animate);
}
function glide(destination) {
  target = destination;
  if (frame) return;

  previous = performance.now();
  frame = requestAnimationFrame(animate);
}
window.addEventListener('wheel', event => {
  if (event.ctrlKey || !event.cancelable) return;
  event.preventDefault();
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  const unit = [1, 14, 110][event.deltaMode];
  glide((frame ? target : position) + Math.max(-95,Math.min(95,delta * unit * .62)));
}, {passive:false});
track.addEventListener('pointerdown', stop);
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (['ArrowRight','ArrowLeft','Home','End'].includes(event.key)) {
    event.preventDefault();
    if (event.key.startsWith('Arrow')) {
      const distance = Math.min(55,track.clientWidth*.1);
      glide((frame ? target : position) + (event.key==='ArrowRight' ? distance : -distance));
    } else navigateTo(event.key==='End'?end():0);
  }
});
let pan = null, panFrame = 0;
track.addEventListener('pointerdown',e=>{
  if (!e.isPrimary || e.button !== 0 || e.target.closest('.disc')) return;
  pan = {id:e.pointerId,x:e.clientX,y:e.clientY,at:position,
         time:e.timeStamp,axis:null,velocity:0};
});
track.addEventListener('pointermove',e=>{
  if (!pan || pan.id!==e.pointerId) return;
  const dx=pan.x-e.clientX,dy=pan.y-e.clientY;
  if (!pan.axis) {
    if (Math.hypot(dx,dy)<5) return;
    pan.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
    track.setPointerCapture(e.pointerId);
    track.classList.add('panning');
  }
  const old=position;
  position=pan.at+(pan.axis==='x'?dx:dy);
  if (!panFrame) panFrame=requestAnimationFrame(()=>{ panFrame=0; render(); });
  const dt=Math.max(5,e.timeStamp-pan.time);
  pan.velocity=.55*pan.velocity+.45*(position-old)/dt;
  pan.time=e.timeStamp;
});
function finishPan(e) {
  if (e.type==='lostpointercapture' && e.target!==track) return;
  if (!pan || e.pointerId!==pan.id) return;
  const last=pan;
  pan=null;
  track.classList.remove('panning');
  if (last.axis && e.type==='pointerup' && !reduced.matches && e.timeStamp-last.time<75) {
    glide(position+Math.max(-160,Math.min(160,last.velocity*105)));
  }
}
for(const type of ['pointerup','pointercancel','lostpointercapture']) track.addEventListener(type,finishPan);
track.addEventListener('dragstart', e=>e.preventDefault());
window.addEventListener('resize', measureLoop);
reduced.addEventListener('change', render);
measureLoop();
// Build the optical surface once. Only the disc and its highlight move on scroll.
function createTexture(size) {
  const data = new Uint8ClampedArray(size*size*4);
  const falloff = Float32Array.from({length:4096}, (_,i) => Math.exp(-((i/1024)**2)));
  const wave = (x,w) => falloff[Math.floor(Math.abs(x/w)*1024)] || 0;
  const {sin,cos,PI} = Math;
  const beams = [[-25,1,1],[154,.93,-1],[248,.62,1],[64,.48,-1]];
  // Sample radial streaks at two scales to soften the edges of the light bands.
  const rays = Float32Array.from({length:4096},(_,i)=>
    1+.033*sin(i*1.74)+.052*sin(i*.347)+.04*sin(i*.171)+.035*sin(i*.072));
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const u=(x+.5)*2/size-1,v=(y+.5)*2/size-1;
    const r=Math.sqrt(u*u+v*v);
    if(r>1 || r<.119) continue;
    const a=Math.atan2(v,u),deg=a*180/PI;
    const k=4*(y*size+x);
    const shine=sin(4*a+1.7)**8;
    let red=3+16*wave(deg+143,26),green=7+14*(1+sin(a*3)),blue=19+13*cos(4*a);
    if(r>.213 && r<.984){
      const streak=rays[Math.floor((a/PI+1)*2048)];
      for(const [axis,power,sign] of beams){
        let d=((deg-axis+540)%360-180)*sign;
        if(Math.abs(d)>64)continue;
        const spread=7+14*r;
        const t=(d+8*(1-r))/spread;
        const gain=power*streak*(.48+.59*r);
        const white=wave(t+.28,.085)*225+wave(t+.28,.26)*64;
        red+=gain*(white+191*wave(t-.24,.34)+110*wave(t+.04,.15)+38*wave(t-.74,.55));
        green+=gain*(white+142*wave(t+.12,.25)+75*wave(t+.62,.54)+36*wave(t+1.32,.16));
        blue+=gain*(white+146*wave(t+.5,.29)+81*wave(t-.82,.3)+44*wave(t+1,.78));
      }
      const groove=1+.023*sin(r*1680)+.012*sin(r*500);
      const glint=shine*wave(r-.974,.011)*38;
      red=red*groove+glint;green=green*groove+glint;blue=blue*groove+glint;
    }else{
      const ring=(c,w)=>wave(r-c,w);
      const light=10+42*shine+(.28+.72*shine)*(210*ring(.122,.003)+95*ring(.137,.002)+80*ring(.186,.004)+192*ring(.202,.002)+155*ring(.212,.002)+185*ring(.988,.003)+210*ring(.997,.002));
      red=light*.9;green=light;blue=light*1.1;
      if(r>.14 && r<.18)data[k+3]=125;
    }
    data[k]=red;data[k+1]=green;data[k+2]=blue;data[k+3] ||= 255;
  }
  return data;
}
const texture = document.createElement('canvas');
const size = Math.max(720,Math.min(1400,Math.ceil(diameter*devicePixelRatio)));
texture.width = texture.height = size;
disc.append(texture);
function showTexture(data) {
  texture.getContext('2d').putImageData(new ImageData(data,size,size),0,0);
  rimPixels=data;
  rimSize=size;
  paintRim();
  const thumbnail = document.querySelector('.vinyl canvas');
  thumbnail.getContext('2d').drawImage(texture,0,0,480,480);
}
// Keep the pixel loop off the UI thread, including during the first swipe.
function loadTexture() {
  const source = createTexture.toString() + '\nconst pixels=createTexture('+size+');postMessage(pixels,[pixels.buffer]);';
  const url = URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  let worker;
  function release() {
    worker?.terminate();
    URL.revokeObjectURL(url);
  }
  function fallback() {
    release();
    showTexture(createTexture(size));
  }
  try {
    worker = new Worker(url);
    worker.onmessage = ({data}) => { release(); showTexture(data); };
    worker.onerror = fallback;
  } catch { fallback(); }
}
loadTexture();

// Keep the light in screen coordinates while the grooves rotate underneath.
const surface = document.createElement('div');
surface.className = 'surface';
surface.append(disc.querySelector('canvas'));
disc.append(surface);
const reflection = document.createElement('div');
reflection.className = 'reflection';
surface.append(reflection);
let angle = 0;
function clearLight() {
  surface.style.transform = 'rotateX(0deg) rotateY(0deg)';
  reflection.style.opacity = '0';
  tiltDegrees=0; paintRim();
  disc.style.setProperty('--tilt','0deg');
  disc.style.setProperty('--tint','0deg');
}
function followLight(event) {
  if (event.pointerType === 'touch' || reduced.matches) return;
  const rect = disc.getBoundingClientRect();
  const x = 2 * (event.clientX - rect.left) / rect.width - 1;
  const y = 2 * (event.clientY - rect.top) / rect.height - 1;
  const radius = Math.hypot(x,y);
  if (radius < .12 || radius > 1) return clearLight();
  illuminate(x,y,radius);
}
function illuminate(x,y,radius) {
  surface.style.transform = 'rotateX(' + (-y * 6) + 'deg) rotateY(' + (x * 6) + 'deg)';
  const bearing = Math.atan2(y,x) * 180 / Math.PI + 90;
  angle += ((bearing - angle) % 360 + 540) % 360 - 180;
  reflection.style.transform = 'rotate(' + angle + 'deg)';
  reflection.style.opacity = .45 + radius * .5;
  tiltDegrees=x*14+y*19; paintRim();
  disc.style.setProperty('--tilt', tiltDegrees + 'deg');
  disc.style.setProperty('--tint', (y * 24 - x * 12) + 'deg');
}
disc.addEventListener('pointermove', followLight);
disc.addEventListener('pointerenter', followLight);
disc.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') clearLight(); });
disc.addEventListener('pointercancel', clearLight);
window.addEventListener('blur', clearLight);
reduced.addEventListener('change', clearLight);

// Angular velocity is in radians per second, independent of scroll rotation.
let grab = null, rotation = 0, speed = 0, coastFrame = 0, lastTick = 0;
function turn(delta) {
  rotation = (rotation + delta) % (2 * Math.PI);
  disc.style.setProperty('--drag', rotation + 'rad');
}
function brake() {
  cancelAnimationFrame(coastFrame);
  speed = 0;
}
function coast(now) {
  const dt = Math.max(0, now - lastTick) / 1000;
  lastTick = now;
  const decay = Math.exp(-1.65 * dt);
  turn(speed * (1 - decay) / 1.65);
  speed *= decay;
  if (Math.abs(speed) > .012) coastFrame = requestAnimationFrame(coast);
  else speed = 0;
}
function bearingAt(e) {
  const x = e.clientX - grab.x, y = e.clientY - grab.y;
  return Math.hypot(x,y) < grab.hole ? null : Math.atan2(y,x);
}
disc.addEventListener('pointerdown', e => {
  if (grab || e.button !== 0 || !e.isPrimary) return;
  brake();
  const box = disc.getBoundingClientRect();
  grab = {id:e.pointerId, x:box.left+box.width/2, y:box.top+box.height/2,
          hole:box.width*.06, time:e.timeStamp};
  grab.angle = bearingAt(e);
  disc.setPointerCapture(e.pointerId);
  disc.classList.add('dragging');
});
disc.addEventListener('pointermove', e => {
  if (grab?.id !== e.pointerId) return;
  const next = bearingAt(e);
  if (next !== null && grab.angle !== null) {
    const diff = next - grab.angle;
    const delta = Math.atan2(Math.sin(diff),Math.cos(diff));
    const dt = Math.max(.004,(e.timeStamp-grab.time)/1000);
    turn(delta);
    const instant = Math.max(-20,Math.min(20,delta/dt));
    speed += (instant-speed) * (1-Math.exp(-dt/.045));
  } else speed = 0;
  grab.angle = next;
  grab.time = e.timeStamp;
});
function releaseDisc(e) {
  if (!grab || (e.pointerId != null && grab.id !== e.pointerId)) return;
  const {id,time} = grab;
  grab = null;
  disc.classList.remove('dragging');
  if (disc.hasPointerCapture(id)) disc.releasePointerCapture(id);
  if (e.type !== 'pointerup' || reduced.matches) return brake();
  speed *= Math.exp(-Math.max(0,e.timeStamp-time-30)/35);
  lastTick = performance.now();
  if (Math.abs(speed) > .012) coastFrame = requestAnimationFrame(coast);
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  disc.addEventListener(type,releaseDisc);
}
window.addEventListener('blur',releaseDisc);
reduced.addEventListener('change',brake);


// Use the first reading as a neutral grip. Project gravity into screen axes
// so portrait and landscape gestures both follow the phone's visible edges.
const panel = document.querySelector('#motionPanel');
const motion = document.querySelector('#motion');
const statusText = document.querySelector('#motionStatus');
let enabled = false, neutral = null, sensorTimer;
function screenGravity(beta, gamma, orientation) {
  const rad = Math.PI/180, b = beta*rad, g = gamma*rad, a = orientation*rad;
  const x = Math.cos(b)*Math.sin(g), y = Math.sin(b);
  return [x*Math.cos(a)+y*Math.sin(a), y*Math.cos(a)-x*Math.sin(a)];
}
function onTilt({beta,gamma}) {
  if (!enabled || document.hidden || panel.hidden ||
      !Number.isFinite(beta) || !Number.isFinite(gamma)) return;
  const orientation = screen.orientation?.angle ?? window.orientation ?? 0;
  const [x,y] = screenGravity(beta,gamma,orientation);
  if (!neutral || neutral.orientation !== orientation) {
    clearTimeout(sensorTimer);
    neutral = {x,y,orientation};
    statusText.textContent = '';
    clearLight();
    return;
  }
  const dx = x-neutral.x, dy = y-neutral.y;
  const distance = Math.hypot(dx,dy);
  if (distance < .018) return clearLight();
  const strength = Math.min(1,(distance-.018)*3.2);
  illuminate(dx*strength/distance,dy*strength/distance,strength);
  reflection.style.opacity = Math.min(.95,strength*1.8);
}
function disableTilt(message = '') {
  enabled = false;
  neutral = null;
  clearTimeout(sensorTimer);
  window.removeEventListener('deviceorientation',onTilt);
  motion.textContent = 'Enable phone tilt';
  motion.setAttribute('aria-pressed','false');
  statusText.textContent = message;
  clearLight();
}
function syncMotionPanel() {
  const hidden = !navigator.maxTouchPoints || phase < center*.5 || phase > center+viewport*.45 || reduced.matches;
  if (hidden !== panel.hidden) {
    panel.hidden = hidden;
    neutral = null;
    if (hidden && enabled) clearLight();
  }
}
motion.onclick = async () => {
  if (enabled) return disableTilt();
  if (!window.isSecureContext) return disableTilt('Open the site over HTTPS to use phone tilt.');
  const sensor = window.DeviceOrientationEvent;
  if (!sensor) return disableTilt('Phone tilt is unavailable in this browser.');
  motion.disabled = true;
  try {
    if (typeof sensor.requestPermission === 'function' &&
        await sensor.requestPermission() !== 'granted') {
      return disableTilt('Allow motion access in your browser to use tilt.');
    }
    enabled = true;
    motion.textContent = 'Turn off phone tilt';
    motion.setAttribute('aria-pressed','true');
    statusText.textContent = 'Hold your phone steady for a moment.';
    window.addEventListener('deviceorientation',onTilt);
    sensorTimer = setTimeout(() => {
      if (!neutral) disableTilt('No sensor data. Check motion permissions and try again.');
    },5000);
  } catch {
    disableTilt('Motion access unavailable. Check your browser permissions.');
  } finally {
    motion.disabled = false;
  }
};

window.addEventListener('resize',syncMotionPanel);
document.addEventListener('visibilitychange',()=>{ neutral = null; });
reduced.addEventListener('change',()=>{disableTilt();syncMotionPanel();});
syncMotionPanel();

document.querySelector('.jump').onclick = () => navigateTo(projectStart());


const mobilePreview = matchMedia('(hover: none), (pointer: coarse)');
for (const card of projects.querySelectorAll('article')) {
  const preview = card.querySelector('.preview');
  const play = () => card.classList.add('playing');
  const pause = () => card.classList.remove('playing');
  card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') play(); });
  card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') pause(); });
  card.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) play(); });
  card.addEventListener('focusout', pause);
  preview.addEventListener('click', e => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') card.classList.toggle('playing');
    else play();
  });
  let visible = false;
  function syncPreview() {
    if (mobilePreview.matches && visible && !document.hidden) play();
    else pause();
  }
  new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    visible = entry.isIntersecting && entry.intersectionRatio >= .5;
    if (mobilePreview.matches) syncPreview();
    else if (!entry.isIntersecting) pause();
  }, {root: track, threshold: [0, .5]}).observe(preview);
  mobilePreview.addEventListener('change', syncPreview);
  document.addEventListener('visibilitychange', syncPreview);
}

const dayMs = 86400000;
const calendar = document.querySelector('#calendar');
const info = document.querySelector('#dayInfo');
const fullDate = new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
const monthName = new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short'});
const dateText = (date,formatter) => formatter.format(new Date(date));
const snapshot = Array.from({length:368},(_,i)=>{
  const date = new Date(Date.UTC(2025,11,28)+i*dayMs).toISOString().slice(0,10);
  return {date,count:date==='2026-08-21'?2:0,level:date==='2026-08-21'?4:0};
});
function drawCalendar(days){
  const first = days[0].date, last = days.at(-1).date;
  const offset = new Date(first).getUTCDay();
  const weeks = Math.ceil((days.length+offset)/7);
  const months = document.querySelector('#months');
  calendar.parentElement.style.setProperty('--weeks',weeks);
  months.replaceChildren();
  calendar.replaceChildren();
  const total = days.reduce((sum,d)=>sum+d.count,0);
  document.querySelector('#total').textContent = total.toLocaleString('en-US') + (total===1?' contribution':' contributions');
  const fmt = fullDate;
  document.querySelector('#period').textContent = dateText(first,fmt)+' – '+dateText(last,fmt);
  const describe = d => d.count+(d.count===1?' contribution':' contributions')+' on '+dateText(d.date,fmt);
  const recent = days.findLast(d=>d.count);
  const summary = recent ? describe(recent) : 'No activity in this period';
  info.textContent = summary;
  days.forEach((day,i)=>{
    const col = Math.floor((offset+i)/7)+1;
    if(day.date.endsWith('-01') && col<=weeks-2){
      const label = document.createElement('span');
      label.style.gridColumn = col+' / span 3';
      label.textContent = dateText(day.date,monthName);
      months.append(label);
    }
    const cell = document.createElement('span');
    cell.style.gridArea = ((offset+i)%7+1)+' / '+col;
    cell.dataset.level = day.level;
    cell.title = describe(day);
    cell.onpointerenter = cell.onclick = () => info.textContent=cell.title;
    calendar.append(cell);
  });
  calendar.onpointerleave = e => {if(e.pointerType==='mouse') info.textContent=summary;};
}
let displayedDays = snapshot;
drawCalendar(displayedDays);
let calendarVisible = false;
let refreshing = false;
let refreshTimer;
let lastAttempt = 0;

async function refreshCalendar() {
  clearTimeout(refreshTimer);
  if (document.hidden || !calendarVisible || refreshing) return;
  const delay = lastAttempt + 10000 - Date.now();
  if (delay > 0) {
    refreshTimer = setTimeout(refreshCalendar, delay);
    return;
  }
  refreshing = true;
  lastAttempt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('https://github-contributions-api.jogruber.de/v4/sumit-2456?y=last', {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal
    });
    if (!response.ok) return;
    const {contributions: days} = await response.json();
    if (!Array.isArray(days) || days.length < 365 || days.length > 373) return;
    if (displayedDays !== snapshot && days.at(-1).date < displayedDays.at(-1).date) return;
    const firstDate = Date.parse(days[0].date);
    if (!days.every((day, i) => Number.isInteger(day.count) && day.count >= 0 &&
      Number.isInteger(day.level) && day.level >= 0 && day.level <= 4 &&
      Date.parse(day.date) === firstDate + i * dayMs)) return;
    if (days.length === displayedDays.length && days.every(({date, count, level}, i) =>
      date === displayedDays[i].date && count === displayedDays[i].count && level === displayedDays[i].level)) return;
    drawCalendar(days);
    displayedDays = days;
  } catch {
    // Keep the last successful graph until the next check.
  } finally {
    clearTimeout(timeout);
    refreshing = false;
    if (calendarVisible && !document.hidden) refreshTimer = setTimeout(refreshCalendar, 60000);
  }
}
document.addEventListener('visibilitychange', refreshCalendar);
window.addEventListener('online', refreshCalendar);
const activityObserver = new IntersectionObserver(entries => {
  calendarVisible = entries.at(-1).isIntersecting;
  refreshCalendar();
}, {root: track});
activityObserver.observe(calendar);

initialized = true;
new ResizeObserver(measureLoop).observe(track);
track.addEventListener('focusin',event=>{
  if (!event.target.matches(':focus-visible')) return;
  const box = event.target.getBoundingClientRect();
  if (box.left >= 0 && box.right <= track.clientWidth) return;
  const card = event.target.closest('article');
  if (card) navigateTo(compactLayout.matches ? projects.offsetLeft + card.offsetLeft + (card.offsetWidth-track.clientWidth)/2 : projectStart());
  else if (event.target.closest('#github')) navigateTo(end());
  else if (event.target.closest('#home')) navigateTo(0);
});

const mumbaiTime = document.querySelector('#mumbaiTime');
const indiaClock = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true
});
let clockTimer;
function updateMumbaiTime() {
  clearTimeout(clockTimer);
  const now = new Date();
  mumbaiTime.dateTime = now.toISOString();
  mumbaiTime.textContent = indiaClock.format(now).toLowerCase();
  if (!document.hidden) clockTimer = setTimeout(updateMumbaiTime, 60000 - now.getTime() % 60000);
}
document.addEventListener('visibilitychange', updateMumbaiTime);
updateMumbaiTime();
