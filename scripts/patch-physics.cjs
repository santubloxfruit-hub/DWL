const fs = require('node:fs');
const path = require('node:path');
const file = path.join(process.cwd(), 'dist', 'assets', 'aistudio', 'Ruta_libre_a32be200.html');
if (!fs.existsSync(file)) throw new Error('No se encontró el HTML del simulador en dist/assets/aistudio.');
let html = fs.readFileSync(file, 'utf8');
const patches = [
  ["const sliding=(rb>.45||(n0.d>=6.5&&thr>.75))&&slipEx>0;", "const sliding=v>8.5&&(rb>.58||(n0.d>=6.5&&thr>.78&&v>10))&&slipEx>.06;"],
  ["const betaGoal=sliding?Math.sign(lean)*clamp(slipEx*1.35,0,.30)*clamp(Math.abs(lean)*3.5,0,1)*clamp((v-10)/10,0,1):0;", "const betaGoal=sliding?Math.sign(lean)*clamp((slipEx-.06)*1.18,0,.26)*clamp(Math.abs(lean)*3.2,0,1)*clamp((v-8.5)/13,0,1):0;"],
  ["const grip=sliding?24:34+thr*18;", "const grip=sliding?20+clamp(v/45,0,.35)*8:42+thr*12;"],
  ["const max=(spec.fair?.91:.86)*clamp(v/6.8,0,1),W=6.4*Math.sqrt(185/spec.kg),rate=2.55*(185/spec.kg)/(1+v*.0055);", "const max=(spec.fair?.91:.86)*clamp((v-3.2)/8.8,0,1),W=6.4*Math.sqrt(185/spec.kg),rate=(2.35*(185/spec.kg)/(1+v*.006))*clamp((v+1)/7,0.42,1);"],
  ["const slow=clamp((v-1.8)/4.5,0,1),dmax=.62/(1+v*v/75),yaw=(slow*G*Math.tan(lean)/Math.max(v,2.6)+(1-slow)*v*Math.tan(inp*dmax)/L)*(wh>.1?.35:1);", "const slow=clamp((v-2.8)/5.2,0,1),dmax=.56/(1+v*v/82),yaw=clamp((slow*G*Math.tan(lean)/Math.max(v,4.2)+(1-slow)*v*Math.tan(inp*dmax)/L)*(wh>.1?.35:1),-1.85,1.85);"],
  ["const damp=(goal>sus[i]?14.5:22.5)*(i?1.08:1.0);", "const damp=(goal>sus[i]?16.5:25.5)*(i?1.10:1.0);"]
];
for (const [before, after] of patches) {
  const count = html.split(before).length - 1;
  if (count !== 1) throw new Error('Parche de físicas no aplicado: coincidencias=' + count + ' en ' + before.slice(0, 48));
  html = html.replace(before, after);
}
fs.writeFileSync(file, html, 'utf8');
console.log('Física aplicada: dirección lenta, derrape progresivo y amortiguación independiente.');
