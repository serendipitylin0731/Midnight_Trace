import { ShaderMaterial } from 'three'

// One packed finish per vertex keeps all articulated meshes on a single
// shader. The inverted edge shells use 0 so they never pick up highlights.
export const surface = { matte: 1, satin: 2, metal: 3, glass: 4, glow: 5 }
export type Finish = keyof typeof surface

// Paint in local coordinates. A warm edge and a second, cold bounce follow
// the camera, so the silhouette stays legible as the dossier turns.
export function inkMaterial(detailed: boolean) {
  return new ShaderMaterial({
    vertexColors: true,
    defines: detailed ? { PORTRAIT: 1 } : {},
    uniforms: { wind: { value: 0 }, stride: { value: 0 }, turn: { value: 0 } },
    vertexShader: /*glsl*/ `
    attribute float coating;
    attribute float flex;
    uniform float wind;
    uniform float stride;
    uniform float turn;
    varying vec3 tint;
    varying vec3 viewNormal;
    varying vec3 cloth;
    varying float finish;
    void main(){
      cloth=position;
      tint=color;
      finish=coating;
      viewNormal=normalMatrix*normal;
      vec3 p=position;
      if(flex!=0.){
        // Flex increases towards the tips. A delayed wave travels outwards
        // from the roots, on top of the inertial pull of a turn or a stride.
        float w=abs(flex);
        float hair=step(0.,flex);
        float phase=wind*(1.+.32*hair)-1.4*w+position.x*.037;
        float wave=sin(phase)+.28*sin(phase*2.19+.06*position.z);
        float sway=1.34*wave-turn*1.8+stride*.52;
        p+=w*vec3(sway,.46*sin(phase+.92),-.83*cos(phase*.86)-.55*abs(stride));
      }
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: /*glsl*/ `
    varying vec3 tint;
    varying vec3 viewNormal;
    varying vec3 cloth;
    varying float finish;
    float transition(float x,float v,float width){
      return smoothstep(v-width,v+width,x);
    }
    void main(){
      vec3 n=normalize(viewNormal);
      float key=dot(n,normalize(vec3(-.45,.72,.68)));
      float broad=transition(key,-.025,.055);
      float high=transition(key,.72,.105);
      float shade=.19+.42*broad+.21*high+.23*max(key,0.);
      float edge=1.-max(0.,n.z);
      vec3 value=tint*(shade*vec3(1.06,.97,.95)+vec3(.046,.052,.145));
      float satin=1.-step(.45,abs(finish-2.));
      float metal=1.-step(.45,abs(finish-3.));
      float glass=1.-step(.45,abs(finish-4.));
      float spec=dot(n,normalize(vec3(-.4,.52,1.)));
      float lobe=transition(spec,.961,.014)*.37+transition(spec,.99,.004)*.63;
      float intensity=.017+.105*satin+.68*metal+.75*glass;
      vec3 reflection=mix(vec3(1.,.93,.89),.14+1.25*tint,metal);
      value+=reflection*(intensity*lobe);
      float bounce=transition(cos(13.*n.y+4.*n.x),.63,.09);
      value+=metal*(.039+.39*tint)*bounce + glass*vec3(.04,.12,.23)*(bounce+edge);
      // Satin catches the key in short bands. Filter out the woven pattern
      // once a stitch is smaller than a pixel, especially on the board.
      float dye=smoothstep(.035,.23,max(max(tint.r,tint.g),tint.b)-min(min(tint.r,tint.g),tint.b));
      float textile=max(satin,.45*dye)*(1.-metal)*(1.-glass);
      float ridge=transition(dot(n,vec3(.55,.68,.45)),.79,.04);
      value+=textile*ridge*(.115*tint+vec3(.012,.024,.045));
      #ifdef PORTRAIT
      vec2 uv=vec2(cloth.x+cloth.z*.6,cloth.y-cloth.z*.56);
      float stitch=sin((uv.x+uv.y)*8.)*sin((uv.x-uv.y)*8.);
      value*=1.+textile*.14*stitch*(1.-smoothstep(.08,.34,length(fwidth(uv))));
      float glint=transition(dot(n,normalize(vec3(.48,.51,.72))),.984,.012);
      value+=(glass*.58+metal*.29)*glint*vec3(.79,.92,1.);
      #endif
      float rim=transition(edge,.60,.12)*.16+transition(edge,.83,.075)*.84;
      float warm=clamp(-n.x+n.y*.52,0.,1.);
      float cold=clamp(n.x+n.y*.35,0.,1.);
      value+=rim*(vec3(1.,.46,.17)*warm+vec3(.14,.33,.92)*cold)*(.68+.6*tint);
      if(finish>4.5)value=tint*1.24+vec3(.028,.025,.012);
      if(finish<.5)value=tint;
      gl_FragColor=vec4(value,1.);
      #include <colorspace_fragment>
    }`,
  })
}
