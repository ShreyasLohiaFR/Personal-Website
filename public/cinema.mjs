// Scene-referred photographic finishing. Preserve the existing sculpture,
// camera and all physical interactions; only light that exceeds the HDR
// threshold contributes to the soft optical halo.
export function createCinema(THREE,renderer){
 if(!renderer.extensions.has('EXT_color_buffer_float'))return null;
 const target=(w,h,depthBuffer=false)=>new THREE.WebGLRenderTarget(w,h,{
  type:THREE.HalfFloatType,format:THREE.RGBAFormat,
  minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
  depthBuffer,stencilBuffer:false,colorSpace:THREE.LinearSRGBColorSpace
 });
 const image=target(1,1,true),scrollImage=target(1,1,true),highlights=target(1,1),horizontal=target(1,1),vertical=target(1,1);
 // Smooth the physical silhouette and thin metal edges at native resolution.
 // The bloom prefilter is now bounded and spatially contiguous.
 image.samples=Math.min(4,renderer.capabilities.maxSamples||0);
 const stage=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2));plane.frustumCulled=false;stage.add(plane);
 const vertexShader='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const make=(uniforms,fragmentShader,toneMapped=false)=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped});
 const cut=make({source:{value:image.texture},pixel:{value:new THREE.Vector2()}},`
 varying vec2 v;uniform sampler2D source;uniform vec2 pixel;
 vec3 highlight(vec3 c){
  c=max(c,vec3(0.));float y=dot(c,vec3(.2126,.7152,.0722));
  // Limit specular fireflies before filtering; soft knee avoids abrupt clipping.
  float strength=smoothstep(1.08,2.7,y);
  return c/max(1.,max(c.r,max(c.g,c.b))/2.2)*strength;
 }
 void main(){
  vec3 rgb=vec3(0.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
   rgb+=highlight(texture2D(source,v+vec2(float(x),float(y))*pixel).rgb);
  gl_FragColor=vec4(rgb/9.,1.);
 }`);
 const blur=make({source:{value:highlights.texture},direction:{value:new THREE.Vector2()}},`
 varying vec2 v;uniform sampler2D source;uniform vec2 direction;
 void main(){
  // Linear-filtered adjacent tap pairs reconstruct the original 15-tap kernel.
  // Same weights and radius, nine texture fetches instead of fifteen.
  vec3 c=texture2D(source,v).rgb*0.142140052551;
  c+=(texture2D(source,v+direction*1.453261848015).rgb+texture2D(source,v-direction*1.453261848015).rgb)*0.244227006348;
  c+=(texture2D(source,v+direction*3.392336830167).rgb+texture2D(source,v-direction*3.392336830167).rgb)*0.133279363750;
  c+=(texture2D(source,v+direction*5.334589441253).rgb+texture2D(source,v-direction*5.334589441253).rgb)*0.044775624903;
  c+=(texture2D(source,v+direction*7.).rgb+texture2D(source,v-direction*7.).rgb)*0.006647978723;
  gl_FragColor=vec4(c,1.);
 }`);
 const finish=make({source:{value:image.texture},halo:{value:vertical.texture},amount:{value:.17},shadowGrade:{value:new THREE.Vector3(1,1,1)},highlightGrade:{value:new THREE.Vector3(1,1,1)},saturation:{value:1}},`
 varying vec2 v;uniform sampler2D source;uniform sampler2D halo;uniform float amount;uniform vec3 shadowGrade;uniform vec3 highlightGrade;uniform float saturation;
 void main(){
  vec3 rgb=texture2D(source,v).rgb;
  rgb+=texture2D(halo,v).rgb*amount;
  // Gentle lens falloff, not a black frame or a wash of neon.
  vec2 p=(v-.5)*vec2(1.10,.86);
  rgb*=1.-.12*smoothstep(.17,.66,length(p));
  gl_FragColor=vec4(rgb,1.);
  #include <tonemapping_fragment>
  // Split-tone after scene-referred tone mapping, before the display transfer.
  // Preserve perceived lightness; use small chroma shifts, not a global tint.
  vec3 c=gl_FragColor.rgb;
  float l=dot(c,vec3(.2126,.7152,.0722));
  vec3 weight=mix(shadowGrade,highlightGrade,smoothstep(.10,.78,l));
  vec3 colored=c*weight;
  colored*=l/max(.00001,dot(colored,vec3(.2126,.7152,.0722)));
  gl_FragColor.rgb=clamp(mix(vec3(l),colored,saturation),0.,1.);
  #include <colorspace_fragment>
 }`,true);
 const size=new THREE.Vector2();let w=0,h=0;
 function pass(material,output){plane.material=material;renderer.setRenderTarget(output);renderer.render(stage,camera);}
 return {render(scene,view,progress,chroma,scrolling=false,scrollScale=1){
  renderer.getDrawingBufferSize(size);
  if(size.x!==w||size.y!==h){
   w=Math.max(1,size.x);h=Math.max(1,size.y);image.setSize(w,h);
   for(const t of [highlights,horizontal,vertical])t.setSize(Math.max(1,Math.floor(w/2)),Math.max(1,Math.floor(h/2)));
   cut.uniforms.pixel.value.set(1/w,1/h);

  }
  // Native-resolution single-sample rendering is the default during scroll.
  // Only sustained measured pressure lowers the independent scroll target.
  // Never resize the full-quality multisampled image for a wheel gesture.
  if(scrolling){
   const sw=Math.max(1,Math.round(w*scrollScale)),sh=Math.max(1,Math.round(h*scrollScale));
   if(scrollImage.width!==sw||scrollImage.height!==sh)scrollImage.setSize(sw,sh);
  }
  const source=scrolling?scrollImage:image;
  renderer.setRenderTarget(source);renderer.render(scene,view);
  if(!scrolling){
   pass(cut,highlights);
   blur.uniforms.source.value=highlights.texture;blur.uniforms.direction.value.set(1/highlights.width,0);pass(blur,horizontal);
   blur.uniforms.source.value=horizontal.texture;blur.uniforms.direction.value.set(0,1/highlights.height);pass(blur,vertical);
  }
  finish.uniforms.source.value=source.texture;
  finish.uniforms.amount.value=scrolling?0:progress>2.5&&progress<3.5?.06:.12;
  if(chroma){finish.uniforms.shadowGrade.value.fromArray(chroma.shadow);finish.uniforms.highlightGrade.value.fromArray(chroma.high);finish.uniforms.saturation.value=chroma.sat;}
  pass(finish,null);
 }};
}

// Subtle illuminated atmospheric particles in the same world coordinate
// system as the sculpture. The deterministic positions drift with the camera
// and pointer; they never compete with the text or obscure the optical track.
export function createAtmosphericDust(THREE,scene){
 const count=980,positions=[],seeds=[];let seed=709;
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<count;i++){
  const radius=3.3+rand()*13,theta=rand()*Math.PI*2;
  positions.push(Math.cos(theta)*radius,.1+Math.pow(rand(),2)*6.4,Math.sin(theta)*radius-2.8);
  seeds.push(rand());
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,1));
 const m=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{time:{value:0},ratio:{value:1},presence:{value:.24},pointer:{value:new THREE.Vector2()}},
  vertexShader:`attribute float seed;uniform float time;uniform float ratio;uniform vec2 pointer;varying float alpha;void main(){
   vec3 p=position;p.x+=sin(time*.13+seed*31.)*.11+pointer.x*.26;
   p.y+=cos(time*.11+seed*17.)*.12+pointer.y*.15;
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_PointSize=clamp((.65+seed*1.6)*ratio*9./max(1.,-mv.z),.65,3.4*ratio);
   alpha=(.18+.55*seed)*smoothstep(1.5,5.,-mv.z)*(1.-smoothstep(16.,34.,-mv.z));
   gl_Position=projectionMatrix*mv;
  }`,
  fragmentShader:`varying float alpha;uniform float presence;void main(){
   float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*6.)*(1.-smoothstep(.65,1.,r));
   gl_FragColor=vec4(.34,.52,.73,a*alpha*presence);
  }`
 });
 const dust=new THREE.Points(g,m);dust.frustumCulled=false;scene.add(dust);
 return {update(progress,elapsed,ratio,x,y){m.uniforms.time.value=elapsed;m.uniforms.ratio.value=ratio;m.uniforms.pointer.value.set(x,y);m.uniforms.presence.value=.23*(1.-.9*Math.max(0,progress-4));}};
}
