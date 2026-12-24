import { optics, surfaces } from "./optics";
import { software } from "./software";
import * as T from "three";
import { finishing, animateFinish } from "./finishing";
import { V, flower, foliage, layout, bloomAxis } from "./botany";
import type { Design, Stem } from "./ui";
const up = new V(0, 1, 0),
  clamp = T.MathUtils.clamp;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
function dispose(obj: T.Object3D) {
  obj.removeFromParent();
  obj.traverse((child) => {
    if (child instanceof T.Mesh) {
      child.geometry.dispose();
      child.material.dispose();
    }
  });
}
export function createScene(
  el: HTMLCanvasElement,
  pick: (uid: number) => void,
  move: (s: Stem) => void,
) {
  const context = el.getContext("webgl2", {
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  const renderer = context
    ? new T.WebGLRenderer({
        canvas: el,
        context,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      })
    : software(el);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.01, 70);
  const key = new T.DirectionalLight(0xfff7ec, 3.42),
    rim = new T.DirectionalLight(0xffeed0, 1.36);
  key.position.set(6, 7, 4);
  rim.position.set(-5, 4, -4);
  scene.add(new T.HemisphereLight(0xfffaff, 0xffeedf, 1.16), key, rim);
  const low = !context || innerWidth < 760;
  if (renderer instanceof T.WebGLRenderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.type = T.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.setScalar(low ? 768 : 1536);
    Object.assign(key.shadow.camera, {
      left: -5,
      right: 5,
      bottom: -5,
      top: 5,
      near: 1,
      far: 23,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias = 0.005;
    key.shadow.bias = -0.00013;
    key.shadow.radius = low ? 3.5 : 7.1;
    key.shadow.intensity = 0.86;
  }
  function relight() {
    if (renderer instanceof T.WebGLRenderer)
      renderer.shadowMap.needsUpdate = true;
  }
  renderer.setPixelRatio(
    low
      ? Math.min(1.65, Math.max(1.25, devicePixelRatio))
      : Math.min(2, Math.max(1.25, devicePixelRatio)),
  );
  const lens =
    renderer instanceof T.WebGLRenderer ? optics(renderer, low) : null;
  const fabrics = surfaces(() => {
    dirty = true;
  });
  // Screen-space soft shadows under the base, shared by the live view and export.
  let shadows: {
    x: number;
    y: number;
    rx: number;
    ry: number;
    color: string;
  }[] = [];
  let initial = true,
    lastTime = 0,
    orbitStart = 0;
  type Pose = { theta: number; tilt: number; zoom: number };
  let tween: { from: Pose; to: Pose; start: number } | undefined;
  const entries = new Map<number, T.Vector2>();
  function launch(uid: number, x: number, y: number) {
    const rect = el.getBoundingClientRect();
    entries.set(
      uid,
      new T.Vector2((x - rect.left) / rect.width, (y - rect.top) / rect.height),
    );
  }
  let covered = false,
    dressed = false,
    presentationTilt = 0.409,
    vase = false,
    box = false,
    spin = false,
    theta = 0.12,
    tilt = 0.595,
    zoom = 1,
    extent = 4,
    focus = 0.694,
    dirty = true;
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight;
    if (w * h === 0) return;
    renderer.setSize(w, h, false);
    const half = Math.max(
      dressed ? (low ? 4.72 : 4.27) : 3.95,
      (extent * h) / w,
      extent * 0.98,
    );
    camera.left = (-half * w) / h;
    camera.right = -camera.left;
    camera.top = half;
    camera.bottom = -half;
    dirty = true;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();
  function render() {
    // Keep the heads in the center when inspecting petal detail.
    const target = focus + (2.32 - focus) * clamp((zoom - 1) * 1.14, 0, 1);
    camera.position.set(
      15 * Math.sin(theta) * Math.cos(tilt),
      target + 15 * Math.sin(tilt),
      15 * Math.cos(theta) * Math.cos(tilt),
    );
    camera.lookAt(0, target, 0);
    // A slight lean reveals the front crossover at the natural three-quarter view.
    if (covered && !vase && !box)
      camera.rotateZ(0.185 * Math.cos(theta) * Math.sin(tilt * 2));
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    if (lens) {
      const plane =
        15 -
        (2.47 - target) * Math.sin(tilt) -
        (0.91 +
          (spin ? 0.31 * Math.sin((lastTime - orbitStart) * 0.0009) : 0)) *
          Math.cos(tilt);
      lens.expose(
        scene,
        camera,
        plane,
        (dressed ? (spin ? 0.009 : 0.005) : spin ? 0.023 : 0.014) *
          Math.min(1.48, zoom),
      );
    } else renderer.render(scene, camera);

    const foot = new V(0, -(box ? 1.465 : covered ? 2.19 : 2.36), 0).project(
      camera,
    );
    const x = (foot.x + 1) / 2;
    const unit = zoom / (2 * camera.top);
    const span = (unit * el.clientHeight) / Math.max(1, el.clientWidth);
    const y =
      (1 - foot.y) / 2 +
      unit * (box ? 0.8 : covered ? 0.56 : 0.19) * Math.sin(tilt);
    const spread = box ? 1.71 : covered ? 1 : 0.63;
    const cast = Math.cos(theta + 0.45);
    shadows =
      !models.size || tilt > 1.2
        ? []
        : [
            {
              x,
              y,
              rx: 1.45 * spread * span,
              ry: 0.32 * unit,
              color: "#3b170acc",
            },
            {
              x: x - 0.38 * span * cast,
              y: y - 0.055 * unit,
              rx: 2.1 * span * spread,
              ry: 0.466 * unit,
              color: "#49281177",
            },
            {
              x: x - 1.52 * span * cast,
              y: y - 0.143 * unit,
              rx: 2.89 * span,
              ry: 0.52 * unit,
              color: "#603b1d66",
            },
          ];
    el.parentElement?.style.setProperty(
      "--shadows",
      shadows
        .map(
          (s) =>
            `radial-gradient(ellipse ${s.rx * 100}% ${s.ry * 100}% at ${s.x * 100}% ${s.y * 100}%,${s.color},transparent)`,
        )
        .join(",") || "none",
    );
  }
  function create(s: Stem, goal: T.Vector3, delay: number) {
    const group = new T.Group(),
      head = flower(s, low),
      leaves = foliage(s, low);
    const stalk = new T.Mesh(
      new T.CylinderGeometry(0.035, 0.046, 1, 8, 14, true),
      new T.MeshStandardMaterial({
        color: s.kind === 4 ? "#655636" : s.kind === 1 ? "#759c36" : "#365f28",
        side: T.DoubleSide,
      }),
    );
    if (context) {
      if (s.kind !== 4) fabrics.finish(head, false);
      if (s.kind !== 6) fabrics.finish(leaves, true);
    }
    // Vary the skin between nodes and add the lighter lengthwise ridges.
    const skin = stalk.geometry.attributes.position;
    const colors = new Float32Array(skin.count * 3);
    for (let i = 0; i < skin.count; i++) {
      const row = Math.floor(i / 9),
        angle = ((i % 9) * Math.PI) / 4;
      const grain =
        0.94 +
        0.131 * Math.sin(3 * angle + s.uid) +
        0.11 * Math.sin(row * 0.9 + s.uid) +
        0.036 * Math.cos(row * 0.37);
      colors.set([grain * (1 + row * 0.009), grain, grain * 0.91], i * 3);
    }
    stalk.geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
    stalk.material.vertexColors = true;
    stalk.frustumCulled = false;

    group.add(stalk, head, leaves);
    for (const part of [stalk, head, leaves]) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
    head.material.shadowSide = T.DoubleSide;
    leaves.material.shadowSide = T.DoubleSide;
    scene.add(group);
    const origin = entries.get(s.uid);
    entries.delete(s.uid);
    return {
      initial,
      origin,
      s,
      group,
      head,
      leaves,
      stalk,
      goal,
      at: goal.clone(),
      start: performance.now() + delay,
      exit: 0,
    };
  }
  const models = new Map<number, ReturnType<typeof create>>();
  let trim = new T.Group(),
    trimKey = "",
    sleeveKey = "",
    tieKey = "",
    editable = true,
    selected = -1,
    drag = -1;
  function update(d: Design, arranging: boolean) {
    editable = arranging;
    if (!editable) drag = -1;
    relight();
    vase =
      d.style === "Vase Arrangement" ||
      d.extras.some((i) => i === 10 || i === 11);
    box = !vase && d.style === "Flower Box";
    covered = vase || box || d.wrap !== "Bare";
    dressed = covered || d.ribbon !== "None";
    presentationTilt =
      d.style === "Cascading" ? 0.27 : vase || box ? 0.42 : 0.505;
    focus = covered && !vase && !box ? 1.029 : 0.694;
    const placed = layout(d),
      now = performance.now();
    let radius = 1.04;
    for (const [uid, b] of models) {
      if (!placed.some(({ s }) => s.uid === uid) && !b.exit) b.exit = now;
    }
    let added = 0;
    for (const { v, s, r } of placed) {
      radius = Math.max(radius, Math.hypot(v.x, v.z) + r * 0.8);
      const existing = models.get(s.uid);
      if (existing) {
        existing.goal = v;
        existing.exit = 0;
        existing.s = s;
      } else models.set(s.uid, create(s, v, Math.min(added++ * 52, 360)));
    }
    initial = false;
    extent = Math.max(
      radius + 0.95,
      covered && !vase && !box ? radius * 1.38 : 0,
    );
    resize();
    const sleeve = [
      d.wrap,
      vase,
      box,
      d.extras.includes(11),
      !!placed.length,
    ].join("-");
    const tie = [d.ribbon, d.color, !!placed.length].join("-");
    const shape =
      covered && !box && !vase
        ? placed.map(({ s, v }) => [s.uid, v.x, v.y, v.z].join(",")).join(";")
        : "";
    const key = [
      sleeve,
      tie,
      Math.round(radius * 10),
      placed.length > 1,
      shape,
    ].join("-");
    if (key !== trimKey) {
      dispose(trim);
      trimKey = key;
      trim = placed.length
        ? finishing(
            d,
            radius,
            placed.map(({ s }) => models.get(s.uid)!),
          )
        : new T.Group();
      for (const m of trim.children) {
        const ribbon = ["tie", "loops", "tails", "knot"].includes(
          m.userData.part,
        );
        const changed = ribbon ? tie !== tieKey : sleeve !== sleeveKey;
        m.userData.start = changed
          ? now + (ribbon && sleeve !== sleeveKey && covered ? 280 : 0)
          : -2000;
      }
      scene.add(trim);
      sleeveKey = sleeve;
      tieKey = tie;
    }
    dirty = true;
  }
  let wasMoving = false;
  function draw(now: number, final = false) {
    let active = false;
    const dt = clamp((now - lastTime) / 1000, 0, 0.12);
    if (!final) lastTime = now;
    if (!final && tween) {
      const { from, to, start } = tween;
      const ease = T.MathUtils.smootherstep(now - start, 0, 820);
      theta = T.MathUtils.lerp(from.theta, to.theta, ease);
      tilt = T.MathUtils.lerp(from.tilt, to.tilt, ease);
      zoom = T.MathUtils.lerp(from.zoom, to.zoom, ease);
      if (ease === 1) tween = undefined;
    }
    for (const [uid, b] of models) {
      const { group, head, leaves, stalk, s, at, goal } = b;
      let t =
        final || reduce
          ? 1
          : clamp((now - b.start) / (b.initial ? 1340 : 1040), 0, 1);
      if (b.exit) {
        t = final || reduce ? 0 : 1 - clamp((now - b.exit) / 735, 0, 1);
        if (!t) {
          dispose(group);
          models.delete(uid);
          relight();
          continue;
        }
      }
      active ||= t < 1 || at.distanceToSquared(goal) > 0.00001;
      if (drag !== uid)
        at.lerp(goal, final || reduce ? 1 : 1 - Math.exp(-dt * 9));
      const v = at.clone();
      const bind = new V(
        0.105 * Math.sin(uid * 2.4),
        -0.55,
        0.105 * Math.cos(uid * 2.4),
      );
      const opening = b.initial && !b.exit;
      const ease = T.MathUtils.smootherstep(t, 0, 0.8);
      const sway = Math.sin((t - 0.57) * 11) * (1 - t) ** 2;
      const lift = opening ? 0 : 1 - ease;
      if (t < 1) {
        if (!opening) {
          // Project the start of the arc from the shelf edge or drop position.
          const origin = b.origin || new T.Vector2(-0.1, 0.54);
          const delta = new V(2 * origin.x - 1, 1 - 2 * origin.y, 0)
            .unproject(camera)
            .sub(at);
          const forward = new V(0, 0, 1).applyQuaternion(camera.quaternion);
          delta
            .addScaledVector(forward, 2 - delta.dot(forward))
            .multiplyScalar(lift);
          delta.y += Math.sin(ease * Math.PI) * 1.27;
          v.add(delta);
          bind.add(delta);
          bind.x -= lift * 0.8;
        }
        v.x += sway * 0.22 * Math.cos(uid);
        v.y += sway * 0.19;
        v.z += sway * 0.18;
      }
      group.visible = opening || t > 0;
      const bud =
        (opening ? 0.74 : 1) *
        (1 - T.MathUtils.smootherstep(t, opening ? 0 : 0.19, 0.97));
      if (head.morphTargetInfluences) head.morphTargetInfluences[0] = bud;
      // Bend the upper stalk into the tie, then fan out slightly below it.
      const dir = v.clone().sub(bind).normalize();
      const pos = stalk.geometry.attributes.position;
      const baseDir = dir
        .clone()
        .setY(0)
        .multiplyScalar(covered ? -0.42 : -0.57);
      for (let row = 0; row <= 14; row++) {
        const u = Math.min(1, row / 9),
          below = Math.max(0, (row - 9) / 5);
        const p = v.clone().lerp(bind, u);
        p.addScaledVector(baseDir, -Math.sin(Math.PI * u) * 0.32 + below);
        // Gather stems at the neck before they fan out above the vase.
        if (vase && row <= 9 && v.y > bind.y + 1.1) {
          const spread = T.MathUtils.smoothstep(
            p.y - bind.y,
            1.14,
            v.y - bind.y,
          );
          p.x = T.MathUtils.lerp(bind.x, p.x, spread);
          p.z = T.MathUtils.lerp(bind.z, p.z, spread);
        }
        p.y -=
          below *
          ((box ? 0.79 : covered ? 1.53 : 1.78) + 0.052 * Math.sin(uid));
        const bend = Math.sin(Math.PI * u);
        p.x += 0.045 * bend * Math.sin(uid);
        p.z += 0.049 * bend * Math.cos(uid);
        const radius =
          (s.kind === 4 || s.kind === 6
            ? 0.021
            : s.kind === 1 || s.kind === 5
              ? 0.039
              : 0.028) +
          row * 0.00065 +
          0.0024 * Math.sin(uid + row * 0.8);
        for (let j = 0; j < 9; j++) {
          const a = (j * Math.PI) / 4;
          pos.setXYZ(
            row * 9 + j,
            p.x + radius * Math.sin(a),
            p.y + (row === 14 ? 0.021 * Math.sin(a + uid) : 0),
            p.z + radius * Math.cos(a),
          );
        }
      }
      pos.needsUpdate = true;
      leaves.position.copy(v);
      if (covered && s.kind === 4) leaves.scale.set(0.9, 0.87, 0.9);
      else if (covered) leaves.scale.set(0.64, 0.51, 0.64);
      else leaves.scale.setScalar(1);
      leaves.quaternion.setFromUnitVectors(up, dir);
      leaves.rotateZ(0.32 * sway);
      const aim = bloomAxis(s, at);
      aim.x += 0.38 * lift + 0.21 * sway;
      aim.z += 0.14 * bud;
      head.position.copy(v);
      head.quaternion.setFromUnitVectors(up, aim.normalize());
      head.rotateY(s.uid * 0.27);
      head.material.emissive.setHex(uid === selected ? 0x45210f : 0);
      leaves.material.emissive.setHex(uid === selected ? 0x171207 : 0);
    }
    if (animateFinish(trim, now, final || reduce)) active = true;
    if (wasMoving || active || drag >= 0 || final) relight();
    wasMoving = active || drag >= 0;
    if (context && spin && !final && !reduce && !tween) {
      const elapsed = Math.max(0, now - orbitStart) / 1000;
      theta += dt * 0.208 * T.MathUtils.smoothstep(elapsed, 0, 1.2);
      active = true;
    }
    render();
    dirty = active || !!tween;
  }
  let frame = 0;
  function animate(now: number) {
    if (dirty) draw(now);
    frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
  let sx = 0,
    sy = 0,
    px = 0,
    py = 0,
    pinch = 0;
  const touches = new Map<number, T.Vector2>(),
    ray = new T.Raycaster();
  function dist() {
    return [...touches.values()][0].distanceTo([...touches.values()][1]);
  }
  el.onpointerdown = (e) => {
    spin = false;
    tween = undefined;
    el.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
    if (touches.size === 2) {
      pinch = dist();
      drag = -1;
      return;
    }
    sx = px = e.clientX;
    sy = py = e.clientY;
    if (!editable) return;
    ray.setFromCamera(
      new T.Vector2(
        (e.offsetX / el.clientWidth) * 2 - 1,
        1 - (e.offsetY / el.clientHeight) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObjects(
      [...models.values()].map((b) => (b.s.kind === 4 ? b.leaves : b.head)),
    )[0];
    drag =
      [...models.values()].find(
        (b) => b.head === hit?.object || b.leaves === hit?.object,
      )?.s.uid ?? -1;
  };
  el.onpointermove = (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.get(e.pointerId)!.set(e.clientX, e.clientY);
    const dx = e.clientX - px,
      dy = e.clientY - py;
    px = e.clientX;
    py = e.clientY;
    if (touches.size > 1) {
      let d = dist();
      zoom = clamp((zoom * d) / (pinch || 1), 0.6, 2.7);
      pinch = d;
    } else if (models.has(drag)) {
      const v = models.get(drag)!.at;
      v.add(
        new V(dx, -dy, 0)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar((camera.top * 2) / el.clientHeight / zoom),
      );
      v.y = clamp(v.y, 0.35, 3.35);
      v.x = clamp(v.x, -3.4, 3.4);
      v.z = clamp(v.z, -3.4, 3.4);
    } else {
      theta -= dx * 0.01;
      tilt = clamp(tilt + dy * 0.008, -0.3, 1.56);
    }
    dirty = true;
  };
  el.onpointerup = el.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    const b = models.get(drag);
    if (b && Math.hypot(px - sx, py - sy) > 5)
      move({ ...b.s, x: b.at.x, y: b.at.y, z: b.at.z });
    else if (Math.hypot(px - sx, py - sy) <= 5) pick(drag);
    drag = -1;
    dirty = true;
  };
  function view(mode: string, instant = false) {
    spin = mode === "Rotate" && !!context && !reduce;
    const from = { theta, tilt, zoom };
    const to = { ...from };
    if (mode === "+" || mode === "-") {
      to.zoom = clamp(
        (tween?.to.zoom ?? zoom) + (mode === "+" ? 0.2 : -0.2),
        0.6,
        2.7,
      );
    } else if (spin) {
      orbitStart = performance.now() + 820;
      to.tilt = dressed ? presentationTilt : 0.62;
      to.zoom = dressed ? 1 : 1.11;
    } else {
      const goal =
        mode === "Side" ? Math.PI / 2 : mode === "Detail" ? -0.21 : 0;
      to.theta =
        theta + Math.atan2(Math.sin(goal - theta), Math.cos(goal - theta));
      to.tilt =
        mode === "Top"
          ? 1.56
          : mode === "Front"
            ? 0.12
            : mode === "Detail"
              ? 0.77
              : mode === "Finish" || dressed
                ? presentationTilt
                : 0.595;
      to.zoom = mode === "Detail" ? 1.78 : 1;
    }
    if (instant || reduce || !context) {
      tween = undefined;
      ({ theta, tilt, zoom } = to);
    } else tween = { from, to, start: performance.now() };
    dirty = true;
  }
  function capture(multi = true) {
    const wasSpinning = spin,
      previousTween = tween;
    const old = [theta, tilt, zoom];
    const out = [];
    for (const mode of multi ? ["Full", "Top", "Side"] : ["current"]) {
      if (multi) view(mode, true);
      draw(performance.now(), true);
      const buf = document.createElement("canvas"),
        scale = Math.min(
          1,
          (multi ? 500 : 1440) / Math.max(el.width, el.height),
        );
      buf.width = el.width * scale;
      buf.height = el.height * scale;
      const ctx = buf.getContext("2d")!;
      ctx.fillStyle = "#f7f1e7";
      ctx.fillRect(0, 0, buf.width, buf.height);
      if (fabrics.room.naturalWidth && !multi) {
        const w = buf.width,
          h = buf.height;
        ctx.drawImage(fabrics.room, 0, -h * 0.31, w, h * 1.31);
        for (const s of shadows) {
          const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
          shadow.addColorStop(0, s.color);
          shadow.addColorStop(1, "#49311e00");
          ctx.save();
          ctx.translate(s.x * w, h * s.y);
          ctx.scale(s.rx * w, s.ry * h);
          ctx.fillStyle = shadow;
          ctx.fillRect(-1, -1, 2, 2);
          ctx.restore();
        }
      }
      ctx.drawImage(el, 0, 0, buf.width, buf.height);
      out.push(buf.toDataURL("image/jpeg", 0.86));
    }
    [theta, tilt, zoom] = old;
    spin = wasSpinning;
    tween = previousTween;
    dirty = true;
    return out;
  }
  return {
    lite: !context,
    update,
    launch,
    view,
    capture,
    highlight: (id: number) => {
      selected = id;
      dirty = true;
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      dispose(scene);
      fabrics.dispose();
      lens?.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
