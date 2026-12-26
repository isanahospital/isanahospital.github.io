/*
  Isana: tiny builders putting the hospital's logo together on a drafting table.
  Everything is drawn live from the vector logo (logo-parts.js); there is no video and no outside library.
  One round lasts T seconds. The last thing the builders do is roll a fresh sheet of paper over the finished
  logo, so the end of the round and its beginning are the same picture and the loop has no visible join.
*/
(function(){
'use strict';
var T=62,LOGO=window.LOGO,canvas=document.getElementById('scene');
var gl=canvas&&canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'});
if(!gl||!LOGO){document.documentElement.classList.add('still');return}

/* ---------- small helpers ---------- */
var PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos,min=Math.min,max=Math.max,abs=Math.abs;
function hyp(a,b,c){return Math.sqrt(a*a+b*b+(c?c*c:0))}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function mix(a,b,k){return a+(b-a)*k}
function ease(a,b,v){v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)}
function rgb(h){var n=parseInt(h.slice(1),16);return[(n>>16)/255,(n>>8&255)/255,(n&255)/255]}
var seed=7;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
function pick(a){return a[Math.floor(rnd()*a.length)]}
var NAVY=rgb('#0D233A'),TEAL=rgb('#1B7D85'),GOLD=rgb('#E9B44C'),DGOLD=rgb('#C5A059'),WHITE=rgb('#FFFFFF'),CREAM=rgb('#F4EFE2'),STEEL=rgb('#B9C6CC'),DARK=rgb('#22303C'),WOOD=rgb('#D9A066');

/* ---------- the plan: where the logo lies on the paper ---------- */
/* World: x to the right, y away from the viewer, z up. 1 unit is 100 units of the logo file. */
var wide,NS,NX,NY,B,PAPER,FIT,CX=5.3,CY=-5.3;
function plan(isWide){
  wide=isWide;
  if(wide){NS=1.3;NX=12.05-1.19*NS;NY=-5.3+14.39*NS;PAPER=[-1.1,-11.55,24.1,.95];B=[-5.5,-17,28.5,6.5];FIT=[-.9,-11.7,23.9,1.1]}
  else{NS=1.12;NX=5.3-5.32*NS;NY=-10.95+10.85*NS;PAPER=[-1.05,-20.2,11.65,.95];B=[-4,-25.5,14.6,6.5];FIT=[-.35,-20,10.95,.8]}
}
function nameX(x){return NX+x/100*NS}
function nameY(y){return NY-y/100*NS}

/* ---------- shaders ---------- */
var COMMON='precision highp float;\n';
var FOG='uniform vec4 uB;uniform vec3 uBack;float fade(vec2 p){vec2 a=smoothstep(uB.xy,uB.xy+vec2(2.6),p)*(1.-smoothstep(uB.zw-vec2(2.6),uB.zw,p));return a.x*a.y;}\n';
function shader(type,src){var s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+COMMON+src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)+src.slice(0,80));return s}
function program(vs,fs){
  var p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
  var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}
  return{p:p,u:u};
}
/* solid things: people, tools, the paper roll */
var solid=program('layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 a0;layout(location=3)in vec4 a1;layout(location=4)in vec4 a2;layout(location=5)in vec4 aC;uniform mat4 uM;out vec3 n,w,l;flat out vec4 c;void main(){vec3 X=vec3(a0.x,a1.x,a2.x),Y=vec3(a0.y,a1.y,a2.y),Z=vec3(a0.z,a1.z,a2.z);w=X*aP.x+Y*aP.y+Z*aP.z+vec3(a0.w,a1.w,a2.w);n=X*aN.x/dot(X,X)+Y*aN.y/dot(Y,Y)+Z*aN.z/dot(Z,Z);l=aP;c=aC;gl_Position=uM*vec4(w,1.);}',
 FOG+'in vec3 n,w,l;flat in vec4 c;uniform vec3 uEye;uniform float uSpin;out vec4 o;void main(){vec3 N=normalize(n),L=normalize(vec3(-.5,.42,.76)),V=normalize(uEye-w);vec3 col=c.rgb;if(c.a>2.5){float a=atan(l.y,l.x)+uSpin;float s=abs(fract(a/6.28318*9.)-.5);col=mix(col,vec3(.55,.74,.76),smoothstep(.46,.485,s)*.75);}float d=max(dot(N,L),0.),h=.5+.5*N.z;vec3 q=col*(.36+.2*h+.62*d);float sp=pow(max(dot(N,normalize(L+V)),0.),c.a>.5&&c.a<1.5?42.:14.);q+=sp*(c.a>.5&&c.a<1.5?.55:.05);q+=pow(1.-max(dot(N,V),0.),3.)*.12*vec3(.7,.85,1.);if(c.a>1.5&&c.a<2.5)q=c.rgb;o=vec4(mix(uBack,q,fade(w.xy)),1.);}');
/* the table and the sheet of paper */
var ground=program('layout(location=0)in vec2 aP;uniform mat4 uM;uniform vec4 uB;out vec2 p;void main(){p=mix(uB.xy-1.,uB.zw+1.,aP);gl_Position=uM*vec4(p,0.,1.);}',
 FOG+'in vec2 p;uniform vec4 uPaper;uniform vec2 uRoll;uniform vec2 uLamp;out vec4 o;float g(vec2 q,float s,float w){vec2 a=abs(fract(q/s+.5)-.5)*s,f=fwidth(q);vec2 k=1.-smoothstep(vec2(w),vec2(w)+f,a);return max(k.x,k.y);}float h(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}void main(){vec3 mat=mix(vec3(.075,.21,.29),vec3(.09,.29,.36),g(p,2.,.012)*.8+g(p,.5,.004)*.28);vec2 c=(uPaper.xy+uPaper.zw)*.5,e=(uPaper.zw-uPaper.xy)*.5;vec2 q=abs(p-c)-e;float d=length(max(q,0.))+min(max(q.x,q.y),0.);vec2 q2=abs(p-c-vec2(.28,-.24))-e;float ds=length(max(q2,0.))+min(max(q2.x,q2.y),0.);mat*=1.-.5*(1.-smoothstep(-.1,.55,ds));vec3 pap=vec3(.975,.968,.94)-.012*h(floor(p*90.));pap=mix(pap,vec3(.36,.68,.71),g(p-vec2(5.3,-5.3),1.,.009)*.42+g(p-vec2(5.3,-5.3),.2,.0035)*.13);float in2=max(max(abs(p.x-c.x)-e.x,abs(p.y-c.y)-e.y)+.38,0.);pap=mix(pap,vec3(.11,.49,.52),(1.-smoothstep(.0,.02+fwidth(p.x),abs(max(abs(p.x-c.x)-e.x,abs(p.y-c.y)-e.y)+.38)))*.6);float a=1.-smoothstep(0.,fwidth(d)*1.2,d);vec3 col=mix(mat,pap,a);float r=p.x-uRoll.x;col*=1.-.42*smoothstep(uRoll.y*2.6,0.,r)*step(-.05,r)*step(.01,uRoll.y)*(1.-smoothstep(-.1,.3,abs(p.y-c.y)-e.y));float lamp=1.06-.34*smoothstep(3.,17.,length((p-uLamp)*vec2(.8,1.)));o=vec4(mix(uBack,col*lamp,fade(p)),1.);}');
/* painted parts of the emblem: navy ring by rollers, teal ring in tiles, white floor by brooms */
var paint=program('layout(location=0)in vec2 aP;uniform mat4 uM;out vec2 p;void main(){p=(aP*2.-1.)*5.2;gl_Position=uM*vec4(p+vec2(5.3,-5.3),.03,1.);}',
 'in vec2 p;uniform vec4 uGo;uniform float uClip;out vec4 o;float band(float r,float a,float b){float f=fwidth(r);return smoothstep(a-f,a+f,r)*(1.-smoothstep(b-f,b+f,r));}void main(){if(p.x+5.3<uClip)discard;float r=length(p),a=atan(p.y,p.x);if(a<0.)a+=6.2831853;vec4 c=vec4(0.);float q=fract(a/1.5707963);float edge=uGo.x>.999?2.:uGo.x+(.003*sin(r*40.)+.002*sin(r*97.))*smoothstep(0.,.06,uGo.x);c=mix(c,vec4(.051,.137,.227,1.),band(r,3.98,4.53)*step(q,edge)*step(.0001,uGo.x));float t=a/6.2831853*48.;float k=floor(t),m=mod(k,6.),f=fract(t);float on=step((m+1.)/6.,uGo.y+.0001);float gap=(1.-smoothstep(.0,.05,min(f,1.-f)))*(1.-uGo.w)*.75;vec3 tl=vec3(.106,.49,.522)*(1.+.1*(fract(sin(k*7.3)*91.)-.5)*(1.-uGo.w));c=mix(c,vec4(mix(tl,vec3(.86,.93,.92),gap),1.),band(r,3.53,4.03)*on);float w=uGo.z*3.57+.05*sin(a*14.)*(1.-uGo.z)+.03*sin(a*31.)*(1.-uGo.z);c=mix(c,vec4(1.),(1.-smoothstep(w-fwidth(r),w+fwidth(r),r))*step(.002,uGo.z));if(c.a<.01)discard;o=vec4(c.rgb*c.a,c.a);}');
/* pencil lines */
var lines=program('layout(location=0)in vec2 aP;layout(location=1)in float aT;uniform mat4 uM;out float t;out float x;void main(){t=aT;x=aP.x;gl_Position=uM*vec4(aP,.045,1.);}',
 'in float t,x;uniform float uT,uA,uClip;out vec4 o;void main(){if(t>uT||x<uClip)discard;float a=.62*uA;o=vec4(vec3(.07,.27,.38)*a,a);}');
/* parts that are carried in: a stack of thin layers makes each part solid */
var plate=program('layout(location=0)in vec2 aP;uniform mat4 uM;uniform vec4 uBox,uPut;uniform vec3 uTop;uniform vec2 uRot;uniform float uN;out vec2 v,w,g;out float k;void main(){v=vec2(aP.x,1.-aP.y);vec2 c=(uBox.xy+uBox.zw)*.5,p=(mix(uBox.xy,uBox.zw,aP)-c)*uPut.w;g=mix(uBox.xy,uBox.zw,aP);w=c+vec2(p.x*uRot.x-p.y*uRot.y,p.x*uRot.y+p.y*uRot.x)+uPut.xy;k=uN<1.5?1.:float(gl_InstanceID)/(uN-1.);gl_Position=uM*vec4(w,uPut.z+uTop.x+(k-1.)*uTop.y,1.);}',
 FOG+'in vec2 v,w,g;in float k;uniform sampler2D uTex;uniform float uShade,uClip,uSheen,uGlow;uniform vec4 uShow;out vec4 o;void main(){if(w.x<uClip)discard;if(uShow.x>.5){float m=uShow.x<1.5?g.x:abs(g.x-uShow.w);float s=uShow.x<2.5?1.:0.;if(uShow.x<1.5){if(g.x>uShow.y)discard;}else if(uShow.x<2.5){if(abs(g.x-uShow.w)>uShow.y)discard;}else{bool a=g.x<uShow.w?g.x<uShow.y:g.x<uShow.z;if(!a)discard;}}float f=fade(w);if(uShade>=0.){float a=textureLod(uTex,v,uShade).a*.42*f*(1.-uShade*.05);o=vec4(vec3(.02,.06,.1)*a,a);return;}vec4 t=texture(uTex,v);if(t.a<.04)discard;vec3 c=t.rgb/t.a;c=k>.99?c:c*.6;float s=1.-smoothstep(0.,.75,abs(g.x-g.y*.55-uSheen));c+=s*.4*step(.99,k);c+=uGlow;o=vec4(mix(uBack,c,f)*t.a,t.a);}');
/* soft shadows under people, and light */
var blob=program('layout(location=0)in vec2 aP;layout(location=1)in vec4 a0;layout(location=2)in vec4 a1;layout(location=3)in vec2 a2;uniform mat4 uM;out vec2 q;out vec4 c;out vec2 w;void main(){q=aP*2.-1.;vec2 h=a0.zw,s=normalize(vec2(-h.y,h.x))*a2.x;w=a0.xy+h*q.x+s*q.y;c=a1;gl_Position=uM*vec4(w,a2.y,1.);}',
 FOG+'in vec2 q,w;in vec4 c;out vec4 o;void main(){float d=dot(q,q);if(d>1.)discard;float a=(1.-d)*(1.-d)*.5+(1.-d)*.5;a*=abs(c.a)*fade(w);o=c.a<0.?vec4(c.rgb*a,0.):vec4(c.rgb*a,a);}');

/* ---------- shapes ---------- */
function lathe(profile,sides,cap){ /* profile: [radius,z] from bottom to top */
  var P=[],I=[],i,j,n=profile.length;
  for(j=0;j<n;j++){var a=profile[max(j-1,0)],b=profile[min(j+1,n-1)],dz=b[1]-a[1],dr=b[0]-a[0],l=hyp(dz,dr)||1;
    for(i=0;i<=sides;i++){var t=i/sides*TAU;P.push(cos(t)*profile[j][0],sin(t)*profile[j][0],profile[j][1],cos(t)*dz/l,sin(t)*dz/l,-dr/l)}}
  for(j=0;j<n-1;j++)for(i=0;i<sides;i++){var p=j*(sides+1)+i;I.push(p,p+1,p+sides+1,p+1,p+sides+2,p+sides+1)}
  if(cap)[[0,-1],[n-1,1]].forEach(function(e){var c=P.length/6;P.push(0,0,profile[e[0]][1],0,0,e[1]);for(i=0;i<=sides;i++){var t=i/sides*TAU;P.push(cos(t)*profile[e[0]][0],sin(t)*profile[e[0]][0],profile[e[0]][1],0,0,e[1])}for(i=0;i<sides;i++)e[1]>0?I.push(c,c+1+i,c+2+i):I.push(c,c+2+i,c+1+i)});
  return{P:P,I:I};
}
function round(sides,rings,from){var p=[];for(var j=0;j<=rings;j++){var a=mix(from,PI/2,j/rings);p.push([max(cos(a),.0001),sin(a)])}return lathe(p,sides)}
function cube(){var P=[],I=[],D=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];D.forEach(function(n){var u=n[0]?[0,1,0]:[1,0,0],v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],b=P.length/6;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(s){for(var k=0;k<3;k++)P.push((n[k]+u[k]*s[0]+v[k]*s[1])*.5);P.push(n[0],n[1],n[2])});I.push(b,b+1,b+2,b,b+2,b+3)});return{P:P,I:I}}
var small=min(screen.width,screen.height)<=820,cores=navigator.hardwareConcurrency||4,memory=navigator.deviceMemory||4,weak=small&&(cores<=4||memory<=3);
var SHAPES=[small?round(8,5,-PI/2):round(12,8,-PI/2),small?lathe([[.7,0],[1,.1],[1,.9],[.7,1]],6,true):lathe([[.55,0],[.92,.05],[1,.14],[1,.86],[.92,.95],[.55,1]],8,true),cube(),small?round(10,4,0):round(14,5,0),lathe([[1,0],[1,1]],28,true),lathe([[1,0],[.02,1]],12,true),lathe([[1,0],[1,1]],small?10:16,true)];
var CAP=[3200,3400,1600,520,500,200,1000],store=[];
var BALL=0,LIMB=1,BOX=2,DOME=3,DRUM=4,CONE=5,BAND=6;
SHAPES.forEach(function(s,i){
  var vao=gl.createVertexArray();gl.bindVertexArray(vao);
  var b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(s.P),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
  var e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(s.I),gl.STATIC_DRAW);
  var d=new Float32Array(CAP[i]*16),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferData(gl.ARRAY_BUFFER,d.byteLength,gl.DYNAMIC_DRAW);
  for(var k=0;k<4;k++){gl.enableVertexAttribArray(2+k);gl.vertexAttribPointer(2+k,4,gl.FLOAT,false,64,k*16);gl.vertexAttribDivisor(2+k,1)}
  gl.bindVertexArray(null);store[i]={vao:vao,buf:ib,data:d,n:0,count:s.I.length};
});
var quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
var quadVao=gl.createVertexArray();gl.bindVertexArray(quadVao);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
var BCAP=1100,bData=new Float32Array(BCAP*10),bN=0,bBuf=gl.createBuffer(),bVao=gl.createVertexArray();gl.bindVertexArray(bVao);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
gl.bindBuffer(gl.ARRAY_BUFFER,bBuf);gl.bufferData(gl.ARRAY_BUFFER,bData.byteLength,gl.DYNAMIC_DRAW);[[1,4,0],[2,4,16],[3,2,32]].forEach(function(a){gl.enableVertexAttribArray(a[0]);gl.vertexAttribPointer(a[0],a[1],gl.FLOAT,false,40,a[2]);gl.vertexAttribDivisor(a[0],1)});gl.bindVertexArray(null);
var lineVao=gl.createVertexArray(),lineBuf=gl.createBuffer(),lineN=0;gl.bindVertexArray(lineVao);gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,12,8);gl.bindVertexArray(null);

function put(k,ax,ay,az,bx,by,bz,cx,cy,cz,x,y,z,c,m){var s=store[k];if(s.n>=CAP[k])return;var d=s.data,i=s.n++*16;d[i]=ax;d[i+1]=bx;d[i+2]=cx;d[i+3]=x;d[i+4]=ay;d[i+5]=by;d[i+6]=cy;d[i+7]=y;d[i+8]=az;d[i+9]=bz;d[i+10]=cz;d[i+11]=z;d[i+12]=c[0];d[i+13]=c[1];d[i+14]=c[2];d[i+15]=m||0}
/* a shape standing upright, turned to h */
function up(k,x,y,z,sx,sy,sz,h,c,m){var a=cos(h),b=sin(h);put(k,a*sx,b*sx,0,-b*sy,a*sy,0,0,0,sz,x,y,z,c,m)}
/* a rod from one point to another */
function rod(k,x,y,z,X,Y,Z,r,c,m,r2){var dx=X-x,dy=Y-y,dz=Z-z,l=hyp(dx,dy,dz)||.001,ux,uy,uz;if(abs(dz)/l<.95){ux=-dy;uy=dx;uz=0}else{ux=1;uy=0;uz=-dx/(dz||1)}var q=r/hyp(ux,uy,uz);ux*=q;uy*=q;uz*=q;var s=(r2||r)/(r*l);put(k,ux,uy,uz,(dy*uz-dz*uy)*s,(dz*ux-dx*uz)*s,(dx*uy-dy*ux)*s,dx,dy,dz,x,y,z,c,m)}
function spot(x,y,hx,hy,w,r,g,b,a,z){if(bN>=BCAP)return;var i=bN++*10;bData[i]=x;bData[i+1]=y;bData[i+2]=hx;bData[i+3]=hy;bData[i+4]=r;bData[i+5]=g;bData[i+6]=b;bData[i+7]=a;bData[i+8]=w;bData[i+9]=z}

/* ---------- one little builder ---------- */
var quality=weak?.8:1,fine=!weak,SX=.6,SY=-.5,H=.6,TILT=.6; /* direction a shadow falls per unit of height; height of a builder; tangent of the camera's tilt */
var SKIN=['#8A5A3C','#A5704A','#744A30','#B98258','#94633F'].map(rgb);
var CREW=[{v:rgb('#1F8F98'),h:rgb('#FFC83D'),s:rgb('#F2E9D2')},{v:rgb('#F2A93B'),h:rgb('#FFFFFF'),s:rgb('#24506B')},{v:rgb('#23507A'),h:rgb('#FFC83D'),s:rgb('#E7EEF0')},{v:rgb('#F2A93B'),h:rgb('#2AA3AC'),s:rgb('#20384E')}];
var DRAFT={v:rgb('#F6F7F4'),h:rgb('#FFFFFF'),s:rgb('#BFD9DC')};
var TROUSERS=['#20384E','#3B4C5C','#6B5A45','#2B4A63'].map(rgb),STRIPE=rgb('#FBF7D8'),HAIR=rgb('#17130F');
function person(crew){return{c:crew||pick(CREW),skin:pick(SKIN),leg:pick(TROUSERS),k:.93+rnd()*.14,braid:rnd()<.26,ph:rnd()*TAU,n:[]}}
/* w: the person. x,y: feet. h: heading. walk: distance walked so far, or -1 when standing. act: what the hands do. */
function draw(w,x,y,z,h,walk,act,ex,t){
  var S=H*w.k,fx=cos(h),fy=sin(h),rx=fy,ry=-fx,moving=walk>=0,ph=moving?walk*6.2/S:0,sw=moving?sin(ph):0,bob=moving?abs(cos(ph))*.03:0;
  var lean=0,low=0,hop=0,q=t*TAU;
  if(act==='push')lean=.2;else if(act==='roll'||act==='sweep')lean=.1;else if(act==='tile'||act==='weld'){low=.17;lean=.2}else if(act==='sit')low=.24;else if(act==='lower'){low=.12;lean=.13}
  if(act==='cheer'){hop=max(0,sin(q*1.55+w.ph*3))*.2*(.5+.5*sin(w.ph*9))}
  z+=hop*S;
  function P(f,r,u){return[x+(fx*f+rx*r)*S,y+(fy*f+ry*r)*S,z+u*S]}
  function L(a,b,r,c,m){rod(LIMB,a[0],a[1],a[2],b[0],b[1],b[2],r*S,c,m)}
  function O(k,p,a,b,d,c,m){up(k,p[0],p[1],p[2],a*S,b*S,d*S,h,c,m)}
  var hip=.37-low+bob,ch=.66-low+bob;
  /* legs and boots */
  for(var s=-1;s<2;s+=2){var st=sw*s*.17,li=moving?max(0,-cos(ph)*s)*.07:0,foot=act==='sit'?P(.3,s*.075,.05):P(st+(low&&act!=='sit'?-.06+.12*(s>0):0),s*.075,.05+li);L(P(0,s*.07,hip+.02),foot,.062,w.leg);if(fine)O(BALL,[foot[0]+fx*.03*S,foot[1]+fy*.03*S,foot[2]-.005*S],.095,.06,.05,DARK)}
  /* body with a reflective stripe */
  L(P(-.01,0,hip-.05),P(lean,0,ch+.04),.158,w.c.v);
  var m=P(lean*.45,0,mix(hip,ch,.42));O(BAND,[m[0],m[1],m[2]-.02*S],.164,.17,.045,STRIPE);
  /* head */
  var hd=P(lean*1.25+.015,0,ch+.2);O(BALL,hd,.118,.112,.125,w.skin);
  if(w.braid){L(P(lean*1.1-.1,0,ch+.2),P(lean-.17,.0,ch-.1),.042,HAIR);O(BALL,P(lean*1.1-.13,0,ch+.13),.04,.055,.04,WHITE)}
  /* helmet */
  var he=P(lean*1.25+.005,0,ch+.235);O(DOME,he,.15,.142,.135,w.c.h,1);O(BAND,[he[0]+fx*.028*S,he[1]+fy*.028*S,he[2]-.006*S],.19,.155,.02,w.c.h,1);if(fine)O(BOX,P(lean*1.25,0,ch+.345),.19,.035,.05,w.c.h,1);
  /* arms */
  function arms(a,b){[a,b].forEach(function(e,i){var sh=P(lean+.0,(i?1:-1)*.165,ch);L(sh,e,.05,w.c.s);if(fine)O(BALL,e,.05,.05,.05,w.skin)})}
  var A,b2;
  switch(act){
    case'carry':case'lower':var mv=ex.move&&plateAt(ex.move,t),dx=ex.rel?ex.rel[0]:ex.x+(mv?mv[0]:0)-x,dy=ex.rel?ex.rel[1]:ex.y+(mv?mv[1]:0)-y,dl=hyp(dx,dy)||1,u=act==='lower'?mix(1.02,.16,clamp((t-ex.t)*2,0,1)):ex.move?1.02:.62,hx=dx/dl*.2,hy=dy/dl*.2,wx=-hy*.5,wy=hx*.5;arms([x+(hx+wx)*S*1.1,y+(hy+wy)*S*1.1,z+u*S],[x+(hx-wx)*S*1.1,y+(hy-wy)*S*1.1,z+u*S]);break;
    case'push':arms(P(.42,-.12,.6),P(.42,.12,.6));break;
    case'pull':arms(P(-.02,.12,.5),P(.16,.12,.52));break;
    case'cheer':var wv=sin(q*1.3+w.ph*5)*.09;arms(P(.02,-.24+wv,ch+.42),P(.02,.24+wv,ch+.42));break;
    case'pencil':var tip=P(.3,.02,.02),top=P(-.02,.1,.86);rod(LIMB,mix(tip[0],top[0],.16),mix(tip[1],top[1],.16),mix(tip[2],top[2],.16),top[0],top[1],top[2],.035*S,GOLD);rod(CONE,mix(tip[0],top[0],.17),mix(tip[1],top[1],.17),mix(tip[2],top[2],.17),tip[0],tip[1],tip[2],.034*S,DARK);A=P(.16,.03,.45);b2=P(.1,.07,.6);arms(A,b2);break;
    case'roll':case'sweep':var wd=(act==='roll'?.25:.21)/S,e=.55+(act==='sweep'?sin(q*1.7+w.ph)*.07:0);rod(LIMB,P(.1,.04,.62)[0],P(.1,.04,.62)[1],P(.1,.04,.62)[2],P(e,0,.07)[0],P(e,0,.07)[1],P(e,0,.07)[2],.02*S,WOOD);A=P(e,-wd,.075);b2=P(e,wd,.075);if(act==='roll')rod(LIMB,A[0],A[1],A[2],b2[0],b2[1],b2[2],.075*S,ex.c);else{var bc=P(e,0,.06);up(BOX,bc[0],bc[1],bc[2],.09*S,wd*2*S,.11*S,h,WOOD)}arms(P(.17,-.02,.56),P(.29,.05,.42));break;
    case'tile':var o=sin(q*1.8+w.ph)*.06;arms(P(.3+o,-.1,.1),P(.3-o,.1,.1));if(ex&&ex.c)O(BOX,P(-.02,.36,.05),.17,.22,.1,ex.c);break;
    case'weld':arms(P(.32,-.03,.16),P(.28,.09,.2));O(BOX,P(lean*1.25+.13,0,ch+.17),.03,.19,.2,DARK,1);break;
    case'bucket':arms(P(sw*.1,-.2,.33),P(-sw*.12,.2,.36));up(DRUM,P(sw*.1,-.21,.12)[0],P(sw*.1,-.21,.12)[1],P(sw*.1,-.21,.12)[2],.085*S,.085*S,.17*S,h,STEEL,1);up(DRUM,P(sw*.1,-.21,.28)[0],P(sw*.1,-.21,.28)[1],P(sw*.1,-.21,.28)[2],.075*S,.075*S,.02*S,h,ex.c);break;
    case'plan':var pp=P(.3,0,.5);up(BOX,pp[0],pp[1],pp[2],.26*S,.42*S,.015*S,h,WHITE);up(BOX,pp[0],pp[1],pp[2]+.01*S,.16*S,.3*S,.01*S,h,rgbBlue);arms(P(.22,-.18,.48),P(.22,.18,.48));break;
    case'point':arms(P(.36,-.2,.72+.03*sin(q+w.ph)),P(.05,.2,.38));break;
    case'cup':var up2=.42+.16*ease(.3,.6,sin(q*11/T+w.ph));arms(P(.12,-.17,.3-low),P(.2,.08,up2-low+.1));up(DRUM,P(.2,.08,up2-low+.12)[0],P(.2,.08,up2-low+.12)[1],P(.2,.08,up2-low+.12)[2],.03*S,.03*S,.06*S,h,WHITE);break;
    case'sit':arms(P(.16,-.13,.28-low+.12),P(.16,.13,.28-low+.12));break;
    case'barrow':arms(P(.2,-.16,.33),P(.2,.16,.33));L(P(.2,-.16,.33),P(.86,-.1,.14),.018,WOOD);L(P(.2,.16,.33),P(.86,.1,.14),.018,WOOD);O(BOX,P(.62,0,.27),.42,.34,.16,TEAL,1);O(BOX,P(.62,0,.36),.34,.27,.06,ex.c);var wl=P(.95,0,.1);rod(DRUM,wl[0]-rx*.03*S,wl[1]-ry*.03*S,wl[2],wl[0]+rx*.03*S,wl[1]+ry*.03*S,wl[2],.1*S,DARK);break;
    default:arms(P(-sw*.17+.02,-.2,ch-.29+abs(sw)*.03),P(sw*.17+.02,.2,ch-.29+abs(sw)*.03));
  }
  /* shadow, laid just above the parts it may fall on */
  var z0=.155,g=1-hop*2.2,sl=S*.5;spot(x+SX*sl*.8,y+SY*sl*.8-z0*TILT,SX*sl*1.05+.02,SY*sl*1.05,.19*S,.02,.07,.12,.5*g,z0);
}
var rgbBlue=rgb('#7DB7C0');

/* ---------- walking plans ---------- */
var men=[],plates=[],extra=[];
function at(w,t,x,y,act,ex,h){w.n.push({t:t,x:x,y:y,a:act||'',e:ex,h:h});return w}
function go(w,x,y,v,act,ex,h){var l=w.n[w.n.length-1];return at(w,l.t+max(hyp(x-l.x,y-l.y)/v,.01),x,y,act,ex,h)}
function wait(w,t,act,ex,h){var l=w.n[w.n.length-1];return at(w,max(t,l.t+.01),l.x,l.y,act,ex,h)}
function add(w){var d=0,n=w.n;for(var i=0;i<n.length;i++){n[i].d=d;if(i<n.length-1){var a=n[i],b=n[i+1],l=hyp(b.x-a.x,b.y-a.y);d+=l;a.v=l>.02;a.g=l>.02?Math.atan2(b.y-a.y,b.x-a.x):null}}for(i=1;i<n.length;i++)if(n[i].g==null)n[i].g=n[i-1].g;for(i=n.length-2;i>=0;i--)if(n[i].g==null)n[i].g=n[i+1].g;men.push(w);return w}
function find(n,t){var a=0,b=n.length-1;while(b-a>1){var m=(a+b)>>1;n[m].t<=t?a=m:b=m}return a}
function facing(n,i){return n[i].h!=null?n[i].h:n[i].g||0}
function step(w,t){
  var n=w.n,e=n.length-1;if(t<n[0].t)t+=T;if(t>n[e].t)t-=T;if(t<n[0].t||t>n[e].t)return;
  var i=find(n,t),a=n[i],b=n[i+1],k=clamp((t-a.t)/(b.t-a.t),0,1),x=mix(a.x,b.x,k),y=mix(a.y,b.y,k);
  if(x<B[0]+.2||x>B[2]-.2||y<B[1]+.2||y>B[3]-.2)return;
  var pr=project(x,y,.3);if(abs(pr[0])>1.12||abs(pr[1])>1.16)return;
  /* turn smoothly between one heading and the next */
  var i1=find(n,max(t-.13,n[0].t)),i2=find(n,min(t+.13,n[e].t-.001)),h1=facing(n,i1),h2=facing(n,i2),h=Math.atan2(sin(h1)+sin(h2),cos(h1)+cos(h2));
  var still=!a.v&&(a.a===''||a.a==='sit'||a.a==='plan')&&t>a.t+.14&&t<b.t-.14,q;
  if(still&&w.kept&&w.kept.i===i&&w.kept.f===fine){for(q=0;q<w.kept.s.length;q++){var c=w.kept.s[q],o=store[c[0]];if(o.n+c[1].length/16<=CAP[c[0]]){o.data.set(c[1],o.n*16);o.n+=c[1].length/16}}if(bN<BCAP)bData.set(w.kept.b,bN++*10);return}
  if(still){var n0=store.map(function(o){return o.n}),b0=bN}
  draw(w,x,y,a.z||0,h,a.v?a.d+k*(b.d-a.d):-1,a.a,a.e,t);
  if(still&&bN>b0){w.kept={i:i,f:fine,b:bData.slice(b0*10,b0*10+10),s:[]};store.forEach(function(o,q){if(o.n>n0[q])w.kept.s.push([q,o.data.slice(n0[q]*16,o.n*16)])})}
}
/* how far from a point, in a direction, until out of sight */
function out(x,y,dx,dy){var a=dx>0?(B[2]-x)/dx:dx<0?(B[0]-x)/dx:1e9,b=dy>0?(B[3]-y)/dy:dy<0?(B[1]-y)/dy:1e9;return min(a,b)+.3}

/* places round the logo to stand and watch */
function J(){return(rnd()-.5)*.3}
var spots=[],CHEER=38.2,LEAVE=46.2;
function makeSpots(){
  spots=[];var r,i,n;
  [5.55,6.1,6.65].forEach(function(r,j){n=Math.floor(TAU*r/.5);for(i=0;i<n;i++){var a=(i+j*.5+(rnd()-.5)*.5)/n*TAU,q=r+(rnd()-.5)*.34;spots.push([CX+cos(a)*q,CY+sin(a)*q])}});
  var x0=nameX(119)-.35,x1=nameX(942)+.35,y0=nameY(1793)-.35,y1=nameY(1085)+.3;
  for(r=0;r<2;r++){for(var x=x0;x<=x1;x+=.58){spots.push([x+r*.29+J(),y0-r*.5+J()]);spots.push([x+r*.29+J(),y1+r*.5+J()])}for(var y=y0+.5;y<y1;y+=.58){spots.push([x0-r*.5+J(),y+J()]);spots.push([x1+r*.5+J(),y+J()])}}
  spots=spots.filter(function(p){var inName=p[0]>x0+.05&&p[0]<x1-.05&&p[1]>y0+.05&&p[1]<y1-.05,inRing=hyp(p[0]-CX,p[1]-CY)<5.45;return !inName&&!inRing&&p[0]>FIT[0]-.35&&p[0]<FIT[2]+.35&&p[1]>FIT[1]-.6&&p[1]<FIT[3]+.9});
  for(i=spots.length-1;i>0;i--){n=Math.floor(rnd()*(i+1));r=spots[i];spots[i]=spots[n];spots[n]=r}
}
/* after the work: walk to a free place, watch, cheer, and go home before the new sheet comes */
function home(w){
  var l=w.n[w.n.length-1],best=-1,bd=1e9;
  for(var i=0;i<spots.length;i++){var s=spots[i],d=hyp(s[0]-l.x,s[1]-l.y);if(d<bd){bd=d;best=i}}
  if(best<0||bd>7.5||l.t>CHEER-.5){var q=Math.atan2(l.y-CY,l.x-CX),D=out(l.x,l.y,cos(q),sin(q));go(w,l.x+cos(q)*D,l.y+sin(q)*D,2);return add(w)}
  var p=spots.splice(best,1)[0],mx=wide&&p[0]>11.4?nameX(530):CX,my=wide?CY:p[1]<-11?-15:CY,look=Math.atan2(my-p[1],mx-p[0]);
  l.a='';var u=rnd();go(w,p[0],p[1],2.1+rnd()*.5,u<.12?'point':u<.24?'cup':u<.32?'sit':u<.38?'plan':'',null,look+(rnd()-.5)*.7);var a=w.n[w.n.length-1];if(a.t>CHEER-.3){w.n.pop();var g=Math.atan2(l.y-CY,l.x-CX),E=out(l.x,l.y,cos(g),sin(g));go(w,l.x+cos(g)*E,l.y+sin(g)*E,2.4);return add(w)}
  wait(w,CHEER+rnd()*.7,'cheer',null,look);
  var t=LEAVE-1.6+rnd()*.8,dx,dy;
  if(wide){dy=p[1]>CY?1:-1;dx=.12*(rnd()-.3);t+=(p[0]-B[0])*.06}
  else if(p[0]<CX-1){dx=-1;dy=.5*(rnd()-.5);t-=.7}else{dx=1;dy=.5*(rnd()-.5);t+=.3}
  wait(w,t,'');D=out(p[0],p[1],dx,dy);go(w,p[0]+dx*D,p[1]+dy*D,2.6+rnd()*.5);return add(w);
}

/* ---------- outlines ---------- */
var NSVG='http://www.w3.org/2000/svg',lineList=[];
function sample(d,step,fx,fy){var p=document.createElementNS(NSVG,'path');p.setAttribute('d',d);var L=p.getTotalLength(),n=max(3,Math.ceil(L/step)),a=[];for(var i=0;i<=n;i++){var q=p.getPointAtLength(L*i/n);a.push([fx(q.x),fy(q.y)])}return a}
function ex(x){return x/100}function ey(y){return -y/100}
function ink(pts,t0,t1,w){ /* a pencil line that appears between t0 and t1 */
  var n=pts.length,L=[0],i;for(i=1;i<n;i++)L[i]=L[i-1]+hyp(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);var tot=L[n-1]||1;w=(w||.05)/2;
  for(i=0;i<n-1;i++){var a=pts[i],b=pts[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l=hyp(dx,dy)||1,ox=-dy/l*w,oy=dx/l*w,e=.4*w/l,ta=mix(t0,t1,L[i]/tot),tb=mix(t0,t1,L[i+1]/tot),A=[a[0]-dx*e,a[1]-dy*e],Z=[b[0]+dx*e,b[1]+dy*e];lineList.push(A[0]+ox,A[1]+oy,ta,A[0]-ox,A[1]-oy,ta,Z[0]+ox,Z[1]+oy,tb,Z[0]+ox,Z[1]+oy,tb,A[0]-ox,A[1]-oy,ta,Z[0]-ox,Z[1]-oy,tb)}
  return L;
}
/* a drafter draws this line, walking backwards along it a little behind the pencil's tip */
function drafter(pts,t0,v,from){
  var n=pts.length,L=0,i;for(i=1;i<n;i++)L+=hyp(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);var t1=t0+L/v;ink(pts,t0,t1);
  var w=person(DRAFT),p=pts[0],off=.3*H,h0=Math.atan2(pts[1][1]-p[1],pts[1][0]-p[0]),sx=p[0]-cos(h0)*off,sy=p[1]-sin(h0)*off,D=out(sx,sy,from[0],from[1]);w.k=1;
  at(w,t0-D/2,sx+from[0]*D,sy+from[1]*D,'');at(w,t0,sx,sy,'pencil');
  var len=0,last=0;for(i=1;i<n;i++){len+=hyp(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(len-last<.12&&i<n-1)continue;last=len;var q=pts[max(i-2,0)],h=Math.atan2(pts[i][1]-q[1],pts[i][0]-q[0]);at(w,t0+len/v,pts[i][0]-cos(h)*off,pts[i][1]-sin(h)*off,'pencil')}
  w.n[w.n.length-1].a='';home(w);return t1;
}
function chalk(x0,y0,x1,y1,t0,from){
  var v=3.3,l=hyp(x1-x0,y1-y0),t1=t0+l/v,a=person(CREW[1]),b=person(CREW[2]),s=x1>x0?1:-1,D=out(x0,y0,from?0:-s,from),dx=from?0:-s;
  at(a,t0-D/2.4,x0+dx*D-s*.25,y0+from*D,'');at(a,t0,x0-s*.25,y0,'pull',null,s>0?0:PI);at(a,t1+.9,x0-s*.25,y0,'');home(a);
  at(b,t0-D/2.4,x0+dx*D+s*.1,y0+from*D,'');at(b,t0,x0+s*.1,y0,'pull');at(b,t1,x1+s*.25,y1,'pull');at(b,t1+.9,x1+s*.25,y1,'');home(b);
  ink([[x0,y0],[x1,y1]],t1+.45,t1+.6,.026);
  extra.push(function(t){if(t<t0||t>t1+.8)return;var k=clamp((t-t0)/(t1-t0),0,1),h=t<t1+.35?.3*H+.05*sin(t*30)*(t>t1?1:.2):.06;rod(LIMB,x0,y0,h,mix(x0,x1,k),mix(y0,y1,k),h,.018,rgbBlue)});
}
function chop(pts,max){var n=pts.length,L=0,i;for(i=1;i<n;i++)L+=hyp(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);var k=Math.ceil(L/max),o=[];for(i=0;i<k;i++)o.push(pts.slice(Math.floor(i*(n-1)/k),Math.floor((i+1)*(n-1)/k)+1));return o}

/* ---------- parts of the logo ---------- */
var texScale=1.4;
function fillOf(g,f,shift){if(f.charAt(0)!=='@')return f;var a=LOGO.grad[f.slice(1)],q=g.createLinearGradient(a[0],a[1],a[2],a[3]);a[4].forEach(function(c,i){q.addColorStop(i/(a[4].length-1),c)});return q}
function texture(b,paintIt){ /* b: box in logo units; a soft light edge makes the part look solid */
  var pad=26,s=texScale,x=b[0]-pad,y=b[1]-pad,w=b[2]-b[0]+pad*2,h=b[3]-b[1]+pad*2,c=document.createElement('canvas'),g=c.getContext('2d');c.width=Math.ceil(w*s);c.height=Math.ceil(h*s);
  g.setTransform(s,0,0,s,-x*s,-y*s);paintIt(g);
  var tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);
  return{t:tx,x:x,y:y,w:w,h:h};
}
var aniso=gl.getExtension('EXT_texture_filter_anisotropic');
function relief(g,p,f,rule){g.fillStyle=f;g.fill(p,rule);g.save();g.clip(p,rule);g.lineJoin='round';g.lineWidth=5;g.save();g.translate(1.8,1.8);g.strokeStyle='rgba(255,255,255,.2)';g.stroke(p);g.restore();g.save();g.translate(-1.8,-1.8);g.strokeStyle='rgba(0,10,25,.16)';g.stroke(p);g.restore();g.restore()}
/* top: height of the finished surface; thick: how solid it is */
function part(name,top,thick,inName){
  var q=LOGO.parts[name],p=new Path2D(q.d),tx=texture(q.b,function(g){relief(g,p,fillOf(g,q.f),'evenodd')});
  return keep(tx,q.b,top,thick,inName,q.d);
}
function keep(tx,b,top,thick,inName,d){
  var X=inName?nameX:ex,Y=inName?nameY:ey,o={tx:tx.t,box:[X(tx.x),Y(tx.y+tx.h),X(tx.x+tx.w),Y(tx.y)],x:(X(b[0])+X(b[2]))/2,y:(Y(b[1])+Y(b[3]))/2,top:top,thick:thick,layers:thick>.03?(small?4:7):1,n:[],d:d,X:X,Y:Y};plates.push(o);return o;
}
/* a gang carries a part in and lowers it into place */
function carry(o,ta,dir,n,v,team){
  v=v||1.65;var l=hyp(dir[0],dir[1]),dx=dir[0]/l,dy=dir[1]/l,D=out(o.x,o.y,dx,dy)+2.2+(team?2.6+team*.21:0),t0=ta-D/v,i;
  var hi=.94*H;o.n=[[t0,dx*D,dy*D,hi],[ta,0,0,hi],[ta+.55,0,0,0],[T*2,0,0,0]];o.from=t0;o.set=ta+.55;
  var pts=sample(o.d,6,o.X,o.Y),m=pts.length-1,off=rnd();
  /* hold it by its edge, evenly all round */
  var hold=[];for(i=0;i<n;i++){var q=pts[Math.floor((i+off)/n*m)%m],a=pts[Math.max(0,Math.floor((i+off)/n*m)%m-1)],b=pts[(Math.floor((i+off)/n*m)%m)+1],nx=-(b[1]-a[1]),ny=b[0]-a[0],nl=hyp(nx,ny)||1;nx/=nl;ny/=nl;if(o.sgn==null)o.sgn=area(pts)>0?-1:1;hold.push([q[0]+nx*o.sgn*.2,q[1]+ny*o.sgn*.2,q])}
  hold.forEach(function(p){var w=person(),e={x:p[2][0],y:p[2][1],t:ta},far={x:p[2][0],y:p[2][1],t:ta,move:o};at(w,t0,p[0]+dx*D,p[1]+dy*D,'carry',far);at(w,ta,p[0],p[1],'lower',e);at(w,ta+.62+rnd()*.3,p[0],p[1],'');home(w)});
  /* a rope gang in front, as in Lilliput */
  if(team){var ends=[],half=0;pts.forEach(function(p){half=max(half,-(p[0]-o.x)*dx-(p[1]-o.y)*dy)});half*=.86;
    for(i=0;i<team;i++){var row=half+.75+Math.floor(i/2)*.42,sd=(i%2?1:-1)*(.16+.05*Math.floor(i/2)),px=o.x-dx*row-dy*sd,py=o.y-dy*row+dx*sd,w=person();at(w,t0,px+dx*D,py+dy*D,'pull');at(w,ta,px,py,'');at(w,ta+.3+rnd()*.5,px,py,'');home(w);if(i>=team-2)ends.push([px,py])}
    extra.push(function(t){var q=plateAt(o,t);if(!q||!q[3])return;ends.forEach(function(e,i){rope(e[0]+q[0],e[1]+q[1],.52*H,o.x+q[0]-dx*half*.8-dy*(i?.3:-.3),o.y+q[1]-dy*half*.8+dx*(i?.3:-.3),q[2]+o.top)})})}
}
function rope(x,y,z,X,Y,Z){var n=5,p=[x,y,z];for(var i=1;i<=n;i++){var k=i/n,q=[mix(x,X,k),mix(y,Y,k),mix(z,Z,k)-.09*sin(k*PI)];rod(LIMB,p[0],p[1],p[2],q[0],q[1],q[2],.02,WOOD);p=q}}
function area(p){var s=0;for(var i=0;i<p.length-1;i++)s+=p[i][0]*p[i+1][1]-p[i+1][0]*p[i][1];return s}
function plateAt(o,t){if(t<o.from)t+=T;if(t<o.from)return null;var n=o.n,i=0;while(i<n.length-2&&n[i+1][0]<=t)i++;var a=n[i],b=n[i+1],k=clamp((t-a[0])/(b[0]-a[0]),0,1);if(i===1)k=k*k*(3-2*k);return[mix(a[1],b[1],k),mix(a[2],b[2],k),mix(a[3],b[3],k),i===0&&n.length>2]}

/* ---------- the whole day's work ---------- */
var COMP0=.4,COMP1=8.2,ROLL0=47.4,ROLL1=59.4,heart,pulse,pulseEdge,PATH=[[560,634],[670,632],[699,568],[741,714],[786,543],[822,632],[979,632]];
var paintJobs=[],rollMen=[];
function arc(w,r,a0,a1,t0,t1,act,exx,off){var n=max(3,Math.ceil(abs(a1-a0)/.09));for(var i=0;i<=n;i++){var a=mix(a0,a1,i/n);at(w,mix(t0,t1,i/n),CX+cos(a-off)*r,CY+sin(a-off)*r,act,exx)}}
function build(){
  men=[];plates=[];extra=[];lineList=[];seed=11;makeSpots();var i,j,w;
  /* 1. A beam compass draws the four circles, half a turn with a crew at each end */
  var a0=PI/2+.0001;
  [4.995,4.505,4.02,3.555].forEach(function(r){for(j=0;j<2;j++){var p=[];for(i=0;i<=60;i++){var a=a0+j*PI+PI*i/60;p.push([CX+cos(a)*r,CY+sin(a)*r])}ink(p,COMP0,COMP1)}});
  ink([[CX-5.45,CY],[CX+5.45,CY]],1,3,.028);ink([[CX,CY-5.45],[CX,CY+5.45]],2,4,.028);
  for(j=0;j<2;j++)for(i=0;i<6;i++){w=person(CREW[i%2?0:2]);var r=[5,4.4,3.85,3.3,2.7,2][i],off=.4*H/r,a=a0+j*PI-off,sx=CX+cos(a)*r,sy=CY+sin(a)*r,D=sx-B[0]+.3;at(w,COMP0-.5-D/1.7,sx-D,sy,'carry',{rel:[j?-1:1,0]});at(w,COMP0-.5,sx,sy,'push',null,a+PI/2+off);arc(w,r,a0+j*PI,a0+(j+1)*PI,COMP0,COMP1,'push',null,off);w.n[w.n.length-1].a='';var ce=w.n[w.n.length-1],cg={rel:[j?-1:1,0]};D=ce.x-B[0]+.5;at(w,COMP1+.35,ce.x,ce.y,'carry',cg);at(w,COMP1+.35+D/2.3,ce.x-D,ce.y,'',cg);add(w)}
  w=person(DRAFT);at(w,COMP0-.5-(CX-B[0])/1.7,B[0],CY-.35,'carry',{rel:[0,1]});at(w,COMP0-.5,CX,CY-.36,'push',null,PI/2);wait(w,COMP1,'');home(w);
  var gx0=nameX(112),gx1=nameX(950);
  [[gx0,nameY(1312),gx1,.2],[gx1,nameY(1551),gx0,.9],[gx0,nameY(1720),gx1,1.5],[gx1,nameY(1136),gx0,2],[gx0,nameY(1491),gx1,2.7]].forEach(function(c,i){chalk(c[0],c[1],c[2],c[1],c[3],wide?(i%2?-1:1):0)});
  /* 2. Drafters pencil the letters */
  var south=[0,-1],north=[0,1],k=0;
  ['T0','T1','T2'].forEach(function(n,q){chop(sample(LOGO.parts[n].d.split('M').slice(0,2).join('M'),7,nameX,nameY),6.2).forEach(function(p,i){drafter(p,2.4+q*.7+i*.35,1.55,wide?(k++%2?north:[1,.35]):(k++%2?[1,.1]:[-1,-.15]))})});
  ['E0','E1','E2','E3','E4'].forEach(function(n,q){chop(sample(LOGO.parts[n].d.split('M').slice(0,2).join('M'),7,nameX,nameY),6.4).forEach(function(p,i){drafter(p,4.2+q*.6+i*.4,1.55,wide?(k++%2?south:[1,-.5]):south)})});
  /* 3. Brooms spread the white floor, rollers paint the navy ring, tilers lay the teal ring */
  for(i=0;i<9;i++){w=person(CREW[1]);a=(i+.5)/9*TAU;var d=[cos(a),sin(a)],s0=.35;D=out(CX+d[0]*s0,CY+d[1]*s0,d[0],d[1]);at(w,8.7-(D)/2.3,CX+d[0]*(s0+D),CY+d[1]*(s0+D),'');at(w,8.7,CX+d[0]*s0,CY+d[1]*s0,'sweep',null,a);at(w,12.4,CX+d[0]*3.1,CY+d[1]*3.1,'');home(w)}
  for(i=0;i<4;i++){w=person(CREW[2]);a=i*PI/2;r=4.255;off=.5*H/r;sx=CX+cos(a-off)*r;sy=CY+sin(a-off)*r;D=out(sx,sy,cos(a+.4),sin(a+.4));at(w,8.8-D/2,sx+cos(a+.4)*D,sy+sin(a+.4)*D,'roll',{c:NAVY});arc(w,r,a,a+PI/2,8.8,14.6,'roll',{c:NAVY},off);w.n[w.n.length-1].a='';home(w);
    w=person(CREW[0]);r=4.95;D=out(CX+cos(a)*r,CY+sin(a)*r,cos(a+.3),sin(a+.3));at(w,8.9-D/2,CX+cos(a)*r+cos(a+.3)*D,CY+sin(a)*r+sin(a+.3)*D,'bucket',{c:NAVY});arc(w,r,a,a+PI/2,8.9,14.7,'bucket',{c:NAVY},.2);w.n[w.n.length-1].a='';home(w)}
  for(i=0;i<8;i++){w=person(CREW[i%2?0:3]);a=i*PI/4;r=3.3;D=out(CX+cos(a)*r,CY+sin(a)*r,cos(a),sin(a));at(w,11-D/2.2,CX+cos(a)*(r+D),CY+sin(a)*(r+D),'');for(j=0;j<6;j++){var b=a+(j+.5)/48*TAU,tt=11+j*1.05;at(w,tt,CX+cos(b)*r,CY+sin(b)*r,'tile',{c:TEAL},b);at(w,tt+.82,CX+cos(b)*r,CY+sin(b)*r,'')}home(w)}
  /* 4. The gold ring comes in twelve pieces */
  for(i=0;i<12;i++){(function(i){var a=(i*5%12)/12*TAU+PI/12,g=PI/12+.0025,R=500,q=449.2,d='',m=[],n;for(n=0;n<=16;n++)m.push([530+cos(a-g+g*2*n/16)*R,530-sin(a-g+g*2*n/16)*R]);for(n=16;n>=0;n--)m.push([530+cos(a-g+g*2*n/16)*q,530-sin(a-g+g*2*n/16)*q]);d='M'+m.map(function(p){return p[0].toFixed(2)+' '+p[1].toFixed(2)}).join('L')+'Z';
    var xs=m.map(function(p){return p[0]}),ys=m.map(function(p){return p[1]}),bx=[Math.min.apply(0,xs),Math.min.apply(0,ys),Math.max.apply(0,xs),Math.max.apply(0,ys)],p2=new Path2D(d),tx=texture(bx,function(g){g.save();g.clip(p2);g.fillStyle=fillOf(g,'@goldRing');g.fillRect(bx[0]-9,bx[1]-9,bx[2]-bx[0]+18,bx[3]-bx[1]+18);[[498,'rgba(255,255,255,.3)'],[452,'rgba(60,30,0,.2)']].forEach(function(e){g.beginPath();g.arc(530,530,e[0],0,TAU);g.lineWidth=4;g.strokeStyle=e[1];g.stroke()});g.restore()});
    carry(keep(tx,bx,.1,.075,false,d),12.6+i*.62,[cos(a),sin(a)],5)})(i)}
  /* 5. Dove and heart: pencil outline on the white floor first, then the parts */
  k=0;[['Body',6.4],['FarWing',6],['Wing',6.6],['TailNavy',5.5],['Heart',6.2]].forEach(function(e){chop(sample(LOGO.parts[e[0]].d,7,ex,ey),e[1]).forEach(function(p){var c=p[0],a=Math.atan2(c[1]-CY,c[0]-CX);drafter(p,12.9+(k++%4)*.35,1.6,[cos(a),sin(a)])})});
  carry(part('W0',.118,.08),18.2,[-1,.6],5);carry(part('W1',.118,.08),18.9,[-.2,1],3);
  carry(part('FarWing',.137,.08),20.2,[.15,1],8);carry(part('TailNavy',.138,.08),20.9,[-.35,-1],6);
  carry(part('FeatherLower',.122,.08),21.6,[-1,.1],7);carry(part('FeatherUpper',.127,.08),22.5,[-1,.45],7);carry(part('FeathersNavy',.132,.08),23.4,[-1,.8],9);carry(part('Wing',.142,.08),24.7,[-1,.25],14,0,8);carry(part('Body',.15,.08),26.9,wide?[-.25,-1]:[-1,-.55],20,0,10);
  /* 6. The heart is hauled in on ropes */
  heart=part('Heart',.085,.05);var hd=wide?[.42,1]:[1,.42],hl=hyp(hd[0],hd[1]);hd=[hd[0]/hl,hd[1]/hl];
  D=out(heart.x,heart.y,hd[0],hd[1])+5.7;var hv=1.25,ta=29.4,t0=ta-D/hv;heart.n=[[t0,hd[0]*D,hd[1]*D,.02],[ta,0,0,.02],[ta+.3,0,0,0],[T*2,0,0,0]];heart.from=t0;
  var ropes=[];for(i=0;i<18;i++){w=person();var row=1.95+Math.floor(i/2)*.42,sd=(i%2?1:-1)*(.42+.05*row),px=heart.x-hd[0]*row-hd[1]*sd,py=heart.y-hd[1]*row+hd[0]*sd;at(w,t0,px+hd[0]*D,py+hd[1]*D,'pull');at(w,ta,px,py,'');at(w,ta+.3+rnd()*.3,px,py,'');ropes.push([px,py,i%2,i>15]);home(w)}
  for(i=0;i<9;i++){w=person();sd=(i-4)*.32;row=-1.62-.05*(4-abs(i-4))*-1;px=heart.x-hd[0]*row-hd[1]*sd;py=heart.y-hd[1]*row+hd[0]*sd;at(w,t0,px+hd[0]*D,py+hd[1]*D,'push');at(w,ta,px,py,'');at(w,ta+.2+rnd()*.4,px,py,'');home(w)}
  extra.push(function(t){var q=plateAt(heart,t);if(!q||!q[3])return;ropes.forEach(function(r){var s=r[2]?1:-1,x=heart.x+q[0]-hd[0]*1.15-hd[1]*s*.55,y=heart.y+q[1]-hd[1]*1.15+hd[0]*s*.55;if(r[3])rope(r[0]+q[0],r[1]+q[1],.52*H,x,y,.12)});for(var i=0;i<5;i++){var o=((i*.72+t*hv*1)%3.6)-1.8,cx=heart.x+q[0]+hd[0]*o,cy=heart.y+q[1]+hd[1]*o;rod(LIMB,cx-hd[1]*1.5,cy+hd[0]*1.5,.04,cx+hd[1]*1.5,cy-hd[0]*1.5,.04,.045,WOOD)}});
  /* 7. The heartbeat line is welded on */
  pulseEdge=part('PulseOutline',.092,.03);pulse=part('Pulse',.104,.035);pulse.from=pulseEdge.from=30.6;pulse.n=pulseEdge.n=[[30.6,0,0,0],[T*2,0,0,0]];
  w=person(CREW[1]);sx=PATH[0][0]/100-.1;sy=-PATH[0][1]/100-.45;D=out(sx,sy,-.5,-1);at(w,30.5-D*1.1/2.3,sx-.5*D,sy-D,'');at(w,30.5,sx,sy,'weld');for(i=1;i<PATH.length;i++){for(j=1;j<=4;j++){var x=mix(PATH[i-1][0],PATH[i][0],j/4),y=mix(PATH[i-1][1],PATH[i][1],j/4);at(w,weldTime(x),x/100-.12,-y/100-.4,'weld',null,PI/2-.35)}}w.n[w.n.length-1].a='';home(w);
  /* 8. Letters */
  var TD=wide?[[.2,1],[.1,1],[.5,1]]:[[-1,.12],[1,.5],[1,.1]];
  ['T0','T1','T2'].forEach(function(n,i){carry(part(n,.1,.075,true),14.2+i*1.7,TD[i],[13,13,10][i],0,i===1?8:0)});
  var ED=wide?[[-.15,-1],[0,-1],[.1,-1],[.3,-1],[.6,-1]]:[[-1,-.3],[-.5,-1],[0,-1],[.4,-1],[1,-.5]];
  ['E0','E1','E2','E3','E4'].forEach(function(n,i){carry(part(n,.1,.075,true),18.6+i*1.15,ED[i],[5,8,8,8,8][i])});
  /* 9. Small lettering is rolled on through a stencil, two painters each */
  [['TeluguDescriptor',20.6,25.4,113,938,1392,TEAL,.62],['EnglishDescriptor',25.6,30.2,128,934,1772,TEAL,.5]].forEach(function(e){var o=part(e[0],.02,.0,true),m=(e[3]+e[4])/2;o.from=e[1];o.n=[[e[1],0,0,0],[T*2,0,0,0]];o.show=function(t){var k=clamp((t-e[1])/(e[2]-e[1]),0,1);return[3,nameX(mix(e[3]-4,m,k)),nameX(mix(m,e[4]+4,k)),nameX(m)]};
    for(var j=0;j<2;j++){var w=person(CREW[j?0:2]),x0=nameX(j?m:e[3])-.44,x1=nameX(j?e[4]:m)-.44,y=nameY(e[5]),D=out(x0,y,wide?0:(j?1:-1),wide?(e[1]<22?1:-1):-.2);at(w,e[1]-D/2.2,x0+(wide?0:(j?1:-1))*D,y+(wide?(e[1]<22?1:-1):-.2)*D,'roll',{c:e[6]});at(w,e[1],x0,y,'roll',{c:e[6]},0);at(w,e[2],x1,y,'');home(w)}});
  (function(){var o=part('Divider',.03,.0,true),m=530.6,t0=23.4,t1=27;o.from=t0;o.n=[[t0,0,0,0],[T*2,0,0,0]];o.show=function(t){return[2,nameX(m+415*clamp((t-t0)/(t1-t0),0,1))-nameX(m),0,nameX(m)]};for(var j=-1;j<2;j+=2){var w=person(CREW[1]),y=nameY(1491),x=nameX(m)-j*.1,D=out(x,y,j,0);at(w,t0-D/2.4,x+j*D,y+.3,'roll',{c:DGOLD});at(w,t0,x,y,'roll',{c:DGOLD},j>0?0:PI);at(w,t1,nameX(m+j*412)-j*.44,y,'');home(w)}})();
  /* 10. The new sheet: a crew pushes the big roll across */
  rollMen=[];var y0=PAPER[1]+.35,y1=PAPER[3]-.35,N=wide?26:34,v=(B[2]+2-(B[0]-1.4))/(ROLL1-ROLL0);
  for(i=0;i<N;i++){w=person();y=mix(y0,y1,i/(N-1));var x0=B[0]-1.4-.55,lag=.0;at(w,ROLL0,x0-rollR(ROLL0)-.05,y,'push');for(j=1;j<=24;j++){var t2=mix(ROLL0,ROLL1,j/24);at(w,t2,x0+v*(t2-ROLL0)-rollR(t2)+.12,y+.05*sin(i*3+j),'push')}add(w)}
  extra.push(function(t){if(t<ROLL0||t>ROLL1)return;var x=rollX(t),r=rollR(t);rod(DRUM,x,PAPER[1]-.02,r,x,PAPER[3]+.02,r,r,rgb('#FBF9F2'),3);[[PAPER[1]-.35,PAPER[1]],[PAPER[3],PAPER[3]+.35]].forEach(function(e){rod(DRUM,x,e[0],r,x,e[1],r,.13,WOOD)});spot(x+r*1.1,(PAPER[1]+PAPER[3])/2-.25,0,(PAPER[3]-PAPER[1])/2+.2,r*1.9,.02,.07,.12,.42,.158)});
  /* 11. Sweepers follow the roll and flatten the paper */
  for(i=0;i<3;i++){w=person(CREW[3]);y=mix(y0,y1,(i+.5)/3);at(w,ROLL0+1.2+i*.3,B[0]-.4,y,'sweep');at(w,ROLL0+1.2+i*.3+(B[2]-B[0])/v,B[2]+.4,y+(i-1)*.8,'');add(w)}
  props();
  gl.bindBuffer(gl.ARRAY_BUFFER,lineBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(lineList),gl.STATIC_DRAW);lineN=lineList.length/3;lineList=[];
}
function rollR(t){return mix(.78,.46,clamp((t-ROLL0)/(ROLL1-ROLL0),0,1))}
function rollX(t){return B[0]-1.4+(B[2]+2-(B[0]-1.4))*(t-ROLL0)/(ROLL1-ROLL0)}
function weldTime(x){return 30.6+(x-556)/423*5}
function weldAt(t){var x=556+(t-30.6)/5*423;for(var i=1;i<PATH.length-1&&PATH[i][0]<x;i++);var a=PATH[i-1],b=PATH[i];return[x/100,-mix(a[1],b[1],clamp((x-a[0])/(b[0]-a[0]),0,1))/100]}

/* ---------- things on the table, and people who are always there ---------- */
function bigPencil(x,y,X,Y,c){var r=.27,dx=X-x,dy=Y-y,l=hyp(dx,dy),ux=dx/l,uy=dy/l;return function(){rod(DRUM,x,y,r,x+ux*(l-1.1),y+uy*(l-1.1),r,r,c,1);rod(DRUM,x-ux*.32,y-uy*.32,r,x,y,r,r*1.03,STEEL,1);rod(DRUM,x-ux*.8,y-uy*.8,r,x-ux*.32,y-uy*.32,r,r*.95,rgb('#D88C86'));rod(CONE,x+ux*(l-1.1),y+uy*(l-1.1),r,X,Y,r,r,rgb('#E7C79A'));rod(CONE,X-ux*.4,Y-uy*.4,r,X+ux*.02,Y+uy*.02,r,r*.37,NAVY);spot((x+X)/2+.22,(y+Y)/2-.22,dx/2+ux*.4,dy/2+uy*.4,.42,.01,.05,.09,.6,.004)}}
function pot(x,y,c,s){s=s||1;return function(){up(DRUM,x,y,0,.5*s,.5*s,.72*s,0,STEEL,1);up(DRUM,x,y,.66*s,.44*s,.44*s,.075*s,0,c,1);spot(x+.32*s,y-.28*s,.62*s,-.5*s,.56*s,.01,.05,.09,.6,.004)}}
function ruler(x,y,l,h){return function(){var c=cos(h),s=sin(h);up(BOX,x,y,.05,l,.95,.08,h,rgb('#E7C98F'));for(var i=0;i<=l*4-1;i++){var u=-l/2+.12+i*.25,k=i%4?.2:.36;up(BOX,x+c*u-s*(.45-k/2),y+s*u+c*(.45-k/2),.095,.025,k,.01,h,NAVY)}spot(x+.12,y-.12,c*l*.52,s*l*.52,.62,.01,.05,.09,.45,.004)}}
function stack(x,y,h,c,n){return function(){for(var i=0;i<n;i++)up(BOX,x+.02*sin(i*5),y+.02*cos(i*7),.07+i*.13,1.15,.72,.12,h+.05*sin(i*3),i%2?c:c.map(function(v){return v*.9}));spot(x+.25,y-.22,.8,-.3,.66,.01,.05,.09,.55,.004)}}
function eraser(x,y,h){return function(){up(BOX,x,y,.24,1.7,.85,.46,h,WHITE);up(BOX,x+cos(h)*.35,y+sin(h)*.35,.25,1.05,.88,.48,h,TEAL);spot(x+.25,y-.22,cos(h)*1.05,sin(h)*1.05,.68,.01,.05,.09,.55,.004)}}
function rolls(x,y,h){return function(){for(var i=0;i<3;i++){var o=i===2?0:(i?1:-1)*.24,z=i===2?.6:.22,cx=x-sin(h)*o,cy=y+cos(h)*o;rod(DRUM,cx-cos(h)*1.3,cy-sin(h)*1.3,z,cx+cos(h)*1.3,cy+sin(h)*1.3,z,.22,i===1?rgb('#CFE3E4'):CREAM);rod(DRUM,cx-cos(h)*.12,cy-sin(h)*.12,z,cx+cos(h)*.12,cy+sin(h)*.12,z,.228,DGOLD)}spot(x+.25,y-.24,cos(h)*1.45,sin(h)*1.45,.72,.01,.05,.09,.55,.004)}}
function always(x,y,h,act,exx,crew,z){var w=person(crew);at(w,0,x,y,act,exx,h);at(w,T,x,y,act,exx,h);w.n[0].z=z||0;add(w)}
function lap(pts,t0,v,act,exx,crew){var w=person(crew);at(w,t0,pts[0][0],pts[0][1],act,exx);for(var i=1;i<pts.length;i++)go(w,pts[i][0],pts[i][1],v,act,exx);add(w)}
function props(){
  var top=PAPER[3],bot=PAPER[1],l=PAPER[0],r=PAPER[2];
  if(wide){
    extra.push(bigPencil(1.2,bot-1.15,10.4,bot-1.75,rgb('#F0B63A')),ruler(17.6,bot-1.5,9.6,.03),pot(12.7,bot-1.25,NAVY),pot(13.75,bot-1.75,TEAL,.85),pot(11.75,bot-2.0,rgb('#EDBE55'),.75),rolls(2.2,top+1.35,.06),eraser(6.6,top+1.3,-.12),stack(9.4,top+1.35,.08,TEAL,4),stack(10.8,top+1.55,-.05,rgb('#EDBE55'),3),bigPencil(22.6,top+1.2,14.4,top+1.75,TEAL));
    always(4.2,bot-1.28,-PI/2,'cup',null,CREW[0],.42);always(4.75,bot-1.31,-PI/2+.3,'sit',null,CREW[1],.42);always(8.2,bot-.7,PI/2,'plan',null,DRAFT);always(8.85,bot-.62,PI/2+.5,'point',null,CREW[2]);always(17.4,top+.62,-PI/2,'plan',null,DRAFT);always(18,top+.7,-PI/2-.4,'',null,CREW[0]);always(6.4,top+1.3,-PI/2,'point',null,CREW[3],.46);
    lap([[B[0],bot-.62],[B[2],bot-.62]],3,1.5,'barrow',{c:GOLD},CREW[0]);lap([[B[2],top+.55],[B[0],top+.55]],10,1.5,'barrow',{c:TEAL},CREW[1]);lap([[B[0],bot-.55],[B[2],bot-.55]],24,1.5,'barrow',{c:rgb('#EAF2F2')},CREW[2]);lap([[B[2],bot-2.6],[B[0],bot-2.6]],14,1.4,'bucket',{c:TEAL},CREW[3]);lap([[B[0],top+2.4],[B[2],top+2.4]],36,1.6,'barrow',{c:GOLD},CREW[3]);
  }else{
    extra.push(bigPencil(1,bot-.75,8,bot-1.15,rgb('#F0B63A')),pot(9.3,bot-.85,NAVY,.8),pot(10.3,bot-1.1,TEAL,.7),rolls(1.7,top+1.1,.05),eraser(5.2,top+1.05,-.1),stack(7.8,top+1.1,.08,TEAL,4),stack(9.3,top+1.2,-.05,rgb('#EDBE55'),3));
    always(3.4,bot-.88,-PI/2,'cup',null,CREW[0],.42);always(3.95,bot-.91,-PI/2+.3,'sit',null,CREW[1],.42);always(5.2,top+1.05,-PI/2,'point',null,CREW[3],.46);always(6.6,top+.6,-PI/2,'plan',null,DRAFT);
    lap([[B[0],bot-.35],[B[2],bot-.35]],3,1.5,'barrow',{c:GOLD},CREW[0]);lap([[B[2],top+.45],[B[0],top+.45]],12,1.5,'barrow',{c:TEAL},CREW[1]);lap([[B[2],bot-2],[B[0],bot-2]],22,1.4,'bucket',{c:TEAL},CREW[3]);lap([[B[0],top+2],[B[2],top+2]],33,1.6,'barrow',{c:GOLD},CREW[3]);
  }
}
/* the beam compass itself */
function compass(t){
  var x=CX,a,z=.52,up0=0;var c0=COMP0-.5-(CX-B[0])/1.7;
  if(t>T+c0){t-=T}
  if(t<COMP0){a=PI/2;x=CX+min(0,(t-(COMP0-.5))*1.7);up0=t<COMP0-.5?.12:0;if(t<c0)return}
  else if(t<=COMP1)a=PI/2+PI*(t-COMP0)/(COMP1-COMP0);
  else{a=PI*1.5;if(t>COMP1+.35){x=CX-(t-COMP1-.35)*2.3;up0=.12}if(x<B[0]-.5)return}
  var c=cos(a),s=sin(a);z+=up0;
  rod(LIMB,x-c*5.25,CY-s*5.25,z,x+c*5.25,CY+s*5.25,z,.075,WOOD);rod(LIMB,x-c*5.1,CY-s*5.1,z+.1,x+c*5.1,CY+s*5.1,z+.1,.03,STEEL,1);
  if(!up0){[4.995,4.505,4.02,3.555].forEach(function(r){for(var j=-1;j<2;j+=2){var px=x+c*r*j,py=CY+s*r*j;rod(LIMB,px,py,.14,px,py,z+.24,.05,GOLD);rod(CONE,px,py,.15,px,py,.02,.045,NAVY)}})}
  up(DRUM,x,CY,0,.3,.3,.06,0,STEEL,1);up(DRUM,x,CY,.05,.12,.12,z,0,DGOLD,1);
  spot(x+.3,CY-.25,c*5.2,s*5.2,.13,.02,.07,.12,.4,.05);
}

/* ---------- camera ---------- */
var view={},M=new Float32Array(16),eye=[0,0,0],KEYS;
function cam(cx,cy,D,ph,az,f,asp,ox,oy){ /* returns the matrix; ph: tilt from straight above */
  var sp=sin(ph),cp=cos(ph),sa=sin(az),ca=cos(az),R=[ca,sa,0],F=[-sa*sp,ca*sp,-cp],U=[-sa*cp,ca*cp,sp];eye=[cx-F[0]*D,cy-F[1]*D,-F[2]*D];
  var tx=-(R[0]*eye[0]+R[1]*eye[1]+R[2]*eye[2]),ty=-(U[0]*eye[0]+U[1]*eye[1]+U[2]*eye[2]),tz=-(F[0]*eye[0]+F[1]*eye[1]+F[2]*eye[2]),n=D*.3,fa=D*2.2,A=(fa+n)/(fa-n),Bz=-2*fa*n/(fa-n),i;
  for(i=0;i<3;i++){M[i*4]=f/asp*R[i]+ox*F[i];M[i*4+1]=f*U[i]+oy*F[i];M[i*4+2]=A*F[i];M[i*4+3]=F[i]}
  M[12]=f/asp*tx+ox*tz;M[13]=f*ty+oy*tz;M[14]=A*tz+Bz;M[15]=tz;
}
function project(x,y,z){var w=M[3]*x+M[7]*y+M[11]*z+M[15];return[(M[0]*x+M[4]*y+M[8]*z+M[12])/w,(M[1]*x+M[5]*y+M[9]*z+M[13])/w]}
/* fit the sheet into the free part of the window (stage = left, top, width, height as shares of the window) */
function fitView(W,H2,stage){
  var asp=W/H2,f=1/Math.tan(.19),ph=wide?.52:.42,cx=(FIT[0]+FIT[2])/2,cy=(FIT[1]+FIT[3])/2,lo=10,hi=200,i,b;TILT=Math.tan(ph);
  function box(D){cam(cx,cy,D,ph,0,f,asp,0,0);var a=[9,9,-9,-9];[[0,1],[2,1],[0,3],[2,3]].forEach(function(k){var p=project(FIT[k[0]],FIT[k[1]],0);a=[min(a[0],p[0]),min(a[1],p[1]),max(a[2],p[0]),max(a[3],p[1])]});return a}
  for(i=0;i<40;i++){var D=(lo+hi)/2;b=box(D);if(b[2]-b[0]>stage[2]*2||b[3]-b[1]>stage[3]*2)lo=D;else hi=D}
  b=box(hi);view={D:hi,ph:ph,f:f,asp:asp,cx:cx,cy:cy,ox:(stage[0]+stage[2]/2)*2-1-(b[0]+b[2])/2,oy:1-(stage[1]+stage[3]/2)*2-(b[1]+b[3])/2};
  var nx=nameX(530),ny=nameY(1439);
  /* the camera drifts in to watch the work and is back out in time for the finished logo */
  KEYS=wide?[[0,cx,cy,1],[7,cx,cy,1.04],[14,mix(CX,cx,.35),CY,1.32],[20,mix(nx,cx,.45),mix(ny,cy,.4),1.28],[27,mix(CX,cx,.15),CY,1.5],[33,CX+1.6,CY-.5,1.62],[38,cx,cy,1],[T,cx,cy,1]]
    :[[0,cx,cy,1],[7,cx,cy+.6,1.04],[14,CX,CY-.6,1.24],[20,mix(nx,cx,.2),mix(ny,cy,.35),1.16],[27,CX-.4,CY,1.36],[33,CX+1.1,CY-.6,1.6],[38,cx,cy,1],[T,cx,cy,1]];
}
function key(t,k){for(var i=0;i<KEYS.length-2&&KEYS[i+1][0]<=t;i++);function s(j){if(j<=0||j>=KEYS.length-1)return 0;var a=KEYS[j-1],b=KEYS[j],c=KEYS[j+1],d0=(b[k]-a[k])/(b[0]-a[0]),d1=(c[k]-b[k])/(c[0]-b[0]);return d0*d1<=0?0:2*d0*d1/(d0+d1)}var a=KEYS[i],b=KEYS[i+1],h=b[0]-a[0],u=(t-a[0])/h,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*a[k]+(u3-2*u2+u)*h*s(i)+(-2*u3+3*u2)*b[k]+(u3-u2)*h*s(i+1)}

/* ---------- one picture ---------- */
var BACK=rgb('#0D233A'),confetti=[];
for(var ci=0;ci<150;ci++)confetti.push({a:rnd()*TAU,s:rnd(),v:3.4+rnd()*2.4,o:rnd(),c:pick([GOLD,TEAL,WHITE,rgb('#8FD6D4'),DGOLD]),w:rnd()*9});
function common(p,clip){gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.uM,false,M);if(p.u.uB)gl.uniform4fv(p.u.uB,B);if(p.u.uBack)gl.uniform3fv(p.u.uBack,BACK);if(p.u.uClip)gl.uniform1f(p.u.uClip,clip)}
function frame(t){
  t=((t%T)+T)%T;var i,k,clip=t>=ROLL0&&t<=ROLL1?rollX(t):t>ROLL1?999:-999;
  var sway=.02*sin(t/T*TAU*2),z=key(t,3);cam(key(t,1),key(t,2),view.D/z,view.ph+.012*sin(t/T*TAU*3),sway,view.f,view.asp,view.ox,view.oy);
  for(i=0;i<store.length;i++)store[i].n=0;bN=0;
  for(i=0;i<men.length;i++)step(men[i],t);for(i=0;i<extra.length;i++)extra[i](t);compass(t);
  /* confetti */
  if(t>CHEER&&t<CHEER+4.4)for(i=0;i<confetti.length;i++){var c=confetti[i],q=t-CHEER-c.o*1.5;if(q<0||q>2.9)continue;var nm=c.s>.55,ox=nm&&wide?nameX(530):CX,oy=nm&&!wide?-15.4:CY,R=nm?(wide?4.6:3.6):5.3,x=ox+cos(c.a)*(R-q*1.05),y=oy+sin(c.a)*(R-q*1.05)*(nm&&!wide?.95:1),h=.5+c.v*q*.62-1.18*q*q*(c.v/4.2);if(h<.16)h=.16;var e=c.w+q*6;up(BOX,x,y,h,.17*abs(cos(e))+.03,.11,.02,e,c.c)}
  /* welding light */
  if(t>30.6&&t<35.6){var wp=weldAt(t),fl=.7+.3*sin(t*61)*sin(t*37);spot(wp[0],wp[1]-.2*TILT,1.5*fl,0,1.5*fl,.55,.78,1,-.5*fl,.2);spot(wp[0],wp[1]-.2*TILT,.32,0,.32,1,.96,.8,-1,.21);for(i=0;i<16;i++){var u=(t*2.1+i*.137)%1,an=i*2.4+Math.floor(t*2.1+i*.137)*1.7,di=u*(.5+.4*sin(i*9));up(BOX,wp[0]+cos(an)*di,wp[1]+sin(an)*di,.14+u*.9-u*u*1,.045,.045,.045,an,[1,.86-.4*u,.4-.3*u],2)}}
  /* the finished heartbeat: a point of light runs along the line */
  if(t>CHEER-.2&&t<LEAVE+1){var hb=((t-CHEER+.2)/1.5)%1,hp=weldAt(30.6+5*clamp(hb*1.35,0,1)),al=1-clamp((hb-.7)*6,0,1);spot(hp[0],hp[1]-.12*TILT,.5,0,.5,1,.85,.45,-.85*al,.12);spot(hp[0],hp[1]-.12*TILT,.17,0,.17,1,1,.9,-1*al,.125)}

  gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(BACK[0],BACK[1],BACK[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(quadVao);
  common(ground);gl.uniform4fv(ground.u.uPaper,PAPER);gl.uniform2f(ground.u.uRoll,rollX(t),t>ROLL0&&t<ROLL1?rollR(t):0);gl.uniform2f(ground.u.uLamp,view.cx-1.5,view.cy+2);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  if(t>8&&t<ROLL1+.1){common(paint,clip);gl.uniform4f(paint.u.uGo,clamp((t-8.8)/5.8,0,1),clamp((t-10.75)/6.3,0,1),clamp((t-8.7)/3.7,0,1),ease(18,20,t));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  common(lines,clip);gl.uniform1f(lines.u.uT,t);gl.uniform1f(lines.u.uA,1-ease(35.4,37.6,t));gl.bindVertexArray(lineVao);if(t<37.7)gl.drawArrays(gl.TRIANGLES,0,lineN);
  /* carried and placed parts: first their shadows, then the parts */
  common(plate,clip);gl.uniform1i(plate.u.uTex,0);gl.bindVertexArray(quadVao);var on=[];
  for(i=0;i<plates.length;i++){var o=plates[i],p=plateAt(o,t);if(!p||(clip>900))continue;if(t<o.from&&!p[3])continue;on.push([o,p])}
  function lay(o,p,shade){
    gl.bindTexture(gl.TEXTURE_2D,o.tx);gl.uniform4fv(plate.u.uBox,o.box);var s=1,gw=0,b=0;
    if(o===heart&&t>CHEER-.4&&t<LEAVE+1.5){var y=((t-CHEER+.4)/1.5)%1;b=(Math.exp(-Math.pow((y-.12)*17,2))+.7*Math.exp(-Math.pow((y-.32)*17,2)));s=1+.05*b;gw=.05*b}
    var tilt=p[3]&&o!==heart?.018*sin(t*7+o.x*3):0,z=p[2]+(p[3]&&o!==heart?.02*sin(t*9+o.y*4):0);gl.uniform2f(plate.u.uRot,cos(tilt),sin(tilt));
    if(shade){var hgt=z+max(o.top,.03)*.8;gl.uniform4f(plate.u.uPut,p[0]+SX*hgt,p[1]+SY*hgt,0,s);gl.uniform3f(plate.u.uTop,z>.1?.156:max(.047,o.top-.05),0,0);gl.uniform1f(plate.u.uShade,clamp(1.2+z*4.6,1.2,4)+Math.log2(texScale));gl.uniform1f(plate.u.uN,1)}
    else{gl.uniform4f(plate.u.uPut,p[0],p[1],z,s);gl.uniform3f(plate.u.uTop,o.top,o.thick,0);gl.uniform1f(plate.u.uShade,-1);gl.uniform1f(plate.u.uN,o.layers)}
    gl.uniform1f(plate.u.uSheen,t>36.8&&t<39.6?mix(-9,wide?34:26,(t-36.8)/2.8):-99);gl.uniform1f(plate.u.uGlow,gw);
    var sh=o.show?o.show(t):o===pulse||o===pulseEdge?[1,(556+(t-30.6)/5*423)/100+(o===pulseEdge?.12:0),0,0]:[0,0,0,0];if(t>36)sh=[0,0,0,0];gl.uniform4fv(plate.u.uShow,sh);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,shade?1:o.layers);
  }
  for(i=0;i<on.length;i++)if(on[i][0].thick>.03&&on[i][1][2]<.1)lay(on[i][0],on[i][1],true);
  gl.depthMask(true);for(i=0;i<on.length;i++)if(on[i][1][2]<.1)lay(on[i][0],on[i][1],false);
  gl.depthMask(false);for(i=0;i<on.length;i++)if(on[i][1][2]>=.1)lay(on[i][0],on[i][1],true);
  /* people's shadows */
  common(blob);gl.bindVertexArray(bVao);gl.bindBuffer(gl.ARRAY_BUFFER,bBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,bData.subarray(0,bN*10));gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,bN);
  common(plate,clip);gl.uniform1i(plate.u.uTex,0);gl.bindVertexArray(quadVao);gl.depthMask(true);for(i=0;i<on.length;i++)if(on[i][1][2]>=.1)lay(on[i][0],on[i][1],false);
  /* people and tools */
  gl.disable(gl.BLEND);common(solid);gl.uniform3fv(solid.u.uEye,eye);gl.uniform1f(solid.u.uSpin,-(rollX(t)-B[0])/.6);
  for(i=0;i<store.length;i++){k=store[i];if(!k.n)continue;gl.bindVertexArray(k.vao);gl.bindBuffer(gl.ARRAY_BUFFER,k.buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,k.data.subarray(0,k.n*16));gl.drawElementsInstanced(gl.TRIANGLES,k.count,gl.UNSIGNED_SHORT,0,k.n)}
  gl.bindVertexArray(null);
}

/* ---------- size, clock, pause ---------- */
var built=null,stageEl=document.getElementById('stage');
function size(){
  var W=innerWidth,Hh=innerHeight,r=stageEl.getBoundingClientRect(),dpr=min(window.devicePixelRatio||1,2)*quality,isWide=r.width/r.height>1.2;
  var w=Math.round(W*dpr),h=Math.round(Hh*dpr);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  if(built!==isWide){plates.forEach(function(p){gl.deleteTexture(p.tx)});plan(isWide);built=isWide;texScale=clamp(max(r.width/(isWide?25:11.5),r.height/(isWide?13:19))*min(window.devicePixelRatio||1,2)*1.5/100,.8,1.9);H=isWide?.6:.68;build()}
  fitView(W,Hh,[r.left/W,r.top/Hh,r.width/W,r.height/Hh]);
}
var clock=9.6,last=0,playing=true,slow=0,seen=0,button=document.getElementById('pause'),asked=/[?&]t=([\d.]+)/.exec(location.search);
function draw1(){try{frame(clock)}catch(e){playing=false;document.documentElement.classList.add('still');throw e}}
function tick(now){
  if(!playing)return;if(document.documentElement.classList.contains('still')){playing=false;return}var dt=last?(now-last)/1000:0;last=now;
  if(dt>0&&dt<.5){clock=(clock+min(dt,.1))%T;seen++;if(dt>.045)slow++;if(seen===60){if(slow>24){if(quality>.55){quality*=.78;size()}else if(fine)fine=false;else if(slow>55&&dt>.12)giveUp()}seen=slow=0}}
  draw1();requestAnimationFrame(tick);
}
/* a phone too slow for this gets the finished picture instead */
function giveUp(){playing=false;document.documentElement.classList.add('still')}
function setPlay(on){playing=on;last=0;if(button){button.classList.toggle('paused',!on);button.setAttribute('aria-pressed',String(!on))}if(on)requestAnimationFrame(tick)}
size();
if(asked){clock=+asked[1];playing=false;draw1()}
else if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){clock=43.5;setPlay(false);draw1()}
else requestAnimationFrame(tick);
if(button)button.addEventListener('click',function(){setPlay(!playing)});
var wait1;addEventListener('resize',function(){clearTimeout(wait1);wait1=setTimeout(function(){size();if(!playing)draw1()},80)});
document.addEventListener('visibilitychange',function(){last=0});
canvas.addEventListener('webglcontextlost',function(e){e.preventDefault();playing=false;document.documentElement.classList.add('still')});
document.documentElement.classList.add('alive');
window.isanaScene={T:T,at:function(t){playing=false;clock=t;draw1()},person:function(){return men.length},count:function(){return{people:men.length,shapes:store.map(function(s){return s.n}),blobs:bN,late:men.map(function(m){return m.n[m.n.length-1].t}).filter(function(v){return v>T}).length}},resize:size};
})();
