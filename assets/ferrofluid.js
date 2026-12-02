/*
 * ferrofluid.js — boule de ferrofluide noir aimantée par la souris.
 * Usage :  <div id="hero" style="height:100vh"></div>
 *          <script src="ferrofluid.js"></script>
 *          <script>Ferrofluid.mount(document.getElementById('hero'));</script>
 * Options : { background:'#a7a7a7', onField:(f)=>{}, shiftX:0, shiftY:0 (fractions of width/height, or functions) }   Renvoie { destroy() }.
 * Aucune dépendance (WebGL2).
 */
(function(){
const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS=`#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uShift;uniform float uShiftY;uniform vec3 uMag;uniform float uStr;uniform vec3 uBg;
out vec4 o;
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float cone(vec3 p,vec3 a,vec3 b,float ra,float rb){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(ra,rb,h);}
float map(vec3 p){
  float t=uTime;
  vec3 n=normalize(p+1e-5);
  float wob=sin(p.x*2.7+t*.9)*sin(p.y*3.1+t*1.2)*sin(p.z*2.5+t*.7)*.06;
  float d=length(p)-.78+wob;
  vec3 dir=normalize(uMag+vec3(0.,1e-4,0.));
  float face=smoothstep(-.1,1.,dot(n,dir));
  vec3 q=n*4.2,id=floor(q);float f=9.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
    vec3 c=id+vec3(i,j,k);vec3 h=fract(sin(c*vec3(12.9,78.2,37.7))*43758.5);
    f=min(f,length(q-(c+.3+.4*h)));}
  float sp=pow(max(1.-f/.62,0.),2.);
  d-=sp*uStr*face*.3*smoothstep(1.5,.85,length(p));
  float L=length(uMag);
  float reach=mix(.5,min(L,1.85),clamp(uStr*.85,0.,1.));
  vec3 tip=dir*reach;
  d=smin(d,cone(p,dir*.35,tip,.26,.035+.02*sin(t*3.)),.22);
  float drop=length(p-mix(tip,uMag,.6))-.07*smoothstep(.6,1.3,uStr);
  d=smin(d,drop,.18);
  return d;
}
vec3 nrm(vec3 p){vec2 e=vec2(.0015,-.0015);
  return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
vec3 env(vec3 r){
  float g=.5+.5*r.y;
  vec3 c=mix(vec3(.005),vec3(.1),g);
  c+=vec3(1.)*smoothstep(.82,.95,r.y)*1.6;
  c+=vec3(1.)*smoothstep(.9,.975,dot(r,normalize(vec3(-1.,.35,.5))))*1.4;
  c+=vec3(.75)*smoothstep(.92,.985,dot(r,normalize(vec3(1.,-.15,.6))))*.9;
  return c;
}
vec3 chrome(vec3 r){
  float y=r.y;
  vec3 c=mix(vec3(.30),vec3(1.),smoothstep(-.05,.85,y));
  c=mix(vec3(.025),c,smoothstep(-.22,.02,y));
  c+=vec3(.22)*smoothstep(-.35,-1.,y);
  c+=vec3(1.4)*smoothstep(.9,.975,dot(r,normalize(vec3(-1.,.35,.5))));
  c+=vec3(.9)*smoothstep(.92,.985,dot(r,normalize(vec3(1.,-.15,.6))));
  c+=vec3(.6)*smoothstep(.8,.99,dot(r,normalize(vec3(.2,.1,1.))));
  return c;
}
void main(){
  vec2 uv=(gl_FragCoord.xy*2.-uRes)/uRes.y;uv.x-=uShift;uv.y-=uShiftY;
  vec3 ro=vec3(0.,0.,3.2),rd=normalize(vec3(uv,-1.8));
  float t=0.,md=1e3;bool hit=false;
  for(int i=0;i<140;i++){
    float d=map(ro+rd*t);md=min(md,d);
    if(d<.0008){hit=true;break;}
    t+=d*.45;if(t>7.)break;
  }
  float v=1.; // no vignette: pure background colour
  vec3 bg=uBg*v*mix(.78,1.,smoothstep(0.,.45,md));
  vec3 col=bg;
  if(hit){
    vec3 p=ro+rd*t,n=nrm(p),r=reflect(rd,n);
    float f=.05+.95*pow(1.-max(dot(n,-rd),0.),5.);
    col=chrome(r)*(.78+.22*f); // chrome: mirror reflection of a studio environment
  }
  o=vec4(pow(col,vec3(1./2.2)),1.);
}`;
function mount(el,opts){
  opts=Object.assign({background:'#a7a7a7',onField:null,shiftX:0,shiftY:0},opts||{});
  const val=v=>typeof v==='function'?v():v;const shiftOf=()=>val(opts.shiftX),shiftYOf=()=>val(opts.shiftY);
  const cv=document.createElement('canvas');
  cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
  if(getComputedStyle(el).position==='static')el.style.position='relative';
  el.appendChild(cv);
  const gl=cv.getContext('webgl2',{antialias:false});
  if(!gl){el.style.background=opts.background;return {destroy(){cv.remove();}};}
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);
    if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(x));return x;};
  const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));
  gl.linkProgram(pr);gl.useProgram(pr);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  const U={};['uRes','uTime','uMag','uStr','uBg','uShift','uShiftY'].forEach(n=>U[n]=gl.getUniformLocation(pr,n));
  const hex=opts.background.replace('#','');const bg=[0,2,4].map(i=>Math.pow(parseInt(hex.substr(i,2),16)/255,2.2));
  let W=1,H=1;
  const resize=()=>{const r=el.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.25);
    W=Math.max(1,Math.floor(r.width*d));H=Math.max(1,Math.floor(r.height*d));cv.width=W;cv.height=H;gl.viewport(0,0,W,H);};
  const ro=new ResizeObserver(resize);ro.observe(el);resize();
  let mx=0,my=0,inside=false,down=false,auto=true;const mag=[0,.9,.3];let str=0;
  const toWorld=(u,v)=>{const len=Math.hypot(u,v,1.8),rz=-1.8/len,t=(0.3-3.2)/rz;return [u/len*t,v/len*t,.3];};
  const onMove=e=>{const r=el.getBoundingClientRect();
    mx=((e.clientX-r.left)*2-r.width)/r.height-shiftOf()*2*r.width/r.height;my=-((e.clientY-r.top)*2-r.height)/r.height-shiftYOf()*2;
    inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;auto=false;};
  const onDown=e=>{down=true;onMove(e);},onUp=()=>{down=false;};
  addEventListener('pointermove',onMove);addEventListener('pointerdown',onDown);addEventListener('pointerup',onUp);
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0=performance.now();let raf;
  let onScreen=true;const io=new IntersectionObserver(es=>{onScreen=es[0].isIntersecting;});io.observe(el);
  const frame=now=>{
    if(!onScreen||document.hidden){raf=requestAnimationFrame(frame);return;}
    const t=(now-t0)/1000,asp=W/H;
    if(auto){mx=asp*.56*Math.cos(t*.5);my=.44*Math.sin(t*.65);}
    const w=toWorld(mx,my);for(let i=0;i<3;i++)mag[i]+=(w[i]-mag[i])*.09;
    const L=Math.hypot(mag[0],mag[1],mag[2]);
    const near=Math.min(1,Math.max(.25,1.7-.5*L));
    const target=(inside||auto)?near*(down?1.55:1):0;str+=(target-str)*.06;
    gl.uniform2f(U.uRes,W,H);gl.uniform1f(U.uShift,shiftOf()*2*W/H);gl.uniform1f(U.uShiftY,shiftYOf()*2);gl.uniform1f(U.uTime,still?0:t);
    gl.uniform3f(U.uMag,mag[0],mag[1],mag[2]);gl.uniform1f(U.uStr,str);
    gl.uniform3f(U.uBg,bg[0],bg[1],bg[2]);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(opts.onField)opts.onField({x:mag[0],y:mag[1],strength:str,auto});
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  return {destroy(){cancelAnimationFrame(raf);ro.disconnect();io.disconnect();removeEventListener('pointermove',onMove);
    removeEventListener('pointerdown',onDown);removeEventListener('pointerup',onUp);cv.remove();}};
}
window.Ferrofluid={mount};
})();
