import * as T from "three";
import { palette, styles } from "./catalog.mjs";
import type { Stem, Design } from "./ui";
const { sin, cos, PI, sqrt, pow, abs, max } = Math,
  turn = PI * 2;
export const V = T.Vector3;
export const tint = (name: string) =>
  (palette as Record<string, string>)[name] || "#fdf5de";
const radii = [
  0.79, 0.475, 1.035, 0.565, 0.39, 0.94, 0.32, 0.816, 0.928, 0.39, 0.46,
];
const C = (s: string) => new T.Color(s);
const cl = (v: number) => Math.min(1, Math.max(0, v));

type Vertex = [number, number, number, T.Color];
export function radial(
  r: number,
  angle: number,
  y: number,
  color: T.Color,
  offset = 0,
): Vertex {
  return [
    r * cos(angle) - offset * sin(angle),
    y,
    r * sin(angle) + offset * cos(angle),
    color,
  ];
}
// A single indexed mesh per flower. Each petal keeps its own grain direction.
export class Surfaces {
  pos: number[] = [];
  colors: number[] = [];
  triangles: number[] = [];
  uv: number[] = [];
  add(cols: number, rows: number, fn: (u: number, t: number) => Vertex) {
    const start = this.pos.length / 3;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, c] = fn(i / cols, j / rows);
        this.pos.push(x, y, z);
        this.colors.push(c.r, c.g, c.b);
        this.uv.push(i / cols, j / rows);
        if (i && j) {
          const n = start + j * (cols + 1) + i;
          this.triangles.push(
            n - cols - 2,
            n - cols - 1,
            n,
            n,
            n - 1,
            n - cols - 2,
          );
        }
      }
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    return g;
  }
}
function randomStream(uid: number) {
  let z = (Math.abs(uid) % 2147483000) + 151;
  return () => {
    z = (z * 48271) % 2147483647;
    return z / 2147483647;
  };
}
type Rand = () => number;
const pigments: Record<string, string[]> = {
  Blush: ["#d43538", "#ffa097", "#ffe9de"],
  Ivory: ["#b6a348", "#fff7d7", "#fffef6"],
  Lilac: ["#6a2672", "#bd80c9", "#f3d5ff"],
  Red: ["#480118", "#bd052e", "#fc3050"],
  Peach: ["#c35336", "#ff9d74", "#ffe1c6"],
  Gold: ["#a44507", "#ffb207", "#ffde41"],
  Sage: ["#426341", "#aec497", "#e4edd0"],
};
function dye(name: string) {
  const [throat, mid, lip] = (pigments[name] || pigments.Ivory).map(C);
  return (v: number, light: number) => {
    const f = cl(v);
    return (
      f < 0.56
        ? throat.clone().lerp(mid, f / 0.56)
        : mid.clone().lerp(lip, (f - 0.56) / 0.44)
    ).multiplyScalar(light);
  };
}
type Dye = ReturnType<typeof dye>;
// Fine lengthwise striations and soft transmitted light at the paper-thin rims.
function petalMaterial() {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.76,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 blade;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nblade = uv;",
      );
    shader.fragmentShader =
      "varying vec2 blade;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 float vein=blade.x + .006*sin(blade.x*18.0+blade.y*4.0);
 float detail=1.-smoothstep(.008,.065,fwidth(vein));
 float striae=sin(vein*138.)*.025+sin(vein*282.+blade.y*2.)*.017+sin(vein*35.)*.027;
 diffuseColor.rgb *= 1.0+striae*detail;
 `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 float rim=smoothstep(.72,1.,blade.y);
 float glowing=.198+.185*rim+.113*pow(1.-abs(dot(normal,geometryViewDir)),3.);
 // Thin petal rims transmit warm light even in partial shade.
 float transmitted=pow(max(0.,-dot(normal,directionalLights[0].direction)),1.4);
 outgoingLight+=diffuseColor.rgb*(glowing*vec3(1.,.94,.93)+transmitted*vec3(.41,.27,.19)*(.42+.58*rim));
 #include <opaque_fragment>`,
        );
  };
  return mat;
}
// A high, tightly furled center opens into broad guard petals with rolled lips.
function rose(
  g: Surfaces,
  rand: Rand,
  d: Dye,
  low: boolean,
  spread = 1,
  miniature = false,
) {
  const openness = (0.76 + 0.27 * rand()) * spread;
  let start = rand() * turn;
  const rings = [3, 3, 4, 5, 5, 5];
  const radii = [0.067, 0.145, 0.246, 0.378, 0.55, 0.724];
  for (let ring = 0; ring < rings.length; ring++) {
    const n = rings[ring],
      f = ring / 5;
    start += 2.399 + rand() * 0.22;
    for (let i = 0; i < n; i++) {
      const angle = start + (turn * (i + rand() * 0.12)) / n,
        phase = rand() * turn;
      const tip = (0.77 - 0.22 * f * f) * (0.93 + 0.13 * rand()),
        r = radii[ring] * openness * (0.96 + 0.085 * rand());
      const wrap = (1.43 - 0.53 * f) * (0.93 + 0.13 * rand()),
        curl = 0.015 + f * 0.117;
      const tint = 0.86 + rand() * 0.15;
      g.add(
        miniature ? 9 : low ? 17 : 34,
        miniature ? 7 : low ? 11 : 19,
        (u, t) => {
          const a = u * 2 - 1,
            edge = t ** 5,
            side = a * a;
          const arc =
            angle +
            a * wrap * (0.55 + 0.5 * sin(t * 2.14)) +
            0.61 * t +
            0.07 * sin(PI * t + phase);
          // One side is tucked underneath its neighbor, the opposite edge flares back.
          const roll = edge * (0.5 + 0.5 * cos(a * 3.9 + phase));
          const ripple =
            0.017 * sin(a * 6.3 + phase + 0.7 * t) +
            0.008 * cos(a * 14 + phase);
          const rad =
            r * (0.075 + 0.925 * sin(t * (2.54 - 0.78 * f))) +
            t * (a * 0.085 - 0.034 * side) * (0.16 + f) +
            curl * roll -
            0.066 * f * a ** 6 * t ** 3 +
            f * t * ripple;
          const height =
            tip * (1 - (1 - t) ** 1.24) -
            (0.11 + 0.06 * f) * side * t ** 2 -
            0.06 * a ** 6 * t ** 3 -
            0.075 * f * roll +
            0.033 * t * sin(a * 4 + phase) +
            0.008 * sin(12 * a + phase) * edge +
            0.009 * cos(7 * a + phase) * t * t;
          const depth =
            0.085 +
            0.334 * t +
            0.376 * f +
            0.15 * edge +
            0.04 * sin(a * 7 + phase);
          return radial(
            rad,
            arc,
            height,
            d(
              depth,
              tint * (0.54 + 0.605 * t ** 1.12 - 0.082 * side + 0.16 * edge),
            ),
          );
        },
      );
    }
  }
}
// Ruffled double peony. Outer bowls surround shorter, irregular folded petals.
function peony(g: Surfaces, rand: Rand, d: Dye, low: boolean) {
  const openness = 0.94 + 0.105 * rand();
  const rings = [6, 8, 9, 11, 13, 14];
  let rotation = rand() * turn;
  for (let j = 0; j < rings.length; j++) {
    rotation += 2.38;
    const f = j / 5,
      n = rings[j];
    for (let i = 0; i < n; i++) {
      const phase = rand() * turn,
        angle = rotation + (turn * (i + 0.22 * rand())) / n;
      const radius = (1.01 - 0.748 * f) * openness * (0.92 + 0.16 * rand());
      const arc =
        (j === 0 ? 0.78 : j === 1 ? 0.67 : 0.52 + 0.13 * f) *
        (0.84 + 0.31 * rand());
      const height = (0.528 + 0.286 * sin(f * 2.78)) * (0.9 + 0.21 * rand());
      const shade = 0.88 + 0.17 * rand(),
        lean = 0.217 * (rand() - 0.5);
      g.add(low ? 18 : 48, low ? 10 : 17, (u, t) => {
        const a = u * 2 - 1,
          edge = t ** 4,
          wide = sin(t * 2.06);
        const wave =
          0.021 * sin(a * 7 + phase + t) +
          0.013 * sin(a * 14 + phase) +
          0.005 * sin(a * 22 + phase);
        const fold =
          t ** 2 * (wave + 0.044 * sin(a * 4 + phase)) * (0.96 + f * 1.07);
        const r =
          radius * (0.06 + 0.94 * sin((1.994 + 0.31 * f) * t)) +
          fold +
          0.055 * a * t;
        const y =
          height * (1 - (1 - t) ** 1.19) -
          (0.15 * a * a + 0.068 * a ** 6) * t ** 2 +
          0.052 * sin(phase + 4 * a) * t * t +
          (wave + 0.006 * sin(a * 25)) * edge * (0.55 + 0.38 * f) +
          lean * a * t;
        const theta = angle + a * arc * (0.55 + 0.47 * wide) + lean * t;
        return radial(
          r,
          theta,
          y,
          d(
            0.32 +
              0.34 * t +
              0.24 * edge -
              0.255 * f +
              0.065 * sin(a * 6 + phase),
            shade * (0.45 + 0.57 * t + 0.11 * edge + fold * 0.95),
          ),
        );
      });
    }
  }
}
function tulip(g: Surfaces, rand: Rand, d: Dye, low: boolean) {
  const opening = 0.7 + rand() * 0.29;
  for (let i = 0; i < 6; i++) {
    const outer = i % 2 === 0,
      angle = (i * PI) / 3 + rand() * 0.075,
      phase = rand() * turn;
    const tip = 0.97 + rand() * 0.115 - (outer ? 0.055 : 0);
    g.add(low ? 14 : 28, low ? 11 : 21, (u, t) => {
      const a = 2 * u - 1;
      const r =
        (outer ? 0.464 : 0.397) * (0.12 + 0.88 * sin(2.48 * t)) +
        t ** 5 * (opening - 0.72) * 0.34 +
        0.008 * t * sin(9 * a + phase);
      const y =
        tip * t -
        t ** 4 * (0.17 * a * a + 0.061 * a ** 6) +
        0.016 * sin(a * 5 + phase) * t ** 3;
      const c = d(
        0.28 + 0.31 * t + 0.25 * t ** 4 + 0.13 * a * a + 0.045 * sin(a * 9),
        0.62 + 0.47 * t,
      );
      return radial(
        r,
        angle + a * (0.84 + 0.16 * sin(PI * t)) + 0.08 * t,
        y,
        c,
      );
    });
  }
  for (let i = 0; i < 6; i++)
    g.add(6, 5, (u, t) =>
      radial(
        0.1 + 0.018 * cos(turn * u),
        (i * PI) / 3,
        0.51 * t,
        C(t > 0.75 ? "#642f1a" : "#dbae50"),
        0.023 * sin(turn * u),
      ),
    );
}
function rays(g: Surfaces, rand: Rand, d: Dye, sun: boolean, low: boolean) {
  const n = sun ? 38 : 24,
    base = sun ? 0.3 : 0.115;
  for (let i = 0; i < n; i++) {
    const a = (i * turn) / n + 0.037 * rand(),
      phase = rand() * turn;
    const length = (sun ? 0.68 : 0.485) * (0.88 + 0.19 * rand()),
      width = (sun ? 0.126 : 0.087) * (0.9 + 0.22 * rand());
    const lift = (i % 2 ? 0.12 : 0.026) + rand() * 0.15;
    g.add(low ? 6 : 10, low ? 8 : 14, (u, t) => {
      const x = 2 * u - 1,
        tip = t ** 5;
      const bell = pow(sin(t * 3.125), sun ? 0.7 : 0.49);
      const w = width * x * bell;
      const r = base + t * length - 0.017 * x * x * tip;
      const arc = a + 0.073 * sin(2.2 * t + phase);
      const y =
        0.074 +
        0.093 * sin(PI * t) +
        lift * t -
        0.1 * t * t +
        0.046 * x * x * bell +
        0.031 * x * sin(t * 4 + phase) * t +
        0.013 * cos(x * 7) * bell;
      return radial(
        r,
        arc,
        y,
        d(0.28 + 0.61 * t + 0.12 * x * x, 0.72 + 0.34 * t - 0.1 * cos(x * 7)),
        w,
      );
    });
  }
}
function center(g: Surfaces, rand: Rand, k: number, low: boolean) {
  const sun = k === 5,
    peony = k === 2;
  const radius = sun ? 0.377 : peony ? 0.206 : 0.161,
    height = peony ? 0.575 : sun ? 0.237 : 0.218;
  const n = sun ? (low ? 185 : 430) : low ? 76 : 164;
  const color = sun
    ? ["#35180b", "#643114", "#aa5316"]
    : ["#c06005", "#ffae0d", "#ffdb44"];
  g.add(28, 7, (u, t) =>
    radial(
      radius * sin(t * 1.65),
      turn * u,
      height - 0.14 * t * t,
      C(color[0]),
    ),
  );
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996,
      f = sqrt(i / n),
      r = f * radius;
    const y = height - 0.095 * f * f + 0.02 * rand();
    const size = (sun ? 0.0175 : 0.012) * (0.8 + rand() * 0.52);
    const hue = C(color[sun && f < 0.86 ? i % 2 : i % 3 ? 1 : 2]);
    g.add(low ? 4 : 5, 4, (u, t) => {
      const w = size * (t < 0.6 ? 0.42 : sin((t - 0.51) * 6.3));
      return radial(
        r * (0.93 + 0.12 * t) + w * cos(turn * u),
        a,
        y + (peony ? 0.24 : 0.064) * (t - 0.58) + 0.048,
        hue.clone().multiplyScalar(0.46 + 0.69 * t),
        w * sin(turn * u),
      );
    });
  }
}
// Repeated forks with a small panicle of open flowers and buds at each tip.
function gypsophila(g: Surfaces, rand: Rand, d: Dye, low: boolean) {
  const green = C("#768448"),
    olive = C("#94a265");
  const node = (r: number, a: number, y: number) =>
    new V(r * cos(a), y, r * sin(a));
  function rosette(base: T.Vector3, size: number, heading: number) {
    const normal = node(0.31 + 0.57 * rand(), heading, 1).normalize();
    const across = new V(1, 0, 0).cross(normal).normalize();
    const side = across.clone().cross(normal);
    const bud = rand() < 0.24;
    const count = bud ? 4 : 5;
    for (let i = 0; i < count; i++) {
      const a = 2.39996 * i;
      const reach =
        size * (0.86 + 0.3 * rand()) * (bud ? 0.34 : i > 4 ? 0.72 : 1);
      const lift = size * (bud ? 1.03 : i > 4 ? 0.84 : 0.53);
      g.add(low ? 3 : 5, low ? 3 : 4, (u, t) => {
        const edge = u * 2 - 1;
        const r = reach * sin(t * 1.64);
        const w = reach * 0.79 * edge * sqrt(sin(t * 2.94));
        const p = base
          .clone()
          .addScaledVector(across, r * cos(a) - w * sin(a))
          .addScaledVector(side, r * sin(a) + w * cos(a))
          .addScaledVector(normal, lift * t + size * 0.18 * edge * edge * t);
        const c = d(0.61 + 0.39 * t, 0.76 + 0.46 * t);
        return [p.x, p.y, p.z, c];
      });
    }
    g.add(6, 4, (u, t) => {
      const p = base.clone().addScaledVector(normal, (t - 0.35) * size);
      const w = sin(PI * t) * size * 0.37;
      p.addScaledVector(side, w * sin(turn * u)).addScaledVector(
        across,
        w * cos(turn * u),
      );
      return [p.x, p.y, p.z, t < 0.65 ? olive : C("#bb9943")];
    });
  }
  const root = new V(0, -0.85, 0);
  twig(g, root, new V(), 0.013, green);
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4 + rand() * 0.3;
    const start = new V(0, i * 0.095 - 0.78, 0);
    const radius = 0.65 - 0.054 * i + rand() * 0.16;
    const hub = node(radius * 0.65, angle, rand() * 0.31 - 0.22 + i * 0.057);
    twig(g, start, hub, 0.0095, green);
    for (let j = 0; j < 3; j++) {
      const a = angle + (j - 1) * 0.48;
      const branch = hub
        .clone()
        .add(node(0.14 + rand() * 0.18, a, 0.07 + rand() * 0.21));
      twig(g, hub, branch, 0.0056, olive);
      for (let m = 0; m < 2; m++) {
        const tip = branch
          .clone()
          .add(
            node(
              0.065 + 0.075 * rand(),
              a + (m - 0.5) * 2.72,
              0.055 + rand() * 0.095,
            ),
          );
        twig(g, branch, tip, 0.0045, green);
        rosette(tip, 0.056 + 0.038 * rand(), a + m);
      }
    }
  }
}

// Build a small spray from a single branched stem. Rotate each blossom in its
// own coordinates before it joins the stem mesh so its grain follows the petals.
function place(
  g: Surfaces,
  start: number,
  p: T.Vector3,
  axis: T.Vector3,
  scale: number,
) {
  const q = new T.Quaternion().setFromUnitVectors(
    new V(0, 1, 0),
    axis.normalize(),
  );
  const v = new V();
  for (let i = start; i < g.pos.length; i += 3) {
    v.fromArray(g.pos, i)
      .multiplyScalar(scale)
      .applyQuaternion(q)
      .add(p)
      .toArray(g.pos, i);
  }
}
function sprayRose(g: Surfaces, rand: Rand, d: Dye, low: boolean) {
  const olive = C("#647936");
  const foot = new V(0, -0.56, 0);
  for (let j = 0; j < 4; j++) {
    const a = j * 2.4 + 0.43 * rand(),
      r = j === 0 ? 0.06 : 0.477 + 0.08 * rand();
    const p = new V(
      r * cos(a),
      j === 0 ? 0.222 : -0.06 + 0.11 * rand(),
      r * sin(a),
    );
    const dir = new V(
      p.x * 1.35 + 0.21 * sin(a),
      1,
      p.z * 1.49 + 0.22 * cos(a),
    ).normalize();
    twig(g, foot, p, 0.014, olive);
    const start = g.pos.length;
    const bud = j === 3 && rand() < 0.72;
    rose(g, rand, d, true, bud ? 0.67 : 0.88 + rand() * 0.28, low);
    for (let l = 0; l < 5; l++)
      g.add(4, 6, (u, t) =>
        radial(
          0.09 + t * (bud ? 0.3 : 0.47),
          (l * turn) / 5,
          -0.1 + t * 0.55,
          olive,
          0.16 * (u * 2 - 1) * sin(PI * t),
        ),
      );
    place(g, start, p, dir, j === 0 ? 0.616 : 0.45 + rand() * 0.15);
  }
}
function hydrangea(g: Surfaces, rand: Rand, color: string, low: boolean) {
  const [core, petal] = (
    color === "Ivory"
      ? ["#b0ba54", "#ffffdf"]
      : color === "Blush"
        ? ["#cb8391", "#ffd4d1"]
        : pigments[color]
  ).map(C);
  const leaf = C("#768047");
  const n = low ? 44 : 59;
  // The outer florets turn to the side of the dome, the inside ones face up.
  for (let j = 0; j < n; j++) {
    const angle = j * 2.39996 + 0.18 * rand();
    const y = 1 - (1.42 * (j + 0.55)) / n;
    const r = sqrt(1 - y * y),
      dir = new V(r * cos(angle), y, r * sin(angle));
    const base = dir.clone().multiplyScalar(0.737 + rand() * 0.142);
    base.y = 0.21 + base.y * 0.79;
    const normal = dir
      .clone()
      .add(new V(0.4 * rand() - 0.2, 0.23, 0.43 * rand() - 0.22));
    const hue = petal.clone().lerp(core, rand() * 0.25);
    twig(g, new V(0, -0.26, 0), base, 0.009, leaf);
    const start = g.pos.length;
    const size = (0.19 + 0.119 * rand()) * (low ? 1.15 : 1);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.571 + angle + 0.31 * rand(),
        lift = 0.16 + 0.29 * rand(),
        curl = 0.18 + rand() * 0.29;
      const len = size * (0.92 + rand() * 0.17);
      g.add(low ? 4 : 7, low ? 5 : 8, (u, t) => {
        const x = 2 * u - 1;
        const w = len * 0.826 * pow(sin(3.133 * t), 0.477) * x;
        const h =
          len *
          (lift * t +
            0.207 * sin(t * PI) +
            x * x * 0.12 * sin(t * 2.52) -
            curl * t ** 4 +
            0.16 * x * t +
            0.062 * sin(5 * x + a) * t * t);
        const col = core
          .clone()
          .lerp(hue, cl(t * 2.5 + 0.26))
          .multiplyScalar(0.59 + 0.54 * t);
        return radial(len * (0.06 + t) - abs(w) * 0.044, a, h, col, w);
      });
    }
    g.add(6, 4, (u, t) =>
      radial(
        0.024 * sin(t * PI),
        turn * u,
        0.069 * t,
        C(t > 0.76 ? "#fffad0" : "#9aa045"),
      ),
    );
    place(g, start, base, normal, 1);
  }
}
function snapdragon(g: Surfaces, rand: Rand, d: Dye, low: boolean) {
  const stem = C("#648029"),
    lime = C("#becf62");
  const root = new V(0, -0.42, 0),
    end = new V(0.101, 1.76, -0.085);
  twig(g, root, end, 0.031, stem);
  for (let i = 0; i < 26; i++) {
    const h = i / 26,
      a = i * 2.4 + 0.3 * rand(),
      bud = h > 0.62;
    const origin = root.clone().lerp(end, 0.1 + 0.89 * h);
    const base = origin
      .clone()
      .add(
        new V((0.134 - 0.09 * h) * cos(a), 0.014, (0.134 - 0.09 * h) * sin(a)),
      );
    const dir = new V(cos(a) * (1.1 - h), 0.51 + h, sin(a) * (1.1 - h));
    twig(g, origin, base, 0.018, stem);
    const start = g.pos.length;
    if (bud) {
      const size = 0.167 - 0.113 * h;
      g.add(10, 9, (u, t) => {
        const c = stem
          .clone()
          .lerp(lime, 0.67 * t + 0.17 * sin(u * 19))
          .lerp(C("#fbfad9"), cl((0.83 - h) * 4 * t));
        return radial(
          size * pow(sin(t * 3.14), 0.693) * (1 + 0.084 * sin(5 * turn * u)),
          turn * u,
          t * size * 3.13,
          c,
        );
      });
    } else {
      const l = 0.42 + 0.09 * rand() - 0.17 * h;
      for (let k = 0; k < 5; k++) {
        const angle = (k * turn) / 5,
          width = 0.155 + 0.03 * rand();
        g.add(low ? 5 : 9, low ? 7 : 11, (u, t) => {
          const x = u * 2 - 1;
          const lip = t ** 4;
          const radius =
            l *
            (0.08 +
              0.32 * sin(t * 2.43) +
              0.29 * lip +
              0.053 * sin(6 * x + angle) * lip);
          const c = lime
            .clone()
            .lerp(d(0.74 + 0.23 * t, 0.975), cl(t * 1.46 + 0.33 * h));
          return radial(
            radius,
            angle,
            l * (t + 0.21 * sin(PI * t) - 0.145 * x * x * t * t) +
              0.061 * cos(angle) * t,
            c,
            width * x * pow(sin(3 * t), 0.56),
          );
        });
      }
    }
    place(g, start, base, dir, 1);
  }
}
function astilbe(g: Surfaces, rand: Rand, d: Dye, low: boolean) {
  const stalk = C("#bc917b"),
    tip = new V(0.16, 1.85, 0);
  const start = new V(0, -0.44, 0);
  twig(g, start, tip, 0.016, stalk);
  for (let j = 0; j < 29; j++) {
    const t = j / 29,
      a = j * 2.4,
      l = (1 - t) ** 0.7 * 0.49 + 0.07;
    const root = start.clone().lerp(tip, 0.065 + t * 0.94);
    const end = root
      .clone()
      .add(new V(cos(a) * l, 0.24 + 0.24 * (1 - t), sin(a) * l));
    twig(g, root, end, 0.006, stalk);
    for (let k = 0; k < 8; k++) {
      const base = root.clone().lerp(end, (k + 0.85) / 8);
      const b = a + k * 2.44,
        reach = 0.154 + 0.092 * rand();
      const p = base
        .clone()
        .add(new V(reach * cos(b), 0.068 + rand() * 0.12, reach * sin(b)));
      twig(g, base, p, 0.0037, d(0.57, 0.88));
      const color = d(0.566 + rand() * 0.214, 1.26);
      for (let m = 0; m < (low ? 6 : 12); m++) {
        const phi = turn * rand(),
          w = 0.012 + 0.011 * rand(),
          z = 0.096 + 0.068 * rand(),
          f = 0.113 * rand();
        g.add(1, 2, (u, v) => {
          const dx = (u - 0.5) * w * (1 - v * 0.65);
          return [
            p.x + cos(phi) * v * z + dx,
            p.y + v * f + sin(phi) * dx,
            p.z + sin(phi) * v * z + dx,
            color,
          ];
        });
      }
    }
  }
}

export function flower(s: Stem, low = false) {
  const g = new Surfaces(),
    rand = randomStream(s.uid * 353 + 43),
    d = dye(s.color);
  switch (s.kind) {
    case 7:
      sprayRose(g, rand, d, low);
      break;
    case 8:
      hydrangea(g, rand, s.color, low);
      break;
    case 9:
      snapdragon(g, rand, d, low);
      break;
    case 10:
      astilbe(g, rand, d, low);
      break;
    case 6:
      gypsophila(g, rand, d, low);
      break;
    case 0:
      rose(g, rand, d, low);
      break;
    case 1:
      tulip(g, rand, d, low);
      break;
    case 2:
      peony(g, rand, d, low);
      center(g, rand, 2, low);
      break;
    case 3:
    case 5:
      rays(g, rand, d, s.kind === 5, low);
      center(g, rand, s.kind, low);
      break;
  }
  if (s.kind !== 4 && s.kind < 6) {
    const flat = s.kind === 3 || s.kind === 5;
    const green = C("#46652c");
    g.add(20, 6, (u, t) =>
      radial(
        0.04 + (flat ? 0.19 : 0.105) * sin(1.42 * t),
        turn * u,
        -0.19 + 0.215 * t,
        green,
      ),
    );
    for (let j = 0; j < 6; j++) {
      const a = (j * turn) / 6;
      g.add(6, 8, (u, t) =>
        radial(
          0.04 + t * (s.kind === 5 ? 0.45 : 0.31),
          a,
          -0.13 + t * (flat ? 0.14 : 0.28) - 0.04 * sin(PI * t),
          green,
          0.094 * (2 * u - 1) * sin(t * PI),
        ),
      );
    }
  }
  // Broad guard leaves sit just beneath the clusters, hiding the cut branch ends.
  if (s.kind === 7 || s.kind === 8) {
    for (let j = 0; j < 5; j++) {
      const a = (j * turn) / 5 + 0.3 * sin(s.uid);
      blade(
        g,
        new V(0, -0.32, 0),
        a,
        0.81 + 0.21 * rand(),
        0.265,
        0.074 + 0.25 * rand(),
        rand() - 0.5,
        s.kind,
        0.82,
        low,
      );
    }
  }
  const geometry = g.geometry();
  // Cup the petals toward the flower axis while the calyx stays on the stem.
  // Recompute normals so the highlights move with the unfolding surfaces.
  if (s.kind !== 4 && s.kind < 6) {
    const bud = geometry.clone();
    const pos = bud.getAttribute("position");
    const ray = s.kind === 3 || s.kind === 5;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const bend = ray
        ? max(0, r - (s.kind === 5 ? 0.35 : 0.14))
        : max(0, r - 0.08) * cl(y * 5);
      const pinch = ray ? 0.33 : s.kind === 1 ? 0.42 : 0.57;
      const scale = 1 - (pinch * bend) / max(0.001, r);
      pos.setXYZ(i, x * scale, y + bend * (ray ? 0.72 : 0.39), z * scale);
    }
    bud.computeVertexNormals();
    geometry.morphAttributes.position = [pos as T.BufferAttribute];
    geometry.morphAttributes.normal = [
      bud.getAttribute("normal") as T.BufferAttribute,
    ];
  }
  const head = new T.Mesh(geometry, petalMaterial());
  head.scale.setScalar((s.kind === 0 ? 0.819 : 1) * (0.936 + rand() * 0.137));
  return head;
}
// The central rib, lateral veins and blade all use the same curved surface.
function blade(
  g: Surfaces,
  origin: T.Vector3,
  angle: number,
  length: number,
  width: number,
  rise: number,
  roll: number,
  kind: number,
  shade: number,
  low: boolean,
  leafDye?: Dye,
) {
  const sage = kind === 4,
    tulip = kind === 1;
  const stem =
    leafDye?.(0.34, 0.52) ??
    C(sage ? "#475c4e" : tulip ? "#3e662a" : "#183c22");
  const tip =
    leafDye?.(0.81, 0.91) ??
    C(sage ? "#96a992" : tulip ? "#7d9c3e" : "#497136");
  const rib = leafDye?.(0.92, 1) ?? C(sage ? "#b4ba95" : "#94a867");
  const cols = low ? 6 : 12,
    rows = low ? 10 : 22;
  const phase = angle * 5;
  g.add(cols, rows, (u, t) => {
    const x = 2 * u - 1;
    const serrated = !sage && !tulip && Math.round(t * rows) % 2 === 0;
    const profile = pow(
      sin(0.003 + t * 3.135),
      sage ? 0.55 : tulip ? 0.76 : 0.88,
    );
    const w = width * x * profile * (serrated ? 0.934 : 1) * (1 - 0.3 * t);
    const bend = 0.09 * length * sin(t * PI + phase) * t;
    const a = angle + 0.12 * sin(t * PI + phase);
    const r = t * length;
    const y =
      rise * t +
      length * (0.22 * sin(t * PI) - 0.065 * t) +
      w * (roll + 0.27 * sin(t * 3.6)) +
      0.33 * abs(w);
    const vein = pow(0.5 + 0.5 * cos(47 * t - 7 * abs(x)), 9) * 0.14;
    const c = stem
      .clone()
      .lerp(tip, cl(0.14 + 0.61 * t + 0.14 * sin(phase) + vein + 0.18 * abs(x)))
      .multiplyScalar(shade);
    if (abs(x) < 0.02) c.lerp(rib, 0.44);
    const offset = w + bend;
    return [
      origin.x + r * cos(a) - offset * sin(a),
      origin.y + y,
      origin.z + r * sin(a) + offset * cos(a),
      c,
    ];
  });
}
function twig(
  g: Surfaces,
  from: T.Vector3,
  to: T.Vector3,
  r: number,
  c: T.Color,
) {
  const dir = to.clone().sub(from).normalize();
  const right = new V(1, 0, 0).cross(dir).normalize();
  const side = dir.clone().cross(right);
  g.add(6, 1, (u, t) => {
    const p = from.clone().lerp(to, t);
    const w = r * (1 - 0.32 * t);
    p.addScaledVector(right, w * cos(u * turn)).addScaledVector(
      side,
      w * sin(u * turn),
    );
    return [p.x, p.y, p.z, c];
  });
}
export function foliage(s: Stem, low = false) {
  const g = new Surfaces(),
    rand = randomStream(s.uid * 149 + 51),
    k = s.kind;
  if (k === 4) {
    const leafDye = s.color === "Sage" ? undefined : dye(s.color);
    // Paired eucalyptus leaves dwindle in size towards the tip, on branching stems.
    for (let arm = 0; arm < 3; arm++) {
      const root = new V(0, -1.5 + 0.29 * arm, 0),
        angle = rand() + arm * 2.39;
      const a = arm === 0 ? 0 : 0.46 + rand() * 0.14;
      const end = new V(
        a * cos(angle),
        arm === 0 ? 0.51 : -0.13 + rand() * 0.22,
        a * sin(angle),
      );
      const n = arm === 0 ? 7 : 4;
      twig(g, root, end, 0.021, C("#795e3e"));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.47) / n,
          h = root.clone().lerp(end, t);
        const yaw = angle + 1.17 * j + 0.31 * rand();
        for (let side = 0; side < 2; side++) {
          const size =
            (0.93 + 0.19 * rand()) *
            (1 - 0.56 * t * t) *
            (arm === 0 ? 1.15 : 0.93);
          blade(
            g,
            h,
            yaw + PI * side,
            0.57 * size,
            0.275 * size,
            size * (0.057 + rand() * 0.23),
            rand() - 0.5,
            k,
            0.9 + rand() * 0.23,
            low,
            leafDye,
          );
        }
      }
    }
  } else {
    const rot = rand() * turn;
    const count = k === 6 || k === 10 ? 0 : k === 1 ? 3 : k === 3 ? 4 : 5;
    for (let i = 0; i < count; i++) {
      const angle = rot + i * 2.4;
      const origin = new V(0, -1.74 + (1.25 * i) / count, 0);
      const l = 0.72 + 0.31 * rand();
      if (k === 0 || k === 2) {
        const h = origin
          .clone()
          .add(new V(0.31 * cos(angle), 0.16, 0.31 * sin(angle)));
        twig(g, origin, h, 0.016, C("#536c35"));
        for (const side of [-1, 0, 1]) {
          blade(
            g,
            h,
            angle + side * 1.1,
            (side ? 0.54 : 0.72) * l,
            0.225 * l,
            (0.12 + 0.34 * rand()) * l,
            rand() - 0.5,
            k,
            0.84 + 0.32 * rand(),
            low,
          );
        }
      } else {
        blade(
          g,
          origin,
          angle,
          k === 1 ? 0.57 * l : l,
          k === 1 ? 0.23 : k === 3 ? 0.125 : 0.31,
          k === 1 ? 1.41 : 0.31 + 0.21 * rand(),
          rand() - 0.46,
          k,
          0.9 + 0.2 * rand(),
          low,
        );
      }
    }
  }
  return new T.Mesh(
    g.geometry(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.56,
    }),
  );
}
// Place bloom centers, accounting for different depths from calyx to face.
// A stem that was dragged keeps its position in the saved design.
export function layout(d: Design) {
  const style = styles.indexOf(d.style);
  const spread = [1, 1.1, 1.03, 1, 1.23, 1.16, 0.97, 1.08, 1, 1.04, 1][style];
  // Seat primary blooms before distributing the secondary clusters and spires.
  const weight = (k: number) => (k === 8 ? 0.657 : k >= 9 ? 0.365 : radii[k]);
  const ordered = [...d.stems].sort(
    (a, b) =>
      Number(b.x != null) - Number(a.x != null) ||
      weight(b.kind) - weight(a.kind),
  );
  const n = ordered.length,
    flowers = ordered.filter(
      (s) => s.kind !== 4 && s.kind !== 6 && s.kind < 9,
    ).length;
  let sprays = 0,
    spires = 0,
    clusters = 0;
  const dense = flowers > 6;
  const packing = dense ? 0.907 : 0.98;
  const arranged: { s: Stem; v: T.Vector3; r: number }[] = [];
  const crown = style === 10 ? 0.032 : style === 6 ? 0.215 : 0.148;
  for (let [i, s] of ordered.entries()) {
    const r = radii[s.kind],
      branch = s.kind === 4 && flowers > 0;
    if (s.x != null) {
      arranged.push({ s, v: new V(s.x, s.y, s.z), r });
      continue;
    }
    const spray = s.kind === 6 || s.kind >= 9;
    const tall = s.kind >= 9;
    const phase = tall
      ? ([3.57, 4.41, 5.36, 3.01, 6.18][spires++] ?? i * 2.4)
      : s.kind === 8
        ? ([3.11, 0.18, 4.72][clusters++] ?? i * 2.4)
        : spray
          ? ([2.9, 0.24, 1.68, 4.16, 5.42][sprays++] ?? i * 2.4)
          : branch
            ? ((i - flowers) % 2 === 0 ? -0.32 : PI + 0.18) +
              Math.floor((i - flowers) / 2) * 1.59
            : ([0, 0.835, 2.44, 1.55, 5.57, 3.56][i] ?? i * 2.4);
    let best = Infinity,
      v = new V();
    // Test a fan of sites for each distance, with denser sampling near the core.
    for (let j = 0; j <= (i ? 32 : 0); j++) {
      const dist = j * 0.148;
      if (dist * 0.25 > best) break;
      for (let step = 0; step < (j ? 32 : 1); step++) {
        const a = phase + (step * turn) / 32;
        const x = cos(a) * dist,
          z = sin(a) * dist;
        let y = 2.54 - crown * dist ** 2 - 0.09 * z;
        if ([1, 4, 5].includes(style)) y += sin(i * 3.7) * 0.31;
        if (style === 7) y += x * 0.32;
        if (style === 3) y -= max(z, 0) * 0.66;
        if (s.kind === 1) y += 0.1;
        if (s.kind === 3) y += 0.21;
        if (s.kind === 6) y += 0.128;
        if (tall) y = 1.93 + sin(i * 3.28) * 0.18;
        if (s.kind === 8) y += 0.22;
        if (dense) y = max(y, style === 3 ? 1.18 : 1.52);
        if (s.kind === 4) y = 2.31 + sin(i * 4) * 0.29;
        y = max(1.12, y);
        const p = new V(x, y, z);
        const edge = spray
          ? max(0, (tall ? 0.49 : 0.42) * sqrt(flowers) - dist)
          : branch
            ? max(0, 1.24 + 0.31 * sqrt(flowers) - dist)
            : 0;
        const preferred = 1 - cos(a - phase);
        let score =
          0.25 * dist +
          edge * edge * 3 +
          preferred *
            (tall
              ? 1.84
              : s.kind === 8
                ? 0.76
                : spray
                  ? 0.83
                  : branch
                    ? 0.92
                    : i < 6
                      ? 0.43
                      : 0.043);
        for (const b of arranged) {
          const narrow = spray && b.s.kind !== s.kind;
          const gap =
            (b.r + r) *
              (narrow ? (tall ? 0.74 : 0.648) : branch ? 1 : packing) -
            p.distanceTo(b.v);
          if (gap > 0) score += gap * gap * 9;
          // Avoid hiding a small flower completely behind its neighbor.
          const dx = p.x - b.v.x,
            dy = (p.y - b.v.y) * 0.83 - (p.z - b.v.z) * 0.56;
          const cover =
            (b.r + r) * (branch ? 0.75 : 0.68) - sqrt(dx * dx + dy * dy);
          if (cover > 0) score += cover * cover * (i < 7 ? 1.75 : 0.21);
          if (score > best) break;
        }
        if (score < best) {
          best = score;
          v = p;
        }
      }
    }
    arranged.push({ s, v, r });
  }
  const center = arranged
    .reduce((sum, b) => sum.add(b.v), new V())
    .divideScalar(n || 1);
  if (ordered[0]?.x != null) center.setScalar(0);
  // Tuck the outer row in as the hand tie grows, leaving a margin for paper.
  const footprint = arranged.reduce(
    (maxR, b) => max(maxR, Math.hypot(b.v.x - center.x, b.v.z - center.z)),
    0,
  );
  const fan = Math.min(
    spread,
    (0.78 + 0.602 * sqrt(max(6, flowers))) / max(0.001, footprint),
  );
  for (const { v, s } of arranged) {
    if (s.x != null) continue;
    v.x = (v.x - center.x) * fan;
    v.z = (v.z - center.z) * fan;
    // Move the base of the head down its own axis so taller cups stay in scale.
    const axis = bloomAxis(s, v);
    v.addScaledVector(
      axis,
      -[0.47, 0.54, 0.51, 0.15, 0.08, 0.15, 0.24, 0.23, 0.2, 0.21, 0.28][
        s.kind
      ],
    );
  }
  return arranged;
}
export function bloomAxis(s: Stem, p: T.Vector3) {
  if (s.kind >= 9)
    return new V(
      0.41 * p.x + 0.15 * sin(s.uid),
      1.73,
      0.39 * p.z + 0.09 * cos(s.uid),
    ).normalize();
  const lift = s.kind === 1 ? 1.63 : s.kind === 5 || s.kind === 3 ? 0.96 : 1.12;
  const forward =
    s.kind === 2
      ? 0.608
      : s.kind === 3
        ? 0.42
        : s.kind === 0 || s.kind === 7
          ? 0.62
          : 0.28;
  return new V(
    p.x * 0.438 + (s.kind === 0 ? 0.279 : 0.13) * sin(s.uid),
    lift,
    p.z * 0.45 + 0.136 * cos(s.uid) + forward,
  ).normalize();
}
