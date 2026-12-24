import * as T from "three";

// The depth buffer is linear in the orthographic studio. All sampling radii are
// in scene units, so the detail in a petal survives changes to viewport size.
const fragmentShader = /* glsl */ `
uniform sampler2D exposure;
uniform sampler2D distanceMap;
uniform vec2 scale;
uniform vec2 clipping;
uniform float focalPlane;
uniform float aperture;
varying vec2 xy;
float depth(vec2 p){
 return mix(clipping.x, clipping.y, texture2D(distanceMap,p).r);
}
vec3 rolloff(vec3 x) {
  // Preserve saturation in the low tones and compress bright ivory rims gently.
  vec3 shoulder=max(x-0.62,vec3(0.));
  return min(x,vec3(.62))+shoulder/(vec3(1.)+shoulder*2.55);
}
void main(){
 vec4 base = texture2D(exposure,xy);
 if(base.a < .001){gl_FragColor=vec4(0.);return;}
 float dist=depth(xy);
 vec3 color=base.rgb/max(base.a,.001);
 if(dist<clipping.y-.01){
    // Sample opposing sides of a crease. Symmetric differences reject flat
    // surfaces facing away from the camera, retaining occlusion between petals.
    float cavity=0.;
    vec2 dir=vec2(.92,.392);
    mat2 rotation=mat2(.36236,.93204,-.93204,.36236);
     for(int i=0;i<8;i++){
       float r=.015+.22*pow(float(i)/7.,1.8);
       vec2 delta=dir*r*scale;
       vec2 height=dist-vec2(depth(xy+delta),depth(xy-delta));
       vec2 horizon=height*inversesqrt(vec2(r*r)+height*height);
       vec2 weight=1.-smoothstep(vec2(.20),vec2(.8),abs(height));
       cavity+=max(0.,dot(horizon,weight)-.12);
       dir=rotation*dir;
    }
    // Behind thin layers, a little more red light reaches the shadowed folds.
    vec3 ambient=exp(-cavity*vec3(.095,.115,.121));
    float coc=clamp((abs(dist-focalPlane)-.39)*aperture,0.,.052);
    if(coc>.002){
       float total=1.;
       for(int j=1;j<=12;j++){
          vec2 p=xy+dir*scale*coc*sqrt(float(j)/12.);
          vec4 tap=texture2D(exposure,p);
          float allowed=smoothstep(.025,.28,abs(depth(p)-focalPlane));
          color+=tap.rgb*allowed;
          total+=tap.a*allowed;
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
       }
       color/=total;
    }
    color*=mix(ambient,vec3(1.),smoothstep(.005,.046,coc)*.65);
 }
 // Restore pigment contrast after compressing the highlights.
 color=rolloff(max(vec3(0.),color*vec3(1.16,1.159,1.176)));
 float luma=dot(color,vec3(.213,.715,.072));
 color=max(.002*color,mix(vec3(luma),color,1.06));
 gl_FragColor=vec4(color,base.a);
 #include <colorspace_fragment>
 gl_FragColor.rgb*=gl_FragColor.a;
}`;

export function optics(gl: T.WebGLRenderer, low: boolean) {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: gl.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
    samples: Math.min(gl.capabilities.maxSamples, low ? 2 : 4),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  });
  const uniforms = {
    exposure: { value: target.texture },
    distanceMap: { value: target.depthTexture },
    scale: { value: new T.Vector2() },
    clipping: { value: new T.Vector2() },
    focalPlane: { value: 14 },
    aperture: { value: 0.012 },
  };
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      fragmentShader,
      vertexShader:
        "varying vec2 xy; void main(){xy=uv;gl_Position=vec4(position.xy,0.,1.);}",
    }),
  );
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new T.Vector2();
  return {
    expose(
      scene: T.Scene,
      camera: T.OrthographicCamera,
      focus: number,
      aperture: number,
    ) {
      gl.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      uniforms.clipping.value.set(camera.near, camera.far);
      uniforms.scale.value.set(
        camera.zoom / (camera.right - camera.left),
        camera.zoom / (camera.top - camera.bottom),
      );
      uniforms.focalPlane.value = focus;
      uniforms.aperture.value = aperture;
      gl.setRenderTarget(target);
      gl.render(scene, camera);
      gl.setRenderTarget(null);
      gl.render(quad, lens);
    },
    dispose() {
      target.depthTexture?.dispose();
      target.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}

// Shared assets per studio, regardless of the number of stems.
export function surfaces(onLoad: () => void) {
  const loader = new T.TextureLoader();
  const petal = loader.load("/images/petal.webp", onLoad);
  const leaf = loader.load("/images/leaf.webp", onLoad);
  const room = new Image();
  room.onload = onLoad;
  room.src = "/images/daylight.webp";
  function finish(
    mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>,
    green: boolean,
  ) {
    const material = mesh.material;
    const shaderBase = material.onBeforeCompile;
    const texture = green ? leaf : petal;
    material.bumpMap = texture;
    material.bumpScale = 0.004;
    material.customProgramCacheKey = () =>
      green ? "leaf-veins" : "petal-grain";
    material.onBeforeCompile = (shader, renderer) => {
      shaderBase.call(material, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `
      #include <normal_fragment_maps>
      float relief=texture2D(bumpMap,vBumpMapUv).g;
      diffuseColor.rgb *= ${green ? "clamp(.54+1.51*relief,.68,1.5)" : "clamp(1.+(relief-.81)*1.14,.7,1.22)"};
    `,
      );
    };
  }
  return {
    room,
    finish,
    dispose() {
      room.onload = null;
      petal.dispose();
      leaf.dispose();
    },
  };
}
