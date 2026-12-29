const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file = path.join(process.cwd(), 'dist', 'assets', 'aistudio', 'Ruta_libre_a32be200.html');
if (!fs.existsSync(file)) throw new Error('No se encontró el HTML del simulador en dist/assets/aistudio.');

// [nombre, código original, código nuevo]. La búsqueda ignora espacios, saltos de línea (LF o CRLF) y comentarios.
const patches = [
  ['derrape: condición',
    'const sliding=(rb>.45||(n0.d>=6.5&&thr>.75))&&slipEx>0;',
    'const sliding=v>8.5&&(rb>.58||(n0.d>=6.5&&thr>.78&&v>10))&&slipEx>.06;'],
  ['derrape: objetivo',
    'const betaGoal=sliding?Math.sign(lean)*clamp(slipEx*1.35,0,.30)*clamp(Math.abs(lean)*3.5,0,1)*clamp((v-10)/10,0,1):0;',
    'const betaGoal=sliding?Math.sign(lean)*clamp((slipEx-.06)*1.18,0,.26)*clamp(Math.abs(lean)*3.2,0,1)*clamp((v-8.5)/13,0,1):0;'],
  ['agarre',
    'const grip=sliding?24:34+thr*18;',
    'const grip=sliding?20+clamp(v/45,0,.35)*8:42+thr*12;'],
  ['dirección: inclinación',
    'const max=(spec.fair?.91:.86)*clamp(v/6.8,0,1),W=6.4*Math.sqrt(185/spec.kg),rate=2.55*(185/spec.kg)/(1+v*.0055);',
    'const max=(spec.fair?.91:.86)*clamp((v-3.2)/8.8,0,1),W=6.4*Math.sqrt(185/spec.kg),rate=(2.35*(185/spec.kg)/(1+v*.006))*clamp((v+1)/7,0.42,1);'],
  ['dirección: yaw',
    'const slow=clamp((v-1.8)/4.5,0,1),dmax=.62/(1+v*v/75),yaw=(slow*G*Math.tan(lean)/Math.max(v,2.6)+(1-slow)*v*Math.tan(inp*dmax)/L)*(wh>.1?.35:1);',
    'const slow=clamp((v-2.8)/5.2,0,1),dmax=.56/(1+v*v/82),yaw=clamp((slow*G*Math.tan(lean)/Math.max(v,4.2)+(1-slow)*v*Math.tan(inp*dmax)/L)*(wh>.1?.35:1),-1.85,1.85);'],
  ['suspensión',
    'const damp=(goal>sus[i]?14.5:22.5)*(i?1.08:1.0);',
    'const damp=(goal>sus[i]?16.5:25.5)*(i?1.10:1.0);'],
  ['ragdoll: iteraciones',
    'for(let it=0;it<8;it++){',
    'for(let it=0;it<10;it++){'],
  ['ragdoll: límites',
    'if(it<4){',
    'if(it<5){'],
  ['ragdoll: pase final y colisión de huesos',
    'for(let it=0;it<4;it++){ for(const c of D.L){',
    'for(let it=0;it<6;it++){\n    for(const c of D.L){'],
  ['ragdoll: huesos contra el terreno',
    'for(const q of D.P){const y=gr(q.p[0],q.p[2])+q.r;if(q.p[1]<y)q.p[1]=y} } D.grounded=anyGround;',
    'for(const q of D.P){const y=gr(q.p[0],q.p[2])+q.r;if(q.p[1]<y)q.p[1]=y}\n    for(const [ia,ib,rad] of DOLL_BONES){const a=D.P[ia],b=D.P[ib],mx=(a.p[0]+b.p[0])*.5,mz=(a.p[2]+b.p[2])*.5,gy=gr(mx,mz)+rad,my=(a.p[1]+b.p[1])*.5;if(my<gy){const lift=(gy-my)*.5;a.p[1]+=lift;b.p[1]+=lift}}\n  }\n  D.grounded=anyGround;']
,
  ['online: campo de servidor público',
    '<div style="font-weight:800;font-size:12px;letter-spacing:.06em;text-transform:uppercase">Multijugador Online</div>\n  <label for="mpName">Tu apodo</label>',
    '<div style="font-weight:800;font-size:12px;letter-spacing:.06em;text-transform:uppercase">Multijugador Online</div>\n  <label for="mpServer">Servidor público</label>\n  <input id="mpServer" maxlength="180" placeholder="https://tu-servidor.onrender.com" />\n  <label for="mpName">Tu apodo</label>'],
  ['online: persistir servidor y enlazar campo',
    "const MP={ws:null,on:false,wantOn:false,selfId:null,room:'LIBRE',name:'Piloto',lastSend:0,retryT:null,peers:new Map()}; try{MP.name=localStorage.getItem('rl_mp_name')||'Piloto '+Math.floor(100+Math.random()*899);MP.room=localStorage.getItem('rl_mp_room')||'LIBRE'}catch{} const _mpNameEl=$('mpName'),_mpRoomEl=$('mpRoom'),_mpBtn=$('onlineBtn'),_mpPanel=$('onlinePanel'),_mpGo=$('onlineGo'),_mpStatus=$('onlineStatus'),_mpTxt=$('onlineTxt'); if(_mpNameEl)_mpNameEl.value=MP.name; if(_mpRoomEl)_mpRoomEl.value=MP.room;",
    "const MP={ws:null,on:false,wantOn:false,selfId:null,room:'LIBRE',name:'Piloto',server:'',lastSend:0,retryT:null,peers:new Map()}; try{MP.name=localStorage.getItem('rl_mp_name')||'Piloto '+Math.floor(100+Math.random()*899);MP.room=localStorage.getItem('rl_mp_room')||'LIBRE';MP.server=localStorage.getItem('rl_mp_server')||''}catch{} const _mpNameEl=$('mpName'),_mpRoomEl=$('mpRoom'),_mpServerEl=$('mpServer'),_mpBtn=$('onlineBtn'),_mpPanel=$('onlinePanel'),_mpGo=$('onlineGo'),_mpStatus=$('onlineStatus'),_mpTxt=$('onlineTxt'); if(_mpNameEl)_mpNameEl.value=MP.name; if(_mpRoomEl)_mpRoomEl.value=MP.room; if(_mpServerEl)_mpServerEl.value=MP.server;"],
  ['online: conectar al servidor público',
    "MP.name=((_mpNameEl?.value||MP.name).trim()||'Piloto').slice(0,16); MP.room=((_mpRoomEl?.value||MP.room).toUpperCase().replace(/[^A-Z0-9_-]/g,'').slice(0,12))||'LIBRE'; if(_mpRoomEl)_mpRoomEl.value=MP.room; try{localStorage.setItem('rl_mp_name',MP.name);localStorage.setItem('rl_mp_room',MP.room)}catch{} MP.wantOn=true;updateMpUI(); const proto=location.protocol==='https:'?'wss:':'ws:'; let ws; try{ws=new WebSocket(proto+'//'+location.host+'/ws')}catch{MP.on=false;updateMpUI();return}",
    "MP.name=((_mpNameEl?.value||MP.name).trim()||'Piloto').slice(0,16); MP.room=((_mpRoomEl?.value||MP.room).toUpperCase().replace(/[^A-Z0-9_-]/g,'').slice(0,12))||'LIBRE'; const typedServer=(_mpServerEl?_mpServerEl.value:MP.server).trim(); const rawServer=typedServer||location.origin; if(_mpRoomEl)_mpRoomEl.value=MP.room; let wsUrl; try{const endpoint=new URL(rawServer,location.href);if(endpoint.protocol==='https:')endpoint.protocol='wss:';else if(endpoint.protocol==='http:')endpoint.protocol='ws:';if(endpoint.protocol!=='ws:'&&endpoint.protocol!=='wss:')throw new Error('Dirección no válida');endpoint.pathname='/ws';endpoint.search='';endpoint.hash='';wsUrl=endpoint.toString()}catch{MP.wantOn=false;MP.on=false;if(_mpStatus)_mpStatus.textContent='Servidor no válido';updateMpUI();return} MP.server=typedServer; try{localStorage.setItem('rl_mp_name',MP.name);localStorage.setItem('rl_mp_room',MP.room);if(typedServer)localStorage.setItem('rl_mp_server',typedServer);else localStorage.removeItem('rl_mp_server')}catch{} MP.wantOn=true;updateMpUI(); let ws; try{ws=new WebSocket(wsUrl)}catch{MP.on=false;MP.wantOn=false;if(_mpStatus)_mpStatus.textContent='No se pudo abrir la conexión';updateMpUI();return}"],
  ['online: ignorar cierre de conexión anterior',
    'ws.onclose=()=>{ MP.on=false;MP.ws=null;updateMpUI(); if(MP.wantOn)MP.retryT=setTimeout(mpConnect,2600); };',
    'ws.onclose=()=>{ if(MP.ws!==ws)return; MP.on=false;MP.ws=null;updateMpUI(); if(MP.wantOn)MP.retryT=setTimeout(mpConnect,2600); };']

  ['motor: estado de ignición', 
    "wasOffRoad=false,away=false,state='ride',doll",
    "wasOffRoad=false,away=false,engineOn=true,state='ride',doll"],
  ['motor: no acelerar con motor apagado',
    'const gas=Math.max(K.w?1:0,I.gas||0);thr+=(gas-thr)*Math.min(1,d*14);',
    'const gas=engineOn?Math.max(K.w?1:0,I.gas||0):0;thr+=(gas-thr)*Math.min(1,d*14);'],
  ['motor: sin par con motor apagado',
    'let F=clutch||stall?0:thr>.05?torque*thr*tot*.9/.31:',
    'let F=!engineOn||clutch||stall?0:thr>.05?torque*thr*tot*.9/.31:'],
  ['motor: cortar audio al apagar',
    "run=paused||state!=='ride'?0:1;",
    "run=paused||state!=='ride'||!engineOn?0:1;"],
  ['motor: tecla de encendido',
    "if(paused||menuOpen||garageOpen)return;\n  press(k,1);",
    "if(paused||menuOpen||garageOpen)return;\n  if(k==='i'&&!e.repeat&&v<.5){engineOn=!engineOn;thr=0;msg=engineOn?'MOTOR ENCENDIDO':'MOTOR APAGADO';if(!engineOn)rpm=0;else rpm=1400;}\n  press(k,1);"],
  ['motor: evitar rpm cero al apagar y permitir ralentí al encender',
    'const n=rpm/spec.red,kD=spec.kDrop||1.25,torque=',
    'if(!engineOn)rpm+=(0-rpm)*Math.min(1,d*18);else if(rpm<900)rpm=900;\nconst n=rpm/spec.red,kD=spec.kDrop||1.25,torque=']

  ['motor: rpm con ignición apagada',
    'rpm+=((stall?0:clutch?1300+thr*(spec.red-1300):Math.max(wr,1300+(v<8?thr*4200:0)))-rpm)*Math.min(1,d*12);',
    'rpm+=((!engineOn?0:stall?0:clutch?1300+thr*(spec.red-1300):Math.max(wr,1300+(v<8?thr*4200:0)))-rpm)*Math.min(1,d*12);']

  ,
  ['a pie: estado y datos',
    "wasOffRoad=false,away=false,engineOn=true,state='ride',doll",
    "wasOffRoad=false,away=false,engineOn=true,walkX=0,walkZ=0,walkH=0,walkSpeed=0,state='ride',doll"],
  ['a pie: insertar funciones de caminar y empujar',
    "function step(d,G_){",
    `function dismount(){
  if(state!=='ride'||v>1.2)return;
  const wp=rider.getWorldPosition(new T.Vector3()),wq=rider.getWorldQuaternion(new T.Quaternion());
  S.add(rider);rider.position.copy(wp);rider.quaternion.copy(wq);
  walkH=h;walkX=x+Math.cos(h)*.92;walkZ=z-Math.sin(h)*.92;
  rider.position.set(walkX,ground(walkX,walkZ),walkZ);rider.rotation.set(0,walkH,0);
  v=0;thr=0;lean=wh=wv=0;state='walk';doll=null;msg='A PIE · WASD MOVER · F EMPUJAR · G MONTAR';camRig.init=false;
}
function startPush(){if(state==='walk'&&Math.hypot(walkX-x,walkZ-z)<2){state='push';walkSpeed=0;msg='EMPUJANDO · WASD MOVER · F SOLTAR'}}
function stopPush(){if(state==='push'){state='walk';walkX=x+Math.cos(h)*.95;walkZ=z-Math.sin(h)*.95;walkH=h;walkSpeed=0;msg='A PIE · G MONTAR'}}
function mountBike(){if(state!=='walk'||Math.hypot(walkX-x,walkZ-z)>2)return;body.add(rider);rider.position.set(0,0,0);rider.quaternion.identity();state='ride';walkSpeed=0;v=0;thr=0;lean=0;camRig.init=false;msg='';root.position.set(x,ground(x,z),z);root.rotation.set(0,h,0)}
function walkStep(d){
  const turn=(K.a?1:0)-(K.d?1:0),forward=(K.w?1:0)-(K.s?1:0);
  walkH+=turn*1.9*d;
  const speed=state==='push'?1.25:2.65,target=forward*speed;
  walkSpeed+=(target-walkSpeed)*Math.min(1,d*7);
  const dx=-Math.sin(walkH)*walkSpeed*d,dz=-Math.cos(walkH)*walkSpeed*d;
  if(state==='push'){
    const sw=sweepCircle(x,z,dx,dz,.72);
    if(!sw){x+=dx;z+=dz;root.position.set(x,ground(x,z),z);root.rotation.set(0,walkH,0);h=walkH;v=Math.abs(walkSpeed);
      if(bike?.userData?.wf)bike.userData.wf.rotation.x-=walkSpeed*d/.31;
      if(bike?.userData?.wr)bike.userData.wr.rotation.x-=walkSpeed*d/.31}
    walkX=x+Math.cos(h)*.92;walkZ=z-Math.sin(h)*.92;
  }else{const sw=sweepCircle(walkX,walkZ,dx,dz,.28);if(!sw){walkX+=dx;walkZ+=dz}}
  walkX=clamp(walkX,-2500,2500);walkZ=clamp(walkZ,-2500,2500);
  rider.position.set(walkX,ground(walkX,walkZ),walkZ);rider.rotation.set(0,walkH,0);
  if(state==='push')msg='EMPUJANDO · F SOLTAR';else msg='A PIE · WASD MOVER · F EMPUJAR · G MONTAR';
}
function step(d,G_){`],
  ['a pie: ejecutar lógica de caminar y empujar',
    "if(state!=='ride'){beta=betaV=swV=washT=tankSlap=wob=0;wheelAir=false;wasOffRoad=false;fallStep(d);return}",
    "if(state==='walk'||state==='push'){walkStep(d);return}\nif(state!=='ride'){beta=betaV=swV=washT=tankSlap=wob=0;wheelAir=false;wasOffRoad=false;fallStep(d);return}"],
  ['a pie: cámara separa caminar de caída',
    "const falling=state!=='ride',dt=Math.min(Math.max(d,1/240),.05);",
    "const falling=state==='fall'||state==='slide'||state==='recover',dt=Math.min(Math.max(d,1/240),.05);"],
  ['a pie: controles',
    "if(paused||menuOpen||garageOpen)return;\n  press(k,1);",
    "if(paused||menuOpen||garageOpen)return;\n  if(k==='i'&&!e.repeat&&v<.5&&state==='ride'){engineOn=!engineOn;thr=0;msg=engineOn?'MOTOR ENCENDIDO':'MOTOR APAGADO';rpm=engineOn?1300:0;}\n  if(k==='f'&&!e.repeat){if(state==='ride'&&v<1.2){dismount();e.preventDefault();return}else if(state==='walk'){startPush();e.preventDefault();return}else if(state==='push'){stopPush();e.preventDefault();return}}\n  if(k==='g'&&!e.repeat&&state==='walk'){mountBike();e.preventDefault();return}\n  press(k,1);"],
  ['motor: no potencia apagado',
    "let F=clutch||stall?0:thr>.05?torque*thr*tot*.9/.31:",
    "let F=!engineOn||clutch||stall?0:thr>.05?torque*thr*tot*.9/.31:"],
  ['motor: sin acelerador apagado',
    "const gas=Math.max(K.w?1:0,I.gas||0);thr+=(gas-thr)*Math.min(1,d*14);",
    "const gas=engineOn?Math.max(K.w?1:0,I.gas||0):0;thr+=(gas-thr)*Math.min(1,d*14);"],
  ['motor: sonido apagado',
    "const engGain=stall?0:(.032+thr*.068+rN*.022)*synScale;",
    "const engGain=!engineOn||stall?0:(.032+thr*.068+rN*.022)*synScale;"]
];

const GAP = String.raw`(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)*`;
const tokens = code => code.match(/[A-Za-z0-9_$]+|\S/g);
const toRegex = code => new RegExp(tokens(code).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).reduce((re, t, i, all) => {
  if (i === 0) return t;
  const word = /[A-Za-z0-9_$]/;
  const needsSpace = word.test(all[i - 1].slice(-2)) && word.test(t[0] === '\\' ? '' : t[0]);
  return re + (needsSpace ? String.raw`(?=[\s\/])` : '') + GAP + t;
}, ''), 'g');

// Todo se hace en memoria: se informa de TODOS los fallos y solo se escribe si no hay ninguno.
let html = fs.readFileSync(file, 'utf8');
const errors = [];
for (const [name, before, after] of patches) {
  const found = [...html.matchAll(toRegex(before))];
  if (found.length === 1) {
    html = html.slice(0, found[0].index) + after + html.slice(found[0].index + found[0][0].length);
    continue;
  }
  const head = html.indexOf(before.slice(0, 18));
  errors.push(`- ${name}: ${found.length} coincidencias (se esperaba 1)` +
    (head >= 0 ? '\n    contexto real: ' + JSON.stringify(html.slice(head, head + 220)) : ''));
}
if (errors.length) throw new Error('No se modificó el HTML. Parches fallidos:\n' + errors.join('\n'));

// Comprobar que el JavaScript resultante no quedó roto
for (const m of html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type=["'](?!text\/javascript))[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);

fs.writeFileSync(file, html, 'utf8');
console.log(`Física aplicada: ${patches.length} de ${patches.length} parches.`);
