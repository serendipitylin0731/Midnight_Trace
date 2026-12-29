import { ShaderMaterial } from 'three'

// One packed finish per vertex keeps the six articulated meshes on a single
// shader. The inverted edge shells use 0 so they never pick up highlights.
export const surface = { matte: 1, satin: 2, metal: 3, glass: 4, glow: 5 }
export type Finish = keyof typeof surface

export function miniatureMaterial() {
  return new ShaderMaterial({
    vertexColors: true,
    vertexShader: /* glsl */ `
      attribute float coating;
      varying vec3 tint;
      varying vec3 viewNormal;
      varying float finish;
      void main() {
        tint = color;
        finish = coating;
        viewNormal = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    // A softbox and two edge lights in view space stay consistent across
    // the dossier turntable and the board's orthographic sprite atlas.
    fragmentShader: /* glsl */ `
      varying vec3 tint;
      varying vec3 viewNormal;
      varying float finish;
      void main() {
        vec3 n = normalize(viewNormal);
        float key = dot(n, vec3(-.45, .62, .64));
        float fill = dot(n, vec3(.77, .39, .5));
        float edge = 1. - clamp(n.z, 0., 1.);
        float band = .25 * smoothstep(-.21,.17,key) + .75 * max(key,0.);
        vec3 light = vec3(.33,.35,.48) + vec3(.82,.76,.67)*band
          + vec3(.17,.19,.23)*max(fill,0.);
        vec3 value = tint*light;
        float metallic = 1. - step(.45,abs(finish-3.));
        float glass = 1. - step(.45,abs(finish-4.));
        float satin = 1. - step(.45,abs(finish-2.));
        float shine = .027 + .075*satin + .39*metallic + .46*glass;
        float gloss = max(0.,dot(n,normalize(vec3(-.35,.48,1.))));
        float spec = pow(gloss,22.)*.42 + smoothstep(.966,.988,gloss)*.58;
        float reflected = pow(max(0.,dot(n,normalize(vec3(.72,.4,.42)))),16.);
        vec3 specColor = mix(vec3(1.,.95,.89), .35+1.15*tint, metallic);
        value += specColor*shine*(spec + .56*reflected);
        value += metallic*(.04 + .28*tint)*smoothstep(.56,.92,cos(12.*n.y+1.8*n.x));
        value += glass * vec3(.12,.21,.26) * (.24+edge+smoothstep(.11,.18,n.y+.38*n.x));
        vec3 rim = mix(vec3(.99,.54,.26), vec3(.24,.69,1.),smoothstep(-.45,.36,n.x));
        value += rim*edge*edge*(.09+.48*max(n.y,0.))*(.6+tint);
        if (finish > 4.5) value = tint * 1.48 + vec3(.044,.038,.018);
        if (finish < .5) value = tint;
        gl_FragColor=vec4(value,1.);
        #include <colorspace_fragment>
      }
    `,
  })
}
