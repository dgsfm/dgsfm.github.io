// Deterministic, synthetic geometry. These are viewer examples, not research results.
export function makeDemo(kind) {
  const positions = [], colors = [];
  let seed = 42;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  function point(x, y, z, color) {
    const noise = .86 + random() * .2;
    positions.push(x + (random() - .5) * .016, y, z + (random() - .5) * .016);
    colors.push(...color.map(c => Math.min(1, c * noise)));
  }
  function surface(origin, a, b, color, spacing = .043) {
    const na = Math.ceil(Math.hypot(...a) / spacing), nb = Math.ceil(Math.hypot(...b) / spacing);
    for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {
      if (random() < .10) continue;
      point(...origin.map((c, k) => c + a[k] * i / na + b[k] * j / nb), color);
    }
  }
  function box(x, y, z, w, h, d, color) {
    surface([x,y,z], [w,0,0], [0,h,0], color);
    surface([x,y,z+d], [w,0,0], [0,h,0], color);
    surface([x,y,z], [0,0,d], [0,h,0], color.map(c => c * .8));
    surface([x+w,y,z], [0,0,d], [0,h,0], color.map(c => c * .8));
    surface([x,y+h,z], [w,0,0], [0,0,d], color.map(c => Math.min(1, c * 1.13)));
  }
  const stone = [.65,.58,.44], pale = [.76,.72,.59], green = [.33,.45,.27];
  surface([-4.7,-.03,-3.8],[9.4,0,0],[0,0,7.6],[.64,.65,.53],.055);
  if (kind === 'terraces') {
    for (let i=0;i<5;i++) box(-3.8+i*.48,i*.52,-2.6+i*.40,7.6-i*.96,.52,5.2-i*.80,i%2 ? pale : stone);
    box(-1.1,2.6,-.65,2.2,.32,1.3,green);
  } else {
    box(-3.8,0,-2.8,7.6,2.6,.60,pale);
    box(-3.8,0,-2.2,.6,2.6,4.6,stone);
    box(3.2,0,-2.2,.6,2.6,4.6,pale);
    for (let i=0;i<9;i++) {
      const x=-3.25+i*.78;
      box(x,.12,-1.98,.15,1.75,.17,pale);
      // Arched colonnade along the back wall.
      for (let t=0;t<Math.PI;t+=.035) for (let r=.27;r<.40;r+=.024) {
        for (let z=-2.04;z<-1.82;z+=.035) point(x+.47+Math.cos(t)*r,1.63+Math.sin(t)*r,z,stone);
      }
      box(x+.22,2.12,-2.18,.37,.29,.03,[.29,.34,.27]);
    }
    box(-3.95,2.6,-2.96,7.9,.16,.91,stone);
    box(-3.95,2.6,-2.05,.89,.16,4.62,pale);
    box(3.08,2.6,-2.05,.87,.16,4.62,pale);
    box(-.95,.03,-.65,1.9,.18,1.5,pale);
    surface([-.77,.22,-.47],[1.54,0,0],[0,0,1.14],[.35,.55,.53],.028);
    for (const x of [-2.5,2.5]) {
      box(x-.48,.02,.5,.96,.24,1.10,stone);
      for(let i=0;i<5000;i++) {
        const a=random()*Math.PI*2,b=Math.acos(2*random()-1),r=.58*Math.cbrt(random());
        point(x+Math.cos(a)*Math.sin(b)*r,.8+Math.cos(b)*r,1.05+Math.sin(a)*Math.sin(b)*r,green);
      }
    }
  }
  return { positions: new Float32Array(positions), colors: new Float32Array(colors) };
}
