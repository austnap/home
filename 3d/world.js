// The 3D beach. index.html works on its own as a flat page; this turns it into a place you can play with.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as Toys from './toys.js';
import glyphs from './letters.json';

const root = document.documentElement, $ = s => document.querySelector(s), links = [...document.querySelectorAll('#beach li a')], canvas = $('#world');
const clamp = T.MathUtils.clamp, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, V = (x, y, z) => new T.Vector3(x, y, z), near = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const file = (n, how = 'json') => fetch(new URL(n, import.meta.url)).then(r => { if (!r.ok) throw Error(n); return r[how](); });

async function model(name) { // a baked shape. Files hold the step from each number to the next, which downloads about ten times smaller.
  const d = await file(name + '-shape.json'), run = (a, size, Out, by) => { const n = a.length / size, o = new Out(a.length); for (let c = 0; c < size; c++) for (let i = 0, v = 0; i < n; i++) o[i * size + c] = (v += a[c * n + i]) * by; return new T.BufferAttribute(o, size); };
  const g = new T.BufferGeometry(); g.setAttribute('position', run(d.p, 3, Float32Array, 1 / 2000)); if (d.u.length) g.setAttribute('uv', run(d.u, 2, Float32Array, 1 / 2048)); const t = run(d.i, 3, Uint16Array, 1); t.itemSize = 1; t.count = t.array.length; g.setIndex(t); g.computeVertexNormals(); return g;
}

let opened; export const ready = new Promise(r => opened = r); // true once the beach can be shown, false if this browser needs the flat page
async function start() {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const [crabGeo, meepleGeo, skin] = await Promise.all([model('crab'), model('meeple'), new T.TextureLoader().loadAsync(new URL('crab-skin.webp', import.meta.url).href)]);
  // Hand the page back between heavy steps, so whatever is on screen keeps moving smoothly
  let mark = performance.now(); const breathe = async () => { if (performance.now() - mark > 7) { await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); mark = performance.now(); } };
  await breathe();
  const S = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .3, 500); S.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;

  /* Day and night. Everything that changes reads the same few colors. */
  const pal = { top: ['#ff5f8c', '#0b0a30'], mid: ['#ff9a9c', '#2b1c74'], low: ['#ffd59a', '#7a3d9c'], deep: ['#087a93', '#17307c'], shore: ['#2fd0c8', '#1b5fa8'], foam: ['#fffaf0', '#8ff6ff'], sand: ['#ffcb70', '#75609c'], wet: ['#cf8a45', '#30285f'], sun: ['#ffe680', '#fff4d6'] };
  const two = Object.fromEntries(Object.entries(pal).map(([k, v]) => [k, v.map(c => new T.Color(c))])), U = { t: { value: 0 }, n: { value: 0 }, crab: { value: V(0, 0, 0) }, sunDir: { value: V(0, .1, -1) }, moonDir: { value: V(0, -.3, -1) } };
  for (const k in two) U[k] = { value: two[k][0].clone() };
  const hour = new Date().getHours(); let night = hour >= 18 || hour < 6 ? 1 : 0; U.n.value = night;

  const noise = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float edge(float x){return -1.5+.34*sin(x*.33+.8)+.16*sin(x*.86+2.)+.05*sin(x*2.1);}
    float tide(float x,float t){return .52*sin(t*.62+x*.05)+.16*sin(t*1.1+x*.21);}`;
  const all = k => Object.fromEntries(k.split(' ').map(q => [q, U[q]]));

  /* Sky, sun, moon and stars */
  const sky = new T.Mesh(new T.SphereGeometry(300, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: all('t n top mid low sun sunDir moonDir'), vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float t,n;uniform vec3 top,mid,low,sun,sunDir,moonDir;varying vec3 d;${noise}
    void main(){vec3 v=normalize(d);float y=v.y;vec3 c=mix(low,mid,smoothstep(-.01,.12,y));c=mix(c,top,smoothstep(.1,.36,y));
      float s=acos(clamp(dot(v,normalize(sunDir)),-1.,1.)),m=acos(clamp(dot(v,normalize(moonDir)),-1.,1.));
      float day=1.-n;c+=vec3(1.,.55,.25)*exp(-s*4.6)*.42*day;vec3 disc=mix(vec3(1.,.55,.28),vec3(1.,.94,.45),smoothstep(-.13,.13,y-sunDir.y));c=mix(c,disc,(1.-smoothstep(.155,.158,s))*smoothstep(-.5,.4,day));
      c+=vec3(.55,.6,1.)*exp(-m*7.)*.6*n;float cr=noise(v.xy*60.+3.)*.5+noise(v.xy*120.)*.25;c=mix(c,sun*(.86+.2*smoothstep(.3,.55,cr)),(1.-smoothstep(.068,.07,m))*n);
      vec2 g=vec2(atan(v.x,-v.z),asin(y))*62.,i=floor(g);float h=hash(i);vec2 o=fract(g)-.5-(vec2(hash(i+7.),hash(i+3.))-.5)*.7;c+=step(.72,h)*smoothstep(.1+h*.05,.0,length(o))*(.55+.45*sin(t*(1.+h*3.)+h*50.))*n*smoothstep(.0,.07,y)*step(.08,m);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` })); sky.renderOrder = -1; sky.frustumCulled = false; S.add(sky);
  S.fog = new T.Fog('#fff', 60, 260); S.fog.color = U.low.value;

  await breathe();

  /* Sea */
  const sea = new T.PlaneGeometry(520, 262, 200, 200); sea.rotateX(-Math.PI / 2); { const p = sea.attributes.position; for (let i = 0; i < p.count; i++) { const u = (131 - p.getZ(i)) / 262, x = p.getX(i) / 260; p.setZ(i, 1.4 - 262 * u ** 2.6); p.setX(i, 260 * Math.sign(x) * Math.abs(x) ** 1.7); } }
  const water = new T.Mesh(sea, new T.ShaderMaterial({ transparent: true, uniforms: all('t n deep shore foam low sun crab'), vertexShader: `uniform float t;varying vec3 w;varying float hgt;${noise}
    void main(){vec3 p=position;float d=clamp((-1.-p.z)/9.,0.,1.);hgt=(sin(p.z*.9+t*1.25+sin(p.x*.22)*1.6)*.17+sin(p.x*.55+p.z*.35+t*.9)*.1+sin(p.x*.23-p.z*.5+t*.6)*.13)*d;p.y=.05+hgt;w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `uniform float t,n;uniform vec3 deep,shore,foam,low,sun,crab;varying vec3 w;varying float hgt;${noise}
    vec2 cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=vec2(hash(i+g),hash(i+g+19.));o=.5+.42*sin(t*.8+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
    void main(){float d=edge(w.x)+tide(w.x,t)-w.z;float wob=noise(w.xz*2.3+t*.25)*.3;d+=wob-.15;if(d<0.)discard;
      float far=smoothstep(12.,95.,d);vec3 c=mix(shore,deep,smoothstep(.5,17.,d));c*=1.+clamp(hgt*1.5,-.22,.45)*(1.-far);
      vec2 q=cell(w.xz*vec2(.55,.8)+vec2(noise(w.xz*.7+t*.2),t*.12+noise(w.zx*.6)));float net=1.-smoothstep(.02,.13,q.y-q.x);c=mix(c,foam,net*.2*(1.-smoothstep(4.,26.,d))*smoothstep(.4,2.,d));
      float roll=sin(d*1.15+t*1.05+noise(w.xz*vec2(.35,.7))*2.6),f=smoothstep(.9,.99,roll)*(1.-smoothstep(5.,15.,d))*smoothstep(.25,.6,noise(w.xz*vec2(.7,1.6)+t*.1));
      float lace=smoothstep(.36,.6,noise(w.xz*5.+t*.3)+.35*(1.-smoothstep(0.,1.5,d)));f=max(f,(1.-smoothstep(.2,.32,d)));f=max(f,lace*(1.-smoothstep(.4,1.7,d))*.85);
      float r=length(w.xz-crab.xz);f=max(f,smoothstep(.8,1.,sin(r*7.-t*8.))*(1.-smoothstep(.5,2.3,r)));
      c=mix(c,foam*(1.+n*.35),clamp(f,0.,1.));
      float path=exp(-pow(w.x/(3.4+d*.2),2.));float gl=smoothstep(.62,.8,noise(vec2(w.x*1.5,w.z*(3.2-2.4*far))+vec2(t*.5,t*1.3))*noise(vec2(w.x*.9-t*.4,w.z*1.7))*1.9);c+=sun*gl*path*smoothstep(3.,9.,d)*mix(.75,.5,n);
      c=mix(c,low,smoothstep(40.,235.,d)*.8);
      gl_FragColor=vec4(c,mix(.86,1.,smoothstep(0.,2.5,d)));
      #include <colorspace_fragment>
    }` })); water.frustumCulled = false; S.add(water);

  await breathe();

  /* Sand */
  const ground = (x, z) => { const inland = smooth(-.4, 4, z) * .16, bed = -Math.pow(clamp(-z - 3.4, 0, 9), 1.2) * .18, side = smooth(10, 24, Math.abs(x)) * 1.7 * smooth(-3, 4, z); return inland + bed + side + (Math.sin(x * .5 + z * .3) * .05 + Math.sin(x * .21 - z * .52) * .07) * smooth(0, 4, z); };
  const sandGeo = new T.PlaneGeometry(130, 46, 150, 90); sandGeo.rotateX(-Math.PI / 2); sandGeo.translate(0, 0, 14); { const p = sandGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); sandGeo.computeVertexNormals(); }
  const sandMat = new T.MeshStandardMaterial({ roughness: .95, envMapIntensity: .3 }); sandMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { t: U.t, sandC: U.sand, wetC: U.wet, lowC: U.low }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float t;uniform vec3 sandC,wetC,lowC;varying vec3 wp;float wetness;${noise}`)
      .replace('#include <color_fragment>', `float e=wp.z-edge(wp.x)-.12*noise(wp.xz*3.);wetness=1.-smoothstep(.35,1.25,e);float g=hash(floor(wp.xz*46.)),rip=sin(wp.z*7.+sin(wp.x*1.1)*1.3+noise(wp.xz*.8)*5.);diffuseColor.rgb=sandC*(.93+.1*noise(wp.xz*1.3)+.05*(g-.5)+rip*.018*(1.-wetness));diffuseColor.rgb=mix(diffuseColor.rgb,mix(wetC,lowC,.25+.12*sin(wp.x*.6+t*.3)),wetness*.75);diffuseColor.rgb+=step(.9965,g)*.3*(1.-wetness);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.3,wetness);'); };
  const sand = new T.Mesh(sandGeo, sandMat); sand.receiveShadow = true; S.add(sand);

  /* Light */
  const hemi = new T.HemisphereLight('#fff', '#ffb27a', 1), key = new T.DirectionalLight('#fff', 2.4), rim = new T.DirectionalLight('#fff', 1); S.add(hemi, key, key.target, rim); rim.position.set(0, 4, -14);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = .04; key.shadow.bias = -.0004;
  const lampA = new T.PointLight('#ffb35c', 0, 26, 1.5), lampB = lampA.clone(); S.add(lampA, lampB);

  await breathe();

  /* The name */
  const front = new T.MeshPhysicalMaterial({ roughness: .3, clearcoat: .8, clearcoatRoughness: .2 }), sides = new T.MeshPhysicalMaterial({ roughness: .35, clearcoat: .6 }), name = new T.Group(), letters = []; S.add(name);
  const shapeOf = c => { const p = new T.ShapePath(); for (const [k, ...a] of glyphs[c].p) k === 'M' ? p.moveTo(...a) : k === 'L' ? p.lineTo(...a) : k === 'Q' ? p.quadraticCurveTo(...a) : k === 'C' ? p.bezierCurveTo(...a) : 0; return p.toShapes(false).length ? p.toShapes(!T.ShapeUtils.isClockWise(p.subPaths[0].getPoints())) : []; };
  const geos = {}, FULL = [...'NAPIERSKI'].reduce((n, c) => n + glyphs[c].w, 0);
  ['NAPIERSKI', 'AUSTIN'].forEach((word, row) => { let x = -[...word].reduce((n, c) => n + glyphs[c].w, 0) / 2; [...word].forEach((c, i) => {
    const w = glyphs[c].w, g = geos[c] ||= new T.ExtrudeGeometry(shapeOf(c), { depth: .3, bevelThickness: .035, bevelSize: .016, bevelSegments: 5, curveSegments: 8 }).translate(-w / 2, .016, -.15), m = new T.Mesh(g, [front, sides]); m.position.set(x + w / 2, row * .79, 0); x += w; name.add(m); letters.push({ m, x: m.position.x, y: m.position.y, h: -4.5, v: 0, q: 0, qv: 0, r: 0, wait: .55 + (row ? .5 : 0) + i * .07, row }); }); });

  /* Toys, in the same order as the links */
  const made = []; for (const make of [() => Toys.games(meepleGeo), Toys.shows, Toys.rushmore, Toys.football, Toys.workout]) { made.push(make()); await breathe(); }
  const toys = made.map((o, i) => { S.add(o.g); return { ...o, a: links[i], on: 0, pop: 0, wait: .9 + i * .13, size: [2.35, 2.75, 2.1, 2.75, 1.75][i] }; });

  await breathe();

  /* Props */
  const wide = new T.Group(); S.add(wide); const place = (o, x, z, ry = 0, s = 1, to = S) => { o.position.set(x, ground(x, z) - .05, z); o.rotation.y = ry; o.scale.setScalar(s); to.add(o); return o; };
  const palms = [Toys.palm(7.4, 1.7), Toys.palm(5.6, 1.1), Toys.palm(7, 1.5), Toys.palm(5, 1)], fort = Toys.castle(), shade = Toys.umbrella(); palms.forEach(p => S.add(p)); wide.add(place(shade, -11.6, 3.8, .35, 1), place(fort, 11.6, 4.2, -.35, .92), Toys.shells().mesh(Toys.mattMat)); wide.children[2].position.y = .12;
  const ship = Toys.boat(); S.add(ship); const lands = [[-46, -135, 1], [62, -150, 1.35], [-88, -150, 1.2]].map(([x, z, s], i) => { const o = Toys.island(i + 1); o.position.set(x, -.6, z); o.scale.set(s * 1.5, s * .8, s); S.add(o); return o; });
  const puffMat = new T.MeshStandardMaterial({ roughness: 1, emissive: '#ff9fb0', emissiveIntensity: .35 }), clouds = [[-44, 15, -110, 1.7], [40, 21, -120, 2], [6, 32, -125, 1.6], [-76, 29, -130, 2.4], [74, 13, -118, 1.6], [-20, 47, -125, 2.2], [26, 58, -130, 1.8]].map(([x, y, z, s], i) => { const o = Toys.cloud(i + 1).mesh(puffMat, false); o.position.set(x, y, z); o.scale.setScalar(s); S.add(o); return o; });
  const gulls = [0, 1, 2].map(i => { const g = Toys.gull(); g.scale.setScalar(1.1); S.add(g); return g; });
  const ball = { m: Toys.beachBall(.72), p: V(0, 5, 0), v: V(0, 0, 0), r: .72 }; S.add(ball.m);

  await breathe();

  /* String lights */
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const BULBS = 26, bulbMat = new T.MeshStandardMaterial({ emissive: '#fff', emissiveIntensity: .1, roughness: .3 }), bulbs = new T.InstancedMesh(new T.SphereGeometry(.13, 12, 10), bulbMat, BULBS), tint = ['#ffd36b', '#ff6b7d', '#5fe3df', '#fff1c4']; bulbs.frustumCulled = false;
  const haloGeo = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(new Float32Array(BULBS * 3), 3)); haloGeo.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: BULBS }, (_, i) => new T.Color(tint[i % 4]).toArray()).flat(), 3)); for (let i = 0; i < BULBS; i++) bulbs.setColorAt(i, new T.Color(tint[i % 4]));
  const halo = new T.Points(haloGeo, new T.PointsMaterial({ map: glow, size: 1.9, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })), wire = new T.Line(haloGeo, new T.LineBasicMaterial({ color: '#3a1a3d' })); halo.frustumCulled = wire.frustumCulled = false; S.add(bulbs, halo, wire);

  /* Specks: sand kicked up by feet and landings, and stars that shoot */
  const DUST = 140, dust = new T.InstancedMesh(new T.SphereGeometry(.09, 7, 6), new T.MeshStandardMaterial({ roughness: 1 }), DUST), specks = Array.from({ length: DUST }, () => ({ p: V(0, -9, 0), v: V(0, 0, 0), l: 0 })); dust.frustumCulled = false; S.add(dust); let di = 0;
  const kick = (x, y, z, n, f = 1) => { for (let i = 0; i < n; i++) { const s = specks[di++ % DUST], a = Math.random() * 6.283, r = (.5 + Math.random()) * f; s.p.set(x + Math.cos(a) * .3, y + .05, z + Math.sin(a) * .3); s.v.set(Math.cos(a) * r * 1.6, 1.4 * f + Math.random() * 2 * f, Math.sin(a) * r * 1.6); s.l = 1; } };
  const comet = new T.Mesh(new T.PlaneGeometry(26, .5), new T.MeshBasicMaterial({ map: glow, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })); S.add(comet); let cometAt = 5;

  const aura = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glow, color: '#ff4f9e', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })); S.add(aura);

  /* Footprints */
  const PRINTS = 150, prints = new T.InstancedMesh(new T.CircleGeometry(.085, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#5a2a18', transparent: true, opacity: .3, depthWrite: false }), PRINTS), marks = Array.from({ length: PRINTS }, () => ({ x: 0, z: 0, l: 0 })); prints.frustumCulled = false; S.add(prints); let pi = 0, stepped = 0;

  /* The crab. Its legs and claws bend inside the shader. */
  skin.colorSpace = T.SRGBColorSpace; skin.anisotropy = 8; const walk = { value: 0 }, phase = { value: 0 }, wave = { value: 0 }, bend = s => { Object.assign(s.uniforms, { walk, phase, wave }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float walk,phase,wave;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float leg=smoothstep(.62,.15,position.y)*smoothstep(.28,.5,abs(position.x)),id=floor(abs(position.x)*5.2)+step(0.,position.x)*1.5;transformed.y+=max(0.,sin(phase+id*2.1))*.2*leg*walk;transformed.x+=cos(phase+id*2.1)*.13*leg*walk;transformed.z+=leg*(.12-abs(position.x)*.1);
      float claw=smoothstep(.85,1.35,position.y)*smoothstep(.42,.62,abs(position.x));float ang=(sin(phase*.5+sign(position.x))*.12*walk+wave*.3*sin(phase*.9+sign(position.x)*.6))*claw*sign(position.x);vec2 piv=vec2(sign(position.x)*.6,.8),dd=transformed.xy-piv;transformed.xy=piv+mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*dd;`); };
  const crabMat = new T.MeshPhysicalMaterial({ map: skin, roughness: .36, clearcoat: .7, clearcoatRoughness: .22 }); crabMat.onBeforeCompile = bend; const crabDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); crabDepth.onBeforeCompile = bend;
  const shell = new T.Mesh(crabGeo, crabMat), crab = new T.Group(); shell.castShadow = shell.receiveShadow = true; shell.customDepthMaterial = crabDepth; crab.add(shell); S.add(crab);
  const HOME = V(0, 0, 0), C = { p: V(-15, 0, .7), to: V(0, 0, .7), v: V(0, 0, 0), y: 0, vy: 0, spin: 0, sq: 0, sv: 0, keys: new Set(), near: -1, idle: 0 };
  const jump = (big = 1) => { if (C.y < .05) { C.vy = 7.4 * big; C.sv = 3; C.spin = 1; kick(C.p.x, C.p.y, C.p.z, 10); } };

  /* Fit the scene to the window */
  let W, H, tall, dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.75 : 2), base = V(0, 0, 0), look = V(0, 0, 0), reach = 14;
  function fit() {
    W = innerWidth; H = innerHeight; const asp = W / H; tall = asp < .82; R.setPixelRatio(dpr); R.setSize(W, H, false); cam.aspect = asp;
    const spots = tall ? [[-3.3, 1.7], [0, 1.1], [3.3, 1.7], [-2.35, 7.8], [2.35, 7.8]] : [[-8.1, 3.2], [-4.85, 3.9], [-1.6, 4.3], [4.85, 3.9], [8.1, 3.2]], size = tall ? .98 : 1.1;
    toys.forEach((o, i) => { const [x, z] = spots[i]; o.x = x; o.z = z; o.s = size * (tall && i > 2 ? .8 : 1); o.y = ground(x, z) - .02; o.g.position.set(x, o.y, z); o.g.rotation.y = -x * .035; });
    const nw = tall ? 12.6 * Math.min(1, asp / .47) : 19; name.scale.setScalar(nw / FULL); name.position.set(0, tall ? 11.4 : 4.95, -4.5); wide.visible = !tall; reach = tall ? 4.6 : 13; HOME.set(tall ? 0 : 1.62, 0, tall ? 7 : 4.9);
    (tall ? [[-7.6, -1.4, 0, .95], [-6.6, 4.6, .3, .8], [7.6, -1.6, Math.PI, .95], [6.6, 5, 2.8, .8]] : [[-13.4, -.6, .15, 1], [-15.4, 3.4, .5, 1], [13.6, -.8, Math.PI - .1, 1], [15.6, 3.6, 2.8, 1]]).forEach(([x, z, r, s], i) => { const p = palms[i]; p.position.set(x, ground(x, z) - .2, z); p.rotation.y = r; p.scale.setScalar(s); p.updateMatrixWorld(true); });
    const d = tall ? 21 * Math.max(1, .47 / asp) : Math.max(25, 42 / asp), pitch = tall ? .235 : .1; cam.fov = tall ? 61 : 36; base.set(0, tall ? d * .5 : 3 + d * .145, d); look.set(0, base.y - Math.tan(pitch) * d, 0);
    cam.updateProjectionMatrix(); key.position.set(-9, 15, 13); key.target.position.set(0, 0, 2); Object.assign(key.shadow.camera, { left: -19, right: 19, top: 15, bottom: -13, near: 1, far: 46 }); key.shadow.camera.updateProjectionMatrix();
    const a = V(0, 0, 0), b = V(0, 0, 0), M = new T.Matrix4(), P = haloGeo.attributes.position; a.copy(palms[0].userData.top).applyMatrix4(palms[0].matrixWorld); b.copy(palms[2].userData.top).applyMatrix4(palms[2].matrixWorld);
    for (let i = 0; i < BULBS; i++) { const u = i / (BULBS - 1), sag = Math.sin(u * Math.PI) * (tall ? 2.2 : 4); P.setXYZ(i, lerp(a.x, b.x, u), lerp(a.y, b.y, u) - sag - .1 * (i % 2), lerp(a.z, b.z, u) - .6); M.makeTranslation(P.getX(i), P.getY(i) - .08, P.getZ(i)); bulbs.setMatrixAt(i, M); } P.needsUpdate = true; bulbs.instanceMatrix.needsUpdate = true;
    lampA.position.set(tall ? -4 : -9, 4.5, 4); lampB.position.set(tall ? 4 : 9, 4.5, 4); if (Math.abs(ball.p.x) > reach) ball.p.x = 0; if (!C.moved) C.to.copy(HOME);
  }
  ball.p.set(innerWidth / innerHeight < .82 ? 1.6 : 3.2, 7, innerWidth / innerHeight < .82 ? 4.5 : 1.1); fit(); addEventListener('resize', fit);

  /* Pointer, touch and keys */
  const ray = new T.Raycaster(), P2 = new T.Vector2(9, 9), pointer = { x: 0, y: 0 }, tmp = V(0, 0, 0), floor = new T.Plane(V(0, 1, 0), -.12); const bubble = $('#say'); let said = '', talk = { w: 0, h: 0, dirty: true }, touch = matchMedia('(hover:none)').matches, hoverLetter = null, picked = -1, leaving = null;
  const aim = e => { P2.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(P2, cam); };
  const hop = (l, f = 1) => { l.v += 2.3 * f; l.qv += 4; l.r = 1; };
  const inSun = () => ray.ray.direction.angleTo(U[night ? 'moonDir' : 'sunDir'].value) < (night ? .08 : .16);
  addEventListener('pointermove', e => { pointer.x = e.clientX / W * 2 - 1; pointer.y = e.clientY / H * 2 - 1; if (e.target !== canvas) return; aim(e); const h = ray.intersectObjects(name.children, false)[0], l = h && letters.find(q => q.m === h.object); if (l && l !== hoverLetter) hop(l, .8); hoverLetter = l; canvas.style.cursor = l || inSun() ? 'pointer' : ''; }, { passive: true });
  canvas.addEventListener('click', e => { aim(e); const c = ray.intersectObject(shell, false)[0], b = ray.intersectObject(ball.m, false)[0], h = ray.intersectObjects(name.children, false)[0];
    if (c) return jump(); if (b) { ball.v.set((ball.p.x - b.point.x) * 7, 8, -2 + (ball.p.z - b.point.z) * 3); return; } if (h) { const l = letters.find(q => q.m === h.object); letters.forEach(q => setTimeout(() => hop(q, 1.3 - Math.abs(q.x - l.x) * .1), Math.abs(q.x - l.x) * 95)); return; }
    if (inSun()) return flip(); picked = -1; if (ray.ray.intersectPlane(floor, tmp) && tmp.z > -9) { C.moved = true; C.to.set(clamp(tmp.x, -reach, reach), 0, clamp(tmp.z, -3.6, tall ? 10.5 : 8.5)); } });
  links.forEach((a, i) => { const come = () => { picked = i; }; a.addEventListener('pointerenter', e => e.pointerType === 'mouse' && come()); a.addEventListener('focus', () => !touch && come()); a.addEventListener('pointerleave', () => { if (!touch && picked === i) picked = -1; }); a.addEventListener('blur', () => { if (!touch && picked === i) picked = -1; });
    a.addEventListener('click', e => { if (touch && e.detail && C.near !== i) { e.preventDefault(); picked = i; return; } if (leaving || e.metaKey || e.ctrlKey || e.shiftKey || e.button || window !== top) return; e.preventDefault(); leaving = { i, t: 0 }; picked = i; jump(.8); $('#iris').style.setProperty('--c', a.dataset.c); root.classList.add('leaving'); setTimeout(() => location.href = a.href, 780); }); });
  addEventListener('pageshow', e => { if (e.persisted) { leaving = null; root.classList.remove('leaving'); } });
  const dirs = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
  addEventListener('keydown', e => { if (root.dataset.theme !== 'beach' || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (dirs[k]) { C.keys.add(k); picked = -1; C.moved = true; e.preventDefault(); } else if (k === ' ' && document.activeElement === document.body) { jump(); e.preventDefault(); } else if (k === 'Enter' && document.activeElement === document.body && C.near >= 0) links[C.near].click(); }); addEventListener('keyup', e => C.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => C.keys.clear());
  const button = $('#flip'), say = () => { button.textContent = night ? 'Make it day' : 'Make it night'; root.classList.toggle('night', !!night); }, flip = () => { night = night ? 0 : 1; say(); letters.forEach((l, i) => setTimeout(() => hop(l, .7), i * 45)); }; button.onclick = flip; say();

  /* Every frame */
  const M = new T.Matrix4(), Q = new T.Quaternion(), O = V(0, 0, 0), one = V(1, 1, 1), camAt = V(0, 0, 0), eye = V(0, 0, 0), axis = V(0, 0, 0); let away = false, t = 0, last = 0, slow = 0, frames = 0, par = { x: 0, y: 0 };
  function step(dt) {
    t += dt; U.t.value = t; const n = U.n.value = near(U.n.value, night, 1.9, dt), day = 1 - n;
    for (const k in two) U[k].value.lerpColors(two[k][0], two[k][1], n);
    U.sunDir.value.set(0, lerp(tall ? .1 : .085, -.45, n), -1); U.moonDir.value.set(tall ? .17 : .47, lerp(-.4, tall ? .43 : .155, n), -1);
    hemi.color.lerpColors(new T.Color('#ffe9e2'), new T.Color('#7d86ff'), n); hemi.groundColor.lerpColors(new T.Color('#ffb27a'), new T.Color('#4b2f86'), n); hemi.intensity = lerp(1.15, 1.25, n); key.color.lerpColors(new T.Color('#fff0d8'), new T.Color('#a9b6ff'), n); key.intensity = lerp(2.6, 1.25, n); rim.color.lerpColors(new T.Color('#ffb070'), new T.Color('#8fa0ff'), n); rim.intensity = lerp(2.2, 1.6, n); S.environmentIntensity = lerp(.42, .22, n); lampA.intensity = lampB.intensity = n * 42;
    front.color.lerpColors(new T.Color('#4a0f4f'), new T.Color('#ffeab5'), n); front.emissive.set('#ff8a3c'); front.emissiveIntensity = n * (.34 + .05 * Math.sin(t * 9) * Math.sin(t * 2.3)); sides.color.lerpColors(new T.Color('#ff4b45'), new T.Color('#d92a78'), n); sides.emissive.set('#d01a6a'); sides.emissiveIntensity = n * .5;
    puffMat.color.lerpColors(new T.Color('#fff1ee'), new T.Color('#5a4ba0'), n); puffMat.emissiveIntensity = .38 * day + .05; puffMat.emissive.set(n > .5 ? '#3a2a90' : '#ff8fa0'); bulbMat.emissiveIntensity = .15 + n * 1.4; halo.material.opacity = n * (.8 + .12 * Math.sin(t * 3)); dust.material.color.copy(U.sand.value);

    // Letters fall in one at a time, then hop when touched
    for (const l of letters) { if (l.wait > 0) { l.wait -= dt; l.m.visible = l.wait <= 0; if (l.wait > 0) continue; } l.m.visible = true; l.v += away ? 26 * dt : (-l.h * 46 - l.v * 6.5) * dt; l.h += l.v * dt; l.qv += (-l.q * 190 - l.qv * 11) * dt; l.q += l.qv * dt; l.r = Math.max(0, l.r - dt * 1.5); const q = clamp(l.q, -.35, .35); l.m.scale.set(1 - q * .5, 1 + q, 1 - q * .5); l.m.position.y = l.y + l.h + Math.sin(t * 1.15 + l.x * 1.3) * .018; l.m.rotation.x = Math.sin(t * .9 + l.x) * .03; l.m.rotation.z = Math.sin(l.r * 9) * l.r * .09; }

    aura.scale.set(name.scale.x * 11, name.scale.x * 4.6, 1); aura.position.set(0, name.position.y + name.scale.x * .75, -6); aura.material.opacity = n * (.5 + .05 * Math.sin(t * 2));

    // Crab
    let mx = 0, mz = 0; for (const k of C.keys) { mx += dirs[k][0]; mz += dirs[k][1]; } const speed = 8.2;
    if (picked >= 0) { const o = toys[picked], side = o.x > .5 ? -1 : 1; C.to.set(o.x + side * (tall ? 1.4 : 1.65), 0, o.z + (tall ? .8 : .7)); }
    if (mx || mz) { const l = Math.hypot(mx, mz); C.to.set(clamp(C.p.x + mx / l * 1.2, -reach, reach), 0, clamp(C.p.z + mz / l * 1.2, -3.6, tall ? 10.5 : 8.5)); }
    tmp.set(C.to.x - C.p.x, 0, C.to.z - C.p.z); const far = tmp.length(), want = Math.min(speed, far * 5); if (far > .02) tmp.multiplyScalar(want / far); else tmp.set(0, 0, 0); C.v.x = near(C.v.x, tmp.x, 9, dt); C.v.z = near(C.v.z, tmp.z, 9, dt); C.p.x += C.v.x * dt; C.p.z += C.v.z * dt;
    toys.forEach((o, i) => { const dx = C.p.x - o.x, dz = C.p.z - o.z, d = Math.hypot(dx, dz) || 1, r = tall ? 1.35 : 1.55; if (d < r && d > .01) { C.p.x += dx / d * (r - d) * .5 - dz / d * dt * 3 * Math.sign(C.v.x || 1) * (picked === i ? 0 : 1); C.p.z += dz / d * (r - d) * .5 + .01; } });
    const go = Math.hypot(C.v.x, C.v.z), busy = clamp(go / 3, 0, 1); C.idle = busy > .1 || picked >= 0 ? 0 : C.idle + dt; walk.value = near(walk.value, busy, 12, dt); phase.value += dt * (3 + go * 3.4); wave.value = near(wave.value, C.near >= 0 && busy < .2 || C.idle % 7 > 5.2 ? 1 : 0, 6, dt);
    C.p.y = ground(C.p.x, C.p.z); if (C.y > 0 || C.vy > 0) { C.vy -= 20 * dt; C.y += C.vy * dt; if (C.y <= 0) { C.y = 0; C.sv = C.vy * .7; C.vy = 0; kick(C.p.x, C.p.y, C.p.z, 9); } } C.sv += (-C.sq * 170 - C.sv * 10) * dt; C.sq = clamp(C.sq + C.sv * dt, -.4, .4); C.spin = Math.max(0, C.spin - dt * 1.45);
    crab.position.set(C.p.x, C.p.y + C.y + Math.abs(Math.sin(phase.value)) * .05 * busy, C.p.z); const cs = tall ? .76 : 1.12; crab.scale.set(cs * (1 - C.sq * .5), cs * (1 + C.sq + Math.sin(t * 2.6) * .012), cs * (1 - C.sq * .5)); crab.rotation.set(-.06, clamp(C.v.x * .05, -.45, .45) - C.p.x * .02 + (C.spin ? (1 - C.spin) ** 2 * (3 - 2 * (1 - C.spin)) * Math.PI * 2 : 0), Math.sin(phase.value * .5) * .06 * busy - C.v.x * .012);
    U.crab.value.copy(C.p); stepped += go * dt; if (stepped > .32 && C.y < .05) { stepped = 0; if (C.p.z > -1) for (const s of [-1, 1]) Object.assign(marks[pi++ % PRINTS], { x: C.p.x + s * (.5 + Math.random() * .22) * cs, z: C.p.z + .1 + (Math.random() - .5) * .3, l: 1 }); if (go > 5) kick(C.p.x, C.p.y, C.p.z, 1, .5); }
    marks.forEach((m, i) => { m.l = Math.max(0, m.l - dt / 9); O.set(m.x, ground(m.x, m.z) + .035, m.z); axis.setScalar(Math.min(1, m.l * 2)); prints.setMatrixAt(i, M.compose(O, Q.identity(), axis)); }); prints.instanceMatrix.needsUpdate = true;
    specks.forEach((s, i) => { if (s.l > 0) { s.v.y -= 11 * dt; s.p.addScaledVector(s.v, dt); s.l -= dt * 1.3; if (s.p.y < -.1) s.l = 0; } axis.setScalar(Math.max(0, s.l)); dust.setMatrixAt(i, M.compose(s.p, Q.identity(), axis)); }); dust.instanceMatrix.needsUpdate = true;

    // Beach ball: bounces, rolls and floats back in
    { const b = ball, g = ground(b.p.x, b.p.z) + b.r; b.v.y -= 15 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < g) { b.p.y = g; if (b.v.y < -1.5) kick(b.p.x, g - b.r, b.p.z, 4, .8); b.v.y = b.v.y < -1 ? -b.v.y * .6 : 0; const f = Math.exp(-dt * .9); b.v.x *= f; b.v.z *= f; } if (b.p.z < -1.6) b.v.z += dt * 5; if (b.p.z > (tall ? 10 : 7.6)) b.v.z -= dt * 9; if (Math.abs(b.p.x) > reach) b.v.x -= Math.sign(b.p.x) * dt * 14;
      const hit = (x, y, z, r, px = 0, pz = 0) => { const dx = b.p.x - x, dy = b.p.y - y, dz = b.p.z - z, d = Math.hypot(dx, dy, dz); if (d < r + b.r && d > .01) { const k = (r + b.r - d) / d; b.p.x += dx * k; b.p.z += dz * k; const vn = ((b.v.x - px) * dx + (b.v.z - pz) * dz) / d; if (vn < 0) { b.v.x -= dx / d * vn * 1.75; b.v.z -= dz / d * vn * 1.75; b.v.y += Math.min(4, -vn * .55); } } }; hit(C.p.x, C.p.y + C.y + .7, C.p.z, .8, C.v.x, C.v.z); toys.forEach(o => hit(o.x, .8, o.z, 1.15));
      axis.set(b.v.z, 0, -b.v.x); const s = axis.length(); if (s > .01) b.m.quaternion.premultiply(Q.setFromAxisAngle(axis.divideScalar(s), s * dt / b.r)); b.m.position.copy(b.p); }

    // Toys wake up as the crab arrives
    C.near = picked; if (picked < 0 && (t > 3.4 || C.moved)) { let best = tall ? 1.8 : 2.1; toys.forEach((o, i) => { const d = Math.hypot(C.p.x - o.x, C.p.z - o.z); if (d < best) { best = d; C.near = i; } }); }
    toys.forEach((o, i) => { const on = C.near === i; o.on = near(o.on, on ? 1 : 0, 5, dt); o.a.classList.toggle('on', on); if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) kick(o.x, o.y, o.z + .6, 12, 1.3); } else o.pop = clamp(o.pop + dt * (away ? -2.6 : 1.25), 0, 1); const u = o.pop, e = u >= 1 ? 1 : 1 - Math.pow(2, -9 * u) * Math.cos(u * 11); o.g.scale.setScalar(Math.max(.001, o.s * e * (1 + o.on * .06))); o.tick(o.on, t + i, dt, crab.position); });

    // Scenery
    palms.forEach((p, i) => { p.userData.crown.rotation.z = Math.sin(t * .9 + i * 2) * .055; p.userData.crown.rotation.x = Math.sin(t * .7 + i) * .045; }); fort.userData.flag.rotation.y = Math.sin(t * 3.2) * .5; ship.position.set((t * .7 + 34) % 84 - 42, -.1 + Math.sin(t * 1.1) * .16, -48); ship.rotation.set(Math.sin(t * .8) * .04, 0, Math.sin(t * .95) * .055); ship.scale.setScalar(1.35);
    clouds.forEach((c, i) => { c.position.x += dt * (.35 + i * .06); if (c.position.x > 115) c.position.x = -115; }); gulls.forEach((g, i) => { const a = t * .2 + i * 2.1; g.position.set(Math.cos(a) * (15 + i * 5), 11.5 + i * 1.3 + Math.sin(t + i), -24 + Math.sin(a) * 8); g.rotation.y = -a + Math.PI; g.userData.flap(Math.sin(t * 7 + i * 2) * .5); g.visible = n < .6; });
    cometAt -= dt; if (cometAt < 0) cometAt = 5 + Math.random() * 6; const cu = 1 - cometAt; comet.material.opacity = n * (cu > 0 ? Math.sin(cu * Math.PI) : 0); comet.position.set(-34 + cu * 62, (tall ? 62 : 36) - cu * 13, -140); comet.rotation.z = -.26;

    // Camera: swoops in from over the water, then leans with the pointer
    par.x = near(par.x, pointer.x, 2.5, dt); par.y = near(par.y, pointer.y, 2.5, dt); const u = 1 - Math.pow(1 - clamp(t / 3.4, 0, 1), 4), sway = tall ? .6 : 2; eye.set(base.x + par.x * sway + Math.sin(t * .25) * .25 + (1 - u) * -7, base.y - par.y * sway * .45 + (1 - u) * -4.4, base.z + (1 - u) * -7); eye.y = Math.max(1.6, eye.y); camAt.set(look.x + par.x * sway * .15, look.y + (1 - u) * 1.6, look.z);
    if (leaving) { leaving.t += dt; const o = toys[leaving.i], e = smooth(0, .8, leaving.t); eye.lerp(axis.set(o.x, o.y + 2, o.z + 4.6), e * .92); camAt.lerp(axis.set(o.x, o.y + 1.1, o.z), e); } cam.position.copy(eye); cam.lookAt(camAt); cam.updateMatrixWorld(); sky.position.copy(eye);

    // The crab talks: about the toy beside it, or how to play
    { const hi = C.near < 0 && !C.moved && t > 3.6, key = C.near >= 0 ? C.near : hi ? 'hi' : ''; if (key !== said) { said = key; talk.dirty = true; bubble.classList.toggle('up', key !== '' && !leaving && !away); if (key === 'hi') bubble.textContent = 'Tap the sand and I’ll run there.'; else if (key !== '') { bubble.innerHTML = links[key].querySelector('p').innerHTML; if (touch) bubble.querySelector('b').textContent += ' Tap the toy to open it.'; } }
      if (away || leaving) bubble.classList.remove('up'); if (talk.dirty || talk.W !== W) { talk = { w: bubble.offsetWidth, h: bubble.offsetHeight, W }; } O.set(C.p.x, C.p.y + C.y + 2.05 * crab.scale.y, C.p.z).project(cam); const x = (O.x + 1) / 2 * W, y = (1 - O.y) / 2 * H, bw = talk.w, l = clamp(x - bw / 2, 12, W - bw - 12); bubble.style.transform = `translate3d(${l.toFixed(1)}px,${Math.max(66, Math.min(y - 14, tall ? H * .605 : H) - talk.h).toFixed(1)}px,0)`; bubble.classList.toggle('free', tall); bubble.style.setProperty('--tip', clamp(x - l, 26, bw - 26).toFixed(1) + 'px'); }

    // Keep each link on top of its toy
    const px = (x, y, z) => { O.set(x, y, z).project(cam); return [(O.x + 1) / 2 * W, (1 - O.y) / 2 * H]; }; for (const o of toys) { const top = px(o.x, o.y + o.size * o.s, o.z), foot = px(o.x, o.y, o.z + 1.0 * o.s), r = px(o.x + 1.45 * o.s, o.y, o.z), w = tall ? 118 : Math.max(120, (r[0] - top[0]) * 1.95); const gap = Math.round(foot[1] - top[1]), wr = Math.round(w), op = clamp(o.pop * 3 - 1, 0, 1).toFixed(2), zi = o.on > .3 ? 2 : 1, st = o.a.style, was = o.was ||= {}; if (was.w !== wr) st.width = (was.w = wr) + 'px'; if (was.g !== gap) st.setProperty('--gap', (was.g = gap) + 'px'); if (was.o !== op) st.opacity = was.o = op; if (was.z !== zi) st.zIndex = was.z = zi; st.transform = `translate3d(${(foot[0] - w / 2).toFixed(2)}px,${top[1].toFixed(2)}px,0)`; }
  }
  function frame(now) {
    requestAnimationFrame(frame); if (root.dataset.theme !== 'beach') { last = now; return; } const raw = (now - last) / 1000; last = now; if (raw > .5) return; let dt = Math.min(raw, .1); while (dt > 0) { step(Math.min(dt, .034)); dt -= .034; } R.render(S, cam);
    // Only a steady slowdown lowers the sharpness, never a one-off hiccup
    if (raw < .1 && t > 5 && ++frames > 90) { slow = lerp(slow || raw, raw, .03); if (slow > .024 && dpr > 1) { dpr = Math.max(1, dpr - .35); frames = 0; slow = 0; fit(); } } }
  await breathe(); step(.001); await R.compileAsync(S, cam).catch(() => R.compile(S, cam)); // the graphics card gets ready in the background
  R.render(S, cam); last = performance.now(); requestAnimationFrame(frame);
  const exit = () => { away = true; jump(1.2); }, enter = () => { away = false; t = 0; letters.forEach((l, i) => { l.h = -4.5; l.v = 0; l.wait = .35 + l.row * .4 + (i % 9) * .07; l.m.visible = false; }); toys.forEach((o, i) => { o.pop = 0; o.wait = .6 + i * .12; }); C.p.set(-reach - 3, 0, 3); C.to.copy(HOME); C.moved = false; ball.p.y = 9; last = performance.now(); };
  window.shore = { exit, enter, R, step, flip, jump, C, toys }; // handy in the console
  opened(true);
}
const canDo = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
if (canDo() && !matchMedia('(prefers-reduced-motion:reduce)').matches) start().catch(e => { console.error('Staying on the flat page:', e); root.classList.remove('live', 'ready'); opened(false); }); else opened(false);
