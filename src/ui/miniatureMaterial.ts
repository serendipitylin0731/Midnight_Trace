import { ShaderMaterial } from 'three'

// One packed finish per vertex keeps all articulated meshes on a single
// shader. The inverted edge shells use 0 so they never pick up highlights.
export const surface = { matte: 1, satin: 2, metal: 3, glass: 4, glow: 5 }
export type Finish = keyof typeof surface

// Paint in local coordinates. A warm edge and a second, cold bounce follow
// the camera, so the silhouette stays legible as the dossier turns.
export function inkMaterial() {
  return new ShaderMaterial({
    vertexColors: true,
    vertexShader: /*glsl*/ `
    attribute float coating;
    varying vec3 tint;
    varying vec3 viewNormal;
    varying vec3 cloth;
    varying float finish;
    void main(){
      cloth=position;
      tint=color;
      finish=coating;
      viewNormal=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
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
      // Broken satin highlights on the raised ridges of blue fabric.
      float blue=smoothstep(.065,.22,tint.b-tint.r);
      float ridge=transition(dot(n,vec3(.55,.68,.45)),.79,.04);
      value+=blue*ridge*vec3(.02,.045,.155);
      vec2 uv=vec2(cloth.x+cloth.z*.6,cloth.y-cloth.z*.56);
      float stitch=sin((uv.x+uv.y)*14.)*sin((uv.x-uv.y)*14.);
      value*=1.+blue*.1*stitch*(1.-smoothstep(.04,.25,length(fwidth(uv))));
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
