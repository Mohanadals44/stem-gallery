import * as T from "three";

// A depth-buffered CPU rasterizer for the same indexed geometry on WebGL-free devices.
export function software(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d")!;
  function setSize(w: number, h: number) {
    const scale = Math.min(1.4, 620 / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
  }
  function render(scene: T.Scene, camera: T.Camera) {
    const { width: w, height: h } = canvas;
    const img = context.createImageData(w, h),
      pixels = img.data,
      zBuffer = new Float32Array(w * h).fill(Infinity);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const pv = new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    const light = new T.Vector3(-0.45, 0.75, 0.56).normalize();
    const v = new T.Vector3(),
      n = new T.Vector3();
    const toViewer = new T.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    const bud = new T.Vector3();
    // Blend vellum and glass over the finished opaque bouquet.
    const opaque: T.Mesh[] = [],
      translucent: T.Mesh[] = [];
    scene.traverseVisible((obj) => {
      if (obj instanceof T.Mesh)
        (obj.material.transparent ? translucent : opaque).push(obj);
    });
    for (const obj of [...opaque, ...translucent]) {
      const g = obj.geometry as T.BufferGeometry,
        index = g.index,
        mat = obj.material as T.MeshStandardMaterial;
      if (!index) continue;
      const { position, normal, color } = g.attributes;
      const mvp = pv.clone().multiply(obj.matrixWorld),
        norm = new T.Matrix3().getNormalMatrix(obj.matrixWorld);
      const amount = obj.morphTargetInfluences?.[0] || 0;
      const points = new Float32Array(position.count * 6);
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i);
        n.fromBufferAttribute(normal, i);
        if (amount) {
          v.lerp(
            bud.fromBufferAttribute(g.morphAttributes.position![0], i),
            amount,
          );
          n.lerp(
            bud.fromBufferAttribute(g.morphAttributes.normal![0], i),
            amount,
          );
        }
        v.applyMatrix4(mvp);
        n.applyMatrix3(norm).normalize();
        // Open petal surfaces can show either face. Shade the side facing the camera.
        const facing = n.dot(toViewer);
        const cosine = n.dot(light) * (facing < 0 ? -1 : 1);
        const level =
            0.61 + 0.63 * Math.max(0, cosine) + 0.1 * (1 - Math.abs(facing)),
          o = i * 6;
        points[o] = (v.x + 1) * w * 0.5;
        points[o + 1] = (1 - v.y) * h * 0.5;
        points[o + 2] = v.z;
        points[o + 3] =
          255 * Math.sqrt(level * mat.color.r * (color ? color.getX(i) : 1));
        points[o + 4] =
          255 * Math.sqrt(level * mat.color.g * (color ? color.getY(i) : 1));
        points[o + 5] =
          255 * Math.sqrt(level * mat.color.b * (color ? color.getZ(i) : 1));
      }
      const p = points;
      for (let j = 0; j < Math.min(index.count, g.drawRange.count); j += 3) {
        const a = index.getX(j) * 6,
          b = index.getX(j + 1) * 6,
          c = index.getX(j + 2) * 6;
        const x = p[a],
          y = p[a + 1],
          bx = p[b] - x,
          by = p[b + 1] - y,
          cx = p[c] - x,
          cy = p[c + 1] - y,
          den = bx * cy - by * cx;
        if (Math.abs(den) < 0.005) continue;
        const minX = Math.max(0, Math.ceil(x + Math.min(0, bx, cx))),
          maxX = Math.min(w - 1, x + Math.max(0, bx, cx));
        const minY = Math.max(0, Math.ceil(y + Math.min(0, by, cy))),
          maxY = Math.min(h - 1, y + Math.max(0, by, cy));
        for (let iy = minY; iy <= maxY; iy++)
          for (let ix = minX; ix <= maxX; ix++) {
            const u = ((ix - x) * cy - (iy - y) * cx) / den,
              t = ((iy - y) * bx - (ix - x) * by) / den,
              r = 1 - u - t;
            if (Math.min(u, t, r) < 0) continue;
            const z = p[a + 2] * r + p[b + 2] * u + p[c + 2] * t,
              offset = iy * w + ix;
            if (z >= zBuffer[offset]) continue;
            if (mat.depthWrite) zBuffer[offset] = z;
            const dst = offset * 4;
            const alpha = mat.transparent ? mat.opacity : 1;
            const under = ((1 - alpha) * pixels[dst + 3]) / 255;
            const total = alpha + under;
            for (let k = 0; k < 3; k++) {
              const value =
                r * p[a + 3 + k] + u * p[b + 3 + k] + t * p[c + 3 + k];
              pixels[dst + k] =
                (alpha * value + under * pixels[dst + k]) / total;
            }
            pixels[dst + 3] = 255 * total;
          }
      }
    }
    context.putImageData(img, 0, 0);
  }
  return { setSize, render, setPixelRatio(_v: number) {}, dispose() {} };
}
