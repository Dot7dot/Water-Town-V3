import * as T from '../../vendor/three.module.min.js';

// The landscape does not move between camera changes. Cache both colour and
// depth so moving fish, rain, the game board and its overlays still occlude
// correctly. Raycasting always uses the full meshes.
export class GardenCache {
  constructor() {
    this.buffer = new T.WebGLRenderTarget(1, 1, {
      depthTexture: new T.DepthTexture(1, 1), samples: 4,
    });
    this.buffer.texture.colorSpace = T.SRGBColorSpace;
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: {
        scenery: { value: this.buffer.texture },
        depthMap: { value: this.buffer.depthTexture },
        texel: { value: new T.Vector2() },
        depthRange: { value: 200 },
        plot: { value: new T.Vector4() },
      },
      vertexShader: `
        varying vec2 screen;
        void main() {
          screen = uv;
          gl_Position = vec4(position.xy,0.,1.);
        }`,
      fragmentShader: `
        varying vec2 screen;
        uniform sampler2D scenery, depthMap;
        uniform vec2 texel;
        uniform float depthRange;
        uniform vec4 plot;
        void main() {
          // Cut back the overhanging foliage when editing from above.
          if (all(greaterThan(screen, plot.xy)) && all(lessThan(screen, plot.zw))) discard;
          vec4 pixel = texture2D(scenery,screen);
          if (pixel.a < .1) discard;
          float z = texture2D(depthMap,screen).x;
          gl_FragDepth = z;
          float shade = 0.;
          vec2 direction = vec2(1.,0.);
          for (int i=0; i<12; i++) {
            vec2 delta = direction * texel * (1.5 + float(i)*1.25);
            float d = (z - texture2D(depthMap,screen+delta).x)*depthRange;
            shade += smoothstep(.045,.18,d)*(1.-smoothstep(.2,1.,d));
            direction = mat2(-.737,.675,-.675,-.737)*direction;
          }
          vec3 c = pixel.rgb / max(.4,pixel.a);
          c *= 1.-.086*shade;
          gl_FragColor = vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.quad.frustumCulled = false;
    this.quad.renderOrder = -1;
    this.quad.visible = false;
  }

  bake({ renderer, scene, camera, world, tiles, objects, still, garden, rect, plan, theta, elevation }, stationary) {
    this.stationary = stationary;
    const { width, height } = renderer.domElement;
    const scale = Math.min(1, Math.sqrt(2100000 / (width * height)));
    this.buffer.setSize(Math.ceil(width * scale), Math.ceil(height * scale));
    const uniforms = this.quad.material.uniforms;
    uniforms.texel.value.set(1 / width, 1 / height);
    uniforms.depthRange.value = camera.far - camera.near;
    const plot = uniforms.plot.value.set(0, 0, 0, 0);
    if (plan && Math.abs(theta) < 0.01 && elevation > 1) {
      camera.updateMatrixWorld();
      const half = (rect[2] - rect[0] + 1) / 2;
      const a = garden.position.clone().add(new T.Vector3(-half, 0, rect[3]-rect[1]+1)).project(camera);
      const b = garden.position.clone().add(new T.Vector3(half, 0, 0)).project(camera);
      plot.set(a.x, a.y, b.x, b.y).multiplyScalar(0.5).addScalar(0.5);
    }
    const bg = scene.background;
    const hidden = [...scene.children.filter(o => o !== world && !o.isLight),
      ...world.children.filter(o => o !== tiles && o !== objects),
      ...[...tiles.children,...objects.children].filter(o => o !== garden && !(stationary && still.has(o)))].filter(o => o.visible);
    hidden.forEach(o => { o.visible = false; });
    scene.background = null;
    renderer.setRenderTarget(this.buffer);
    renderer.setClearAlpha(0);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(1);
    scene.background = bg;
    hidden.forEach(o => { o.visible = true; });
  }
}
