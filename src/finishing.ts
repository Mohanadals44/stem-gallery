import * as T from "three";
import { Surfaces, radial, tint, bloomAxis, V } from "./botany";
import type { Design } from "./ui";
const { sin, cos, PI, abs, max, min, pow } = Math;
const turn = PI * 2,
  waist = -0.54;
const C = (hex: string) => new T.Color(hex);
const mix = T.MathUtils.lerp;

export const papers: Record<string, string> = {
  Kraft: "#c09261",
  Ivory: "#fffdf7",
  Blush: "#f0b4b7",
  Black: "#27252a",
  Layered: "#e6a599",
  Translucent: "#f7ede2",
  Fabric: "#d6c3aa",
};

// Low-contrast fibres follow the UVs of each individual sheet or length of cloth.
function material(surface: string, opacity = 1) {
  const satin = surface === "Satin",
    silk = surface === "Silk",
    velvet = surface === "Velvet";
  const textile = surface === "Fabric" || velvet || silk || satin;
  const glaze = surface === "glaze" || surface === "glass";
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: glaze
      ? 0.21
      : satin
        ? 0.32
        : silk
          ? 0.41
          : velvet
            ? 0.93
            : surface === "foil"
              ? 0.35
              : 0.78,
    metalness: surface === "foil" ? 0.36 : 0,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  });
  mat.customProgramCacheKey = () => surface;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 weave;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nweave=uv;",
      );
    shader.fragmentShader =
      "varying vec2 weave;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
   float facing=clamp(abs(dot(normal,geometryViewDir)),0.,1.);
   float edge=pow(1.-facing,2.6);
   vec3 reflected=reflect(-geometryViewDir,normal);
   float windowLight=pow(max(0.,dot(reflected,normalize(vec3(-.73,.56,.43)))),6.);
   float grain=fract(52.982*fract(dot(floor(weave*vec2(389.,513.)),vec2(.06711,.005837))))-.5;
   ${
     glaze
       ? `
    outgoingLight+=vec3(1.,.93,.82)*(.22*windowLight+.27*edge);
    ${surface === "glass" ? "diffuseColor.a=clamp(.19+edge*.69+windowLight*.4,.17,.94);" : ""}
   `
       : `
    outgoingLight+=diffuseColor.rgb*(.103+edge*.086);
    // Reflected window light along rolled edges of light paper.
    float foldLight=pow(max(0.,dot(normal,normalize(vec3(-.38,.24,.89)))),4.);
    outgoingLight+=.39*foldLight*diffuseColor.rgb*vec3(1.,.99,.966);
    float sweep=dot(normal,normalize(vec3(-.14,-.74,.75)));
    float fold=exp(-15.*pow(abs(sweep-.91),2.));
    outgoingLight+=diffuseColor.rgb*(.31*fold+ .10*windowLight)*smoothstep(.02,.73,weave.y);
    outgoingLight*=1.+grain*${surface === "Kraft" || surface === "Fabric" ? "0.14" : "0.031"};
    ${
      textile
        ? `
      float thread=sin(weave.x*251.)*(1.-smoothstep(.004,.03,fwidth(weave.x)));
      outgoingLight*=1.+thread*.042;
      outgoingLight+=mix(diffuseColor.rgb,vec3(1.),.45)*(${velvet ? "edge*.56" : satin ? "edge*.25+windowLight*.43" : silk ? "edge*.35+windowLight*.21" : "edge*.08"});
    `
        : ""
    }
   `
   }
   #include <opaque_fragment>`,
      );
  };
  return mat;
}

function add(
  group: T.Group,
  g: Surfaces,
  surface: string,
  part: string,
  delay = 0,
  opacity = 1,
) {
  const mesh = new T.Mesh(g.geometry(), material(surface, opacity));
  mesh.userData = { part, delay };
  mesh.castShadow = opacity === 1;
  mesh.receiveShadow = true;
  mesh.material.shadowSide = T.DoubleSide;
  group.add(mesh);
  return mesh;
}

// Paper is pinched at the tie. A continuous undersheet keeps the stems inside
// while independent offset sheets form the high back and crossed front lapels.
type Bloom = {
  s: Design["stems"][number];
  goal: T.Vector3;
  head: T.Mesh;
  leaves: T.Mesh;
};

// Measure the lower silhouette of the open blooms in angular sectors. Reduce
// the paper slope below low petals and feather this change into adjacent folds.
function clearance(blooms: Bloom[], width: number) {
  const count = 64,
    limits = new Float32Array(count).fill(1);
  const axis = new V(0, 1, 0),
    q = new T.Quaternion(),
    spin = new T.Quaternion(),
    p = new V();
  for (const { s, goal, head, leaves } of blooms) {
    const foliage = s.kind === 4;
    const mesh = foliage ? leaves : head;
    const positions = mesh.geometry.attributes.position;
    if (foliage)
      q.setFromUnitVectors(
        axis,
        goal
          .clone()
          .setY(goal.y - waist)
          .normalize(),
      );
    else
      q.setFromUnitVectors(axis, bloomAxis(s, goal)).multiply(
        spin.setFromAxisAngle(axis, s.uid * 0.27),
      );
    for (let i = 0; i < positions.count; i += 4) {
      p.fromBufferAttribute(positions, i);
      if (foliage) p.multiplyScalar(0.9);
      else p.multiply(mesh.scale);
      p.applyQuaternion(q).add(goal);
      const dist = Math.sqrt(p.x * p.x + p.z * p.z);
      if (dist < 0.45) continue;
      const slope = width * (0.4 + (0.051 * p.z) / dist) * 0.861;
      const limit = ((p.y - waist - 0.06) * slope) / (dist - 0.23);
      if (limit >= 1) continue;
      const index =
        (Math.round((Math.atan2(p.x, p.z) * count) / turn) + count) % count;
      limits[index] = min(limits[index], max(0.39, limit));
    }
  }
  const fit = limits.map((_, i) => {
    let f = 1;
    for (let j = -10; j <= 10; j++)
      f = min(
        f,
        limits[(i + j + count) % count] +
          0.61 * T.MathUtils.smoothstep(abs(j), 1, 10),
      );
    return f;
  });
  return (a: number) => {
    const index = (a / turn + 4) * count;
    const left = Math.floor(index);
    return mix(fit[left % count], fit[(left + 1) % count], index - left);
  };
}

// Each sheet spans a sector around the binding. Bend the upper edge over a
// rounded fold, maintaining its own length as the tip turns back down.
function wrap(group: T.Group, kind: string, radius: number, blooms: Bloom[]) {
  const cloth = kind === "Fabric",
    clear = kind === "Translucent",
    layered = kind === "Layered";
  const outer = C(papers[kind] || papers.Ivory);
  const reverse =
    kind === "Ivory"
      ? C("#dcbfa2")
      : kind === "Black"
        ? C("#655348")
        : kind === "Kraft"
          ? C("#dfba90")
          : C("#ffefdf");
  const width = min(
    4.48,
    max(1.54, radius + 0.171 - 0.25 * max(0, radius - 2.83)),
  );
  const fit = clearance(blooms, width);
  const sleeve = new Surfaces();
  // The paper below the hand tie keeps its broad planes and a pressed, folded
  // bottom rather than spreading into a circular pleated skirt.
  for (let j = 0; j < 3; j++)
    sleeve.add(45, 35, (u, t) => {
      const a = ((j - 1) * turn) / 3 + (u - 0.5) * 2.72 + 0.35 * t + 0.15;
      const cuff = 0.35 + 0.556 * t ** 0.87 + 0.047 * sin(t * 2.94);
      const crease =
        abs(sin(3.1 * a + t * 0.5)) * 0.114 +
        0.043 * sin(6 * a + 0.6 * t) +
        0.02 * sin(12 * a + t);
      const corner = min(
        1.14,
        1 / Math.pow(abs(sin(a)) ** 4 + abs(cos(a)) ** 4, 0.25),
      );
      const hem =
        1.76 +
        0.03 * sin(3 * a) +
        0.031 * cos(5 * a) -
        0.114 * u ** 6 -
        0.054 * j;
      const lift = max(0, t - 0.908);
      const r =
        (cuff + (0.03 * j + crease - 0.089) * t) * corner -
        lift * lift * 5.2 +
        0.065 * (1 - u) ** 3;
      const c = outer
        .clone()
        .multiplyScalar(0.81 + 0.24 * t + 0.084 * cos(9 * a + 2 * t));
      return [sin(a) * r - 0.1 * t, waist + 0.066 - hem * t, r * cos(a), c];
    });
  // An inner layer fills gaps beneath the stem cluster.
  sleeve.add(20, 128, (t, u) => {
    const a = u * turn;
    const h = (1.62 - 0.36 * cos(a)) * t;
    const r = 0.296 + (width * 0.78 - 0.23) * t ** 0.82;
    return [
      r * sin(a),
      waist + fit(a) * h,
      r * cos(a),
      outer
        .clone()
        .lerp(reverse, 0.46)
        .multiplyScalar(0.66 + 0.11 * t),
    ];
  });
  add(group, sleeve, kind, "sleeve", 0, clear ? 0.34 : 1);
  // Shape the free edge of each full sheet in 3D. The final few points
  // double back to form a turned lip at the corner facing the viewer.
  const sheets: number[][][] = [
    [
      [-3, 2.24, -0.91],
      [-2.46, 2.98, -1.91],
      [-0.82, 3.02, -2.73],
      [0.63, 2.86, -2.89],
      [2.72, 2.92, -2.13],
      [2.96, 2.28, -0.83],
    ],
    [
      [-3.11, 2.55, 0.91],
      [-3.27, 2.68, -0.46],
      [-2.82, 2.7, -1.88],
      [-1.78, 3.18, -2.62],
      [-0.99, 3.16, -2.55],
      [0.87, 2.35, -2.53],
    ],
    [
      [-0.78, 2.53, -2.48],
      [0.73, 2.86, -2.79],
      [2.03, 2.94, -2.15],
      [2.91, 2.61, -1.6],
      [2.87, 2.33, -0.57],
      [2.89, 1.99, 1.11],
    ],
    [
      [-1.38, 2.84, -2.37],
      [-2.7, 3.01, -1.89],
      [-3.02, 3.14, -1.47],
      [-3.09, 2.97, -0.82],
      [-3.31, 2.93, -0.69],
      [-3.25, 2.52, 0.63],
      [-2.52, 1.88, 1.99],
      [-1.08, 1.56, 2.43],
    ],
    [
      [1.06, 2.28, -2.64],
      [2.78, 2.78, -1.91],
      [3.23, 2.59, -0.58],
      [3.62, 2.42, -0.44],
      [3.59, 1.86, 1.45],
      [3.14, 1.57, 2.14],
      [1.49, 1.29, 2.57],
      [0.56, 1.1, 2.69],
    ],
    [
      [3.03, 2.18, -0.57],
      [3.29, 2.14, 0.27],
      [3.54, 2.06, 1.82],
      [2.35, 1.68, 2.66],
      [1.06, 1.34, 2.88],
      [-0.14, 1.32, 2.81],
      [-0.64, 1.29, 2.7],
      [-0.87, 1.26, 2.59],
    ],
    [
      [-2.76, 2.94, -1.48],
      [-3.13, 2.95, -0.72],
      [-3.22, 2.67, 0.51],
      [-3.42, 2.46, 0.97],
      [-3.16, 2.15, 1.61],
      [-2.59, 2.39, 2.39],
      [-1.6, 2.21, 3.17],
      [-0.32, 2.02, 3.46],
      [0.34, 1.95, 3.59],
      [0.63, 1.76, 3.69],
      [0.69, 1.53, 3.53],
      [0.52, 1.39, 3.27],
    ],
  ];
  if (layered)
    sheets.splice(
      3,
      0,
      [
        [-2.98, 3.24, -1.34],
        [-3.41, 2.42, 0.22],
        [-2.96, 2.26, 1.46],
        [-0.21, 1.62, 2.75],
      ],
      [
        [3.13, 2.77, -1.86],
        [3.08, 2.46, -0.06],
        [3.43, 2.14, 1.14],
        [0.61, 1.71, 2.74],
      ],
    );
  for (const [i, edge] of sheets.entries()) {
    const sheet = new Surfaces(),
      front = i >= sheets.length - 2,
      under = i === sheets.length - 2;
    const centerline = new T.CatmullRomCurve3(
      edge.map(([x, y, z]) => new V(x, y, z)),
      false,
      "catmullrom",
      0.37,
    );
    const paper = outer
      .clone()
      .lerp(
        reverse,
        i === 1
          ? 0.91
          : i === 2
            ? 0.18
            : i === 0
              ? 0.29
              : layered && i % 2
                ? 0.51
                : 0,
      );
    const cross = width / 2.88;
    const detail = 72;
    const lip = Array.from({ length: detail + 1 }, (_, index) => {
      const v = centerline.getPoint(index / detail);
      const a = Math.atan2(v.x, v.z);
      // The broader the arrangement, the wider the sweep of the upper paper.
      v.x *= cross;
      v.z *= cross;
      v.y =
        waist +
        (v.y - waist) *
          mix(
            1,
            fit(a),
            mix(0.222, 0.48, T.MathUtils.smoothstep(width, 3, 3.36)),
          );
      return v;
    });
    sheet.add(detail, 40, (u, t) => {
      const v = lip[Math.round(u * detail)];
      const a = Math.atan2(v.x, v.z),
        phase = 4.1 * i;
      const bend = sin(PI * t);
      const edgeTurn = front ? u ** 5 : 0;
      const seam =
        0.054 * abs(sin(6 * u + 0.4 * t + phase)) + 0.025 * cos(8 * u + phase);
      const gather = sin(15 * u + phase + 1.2 * t) * 0.045 * (1 - t);
      const soft = cloth ? 0.098 * sin(18 * u + 0.8 * t) : 0;
      const bow =
        0.163 +
        seam +
        gather +
        soft +
        (front ? (under ? 0.038 : 0.395) : 0.052);
      const start = 0.285 + 0.012 * i;
      const r = (1 - t) * start + bend * bow;
      const x =
        v.x * t +
        sin(a) * r +
        0.165 * bend * cos(a) * sin(phase + 3 * u) -
        (front && !under ? 0.28 * bend : 0);
      const z =
        v.z * t +
        cos(a) * r +
        0.086 * bend * sin(a * 2) +
        0.025 * sin(a * 5) * t;
      const y =
        mix(waist, v.y, t) +
        0.058 * sin(4 * u + phase) * sin(PI * t) -
        bend * (front ? (under ? -0.016 : 0.23) : 0.112) -
        0.04 * edgeTurn;
      const c = paper
        .clone()
        .multiplyScalar(
          0.78 +
            0.26 * t +
            0.095 * cos(7 * u + phase) -
            0.14 * abs(sin(PI * 2 * u + phase)) +
            0.251 * t ** 6 -
            (under ? 0.11 : 0),
        );
      if ((u === 0 || u === 1 || t === 1) && kind === "Black")
        c.lerp(C("#d7ae77"), 0.42);
      return [x, y, z, c];
    });
    const mesh = add(
      group,
      sheet,
      kind,
      "panel",
      80 + 49 * i,
      clear ? 0.29 : 1,
    );
    mesh.userData.side = i % 2 ? -1 : 1;
    mesh.renderOrder = i + 1;
  }
}

// Silk drops under its own weight in a loose side knot and two hanging loops.
function silkBow(group: T.Group, d: Design, r: number) {
  const silk = C(tint(d.color));
  const belt = new Surfaces(),
    knot = new Surfaces(),
    loops = new Surfaces(),
    tails = new Surfaces();
  const shade = (x: number, t: number) =>
    silk
      .clone()
      .multiplyScalar(0.96 + 0.064 * cos(4 * x + 3 * t) - 0.09 * abs(x) ** 6)
      .lerp(C("#fff8ec"), abs(x) > 0.96 ? 0.18 : 0);
  belt.add(12, 90, (u, t) => {
    const a = t * turn + PI * 0.5,
      x = 2 * u - 1;
    return radial(
      r + 0.147 + 0.112 * abs(x) + 0.014 * cos(7 * a + x),
      a,
      waist + 0.118 * x + 0.031 * sin(3 * a),
      shade(x, t),
    );
  });
  for (const sign of [-1, 1]) {
    loops.add(24, 60, (u, t) => {
      const x = 2 * u - 1,
        f = sin(t * PI),
        arc = sin(t * turn),
        w = 0.178 + 0.126 * f;
      const angle = t * PI + sign * 0.31;
      const dx =
        sign * ((sign < 0 ? 0.615 : 0.58) * f + 0.132 * arc) +
        x * w * cos(angle);
      const dy =
        -(sign === 1 ? 0.793 : 0.61) * f + 0.231 * arc + 0.113 * x * sin(angle);
      const dz =
        r +
        0.52 +
        f * 0.47 -
        0.21 * arc +
        w * x * sin(angle) +
        0.045 * sin(x * 5 + t * 2);
      return [dx, waist + dy, dz, shade(x, t)];
    });
    tails.add(20, 46, (u, t) => {
      const x = 2 * u - 1,
        twist = 0.76 * sin(5.2 * t + sign) + 0.25 * sign;
      const len = sign < 0 ? 1.62 : 1.491;
      const w = 0.196 + 0.095 * sin(t * 2);
      const px =
        sign * (0.055 + 0.237 * t + 0.112 * sin(t * 5.7)) +
        0.09 * t * t +
        x * w * cos(twist);
      const py = waist - t * len - 0.103 * t ** 5 * x + 0.054 * sin(4 * t + x);
      const pz =
        r +
        0.57 +
        t * 0.31 +
        0.136 * sin(5 * t + sign * 0.3) +
        x * w * sin(twist) +
        0.02 * sin(4 * x + 5 * t);
      return [px, py, pz, shade(x, t)];
    });
  }
  knot.add(24, 32, (u, t) => {
    const a = turn * t,
      x = u * 2 - 1,
      h = 0.163 + 0.025 * cos(6 * x + a);
    return [
      0.174 * x + 0.062 * sin(a),
      waist + h * cos(a) + 0.038 * x,
      r + 0.55 + h * sin(a),
      shade(x, t),
    ];
  });
  add(group, belt, "Silk", "tie");
  for (const [data, name, delay] of [
    [tails, "tails", 195],
    [loops, "loops", 280],
    [knot, "knot", 160],
  ] as const) {
    const m = add(group, data, "Silk", name, delay);
    m.rotation.y = -0.366;
  }
}

function container(group: T.Group, d: Design, radius: number, box: boolean) {
  const g = new Surfaces(),
    metal = new Surfaces();
  const glass = !box && d.extras.includes(11);
  const color = C(glass ? "#c8dfdc" : papers[d.wrap] || "#f3e7d8");
  const base = box ? -1.45 : -2.2,
    top = box ? 1.57 : 0.55;
  const gold = C("#d9af6c");
  const r = box ? radius * 0.82 : 0.715;
  const profile = (t: number, a: number) =>
    box
      ? r
      : glass
        ? 0.77 + 0.035 * cos(32 * a) - 0.18 * t + 0.11 * sin(PI * t)
        : 0.69 +
          0.382 * sin(t * PI * 1.455) -
          0.016 * cos(32 * a) * sin(PI * t) +
          0.078 * pow(t, 12);
  g.add(48, 192, (t, u) => {
    const a = u * turn;
    const rad = profile(t, a);
    const flute = glass
      ? 0.06 * sin(a * 32)
      : box
        ? 0.012 * sin(a * 92)
        : -0.048 * cos(a * 32);
    return radial(
      rad,
      a,
      mix(base, top, t),
      color
        .clone()
        .multiplyScalar(0.91 + flute + 0.075 * t - 0.18 * pow(1 - t, 8)),
    );
  });
  g.add(2, 144, (t, u) =>
    radial(t * profile(0, u * turn), u * turn, base, color),
  );
  const bead = (
    surface: Surfaces,
    y: number,
    rad: number,
    w: number,
    dye: T.Color,
  ) => {
    surface.add(10, 160, (u, t) =>
      radial(rad + w * cos(turn * u), turn * t, y + w * sin(turn * u), dye),
    );
  };
  bead(
    box ? metal : g,
    top,
    profile(1, 0),
    box ? 0.026 : 0.037,
    box ? gold : color,
  );
  if (box) {
    bead(metal, base + 0.105, r, 0.014, gold);
    bead(metal, base + 0.164, r, 0.006, gold);
    bead(metal, top - 0.09, r, 0.007, gold);
    // A bed of leaves at the opening conceals the cut stems.
    for (let i = 0; i < 32; i++)
      g.add(6, 10, (u, t) => {
        const a = i * 2.4;
        const x = 2 * u - 1;
        return radial(
          r * (0.12 + 0.85 * t),
          a,
          top -
            0.15 +
            0.105 * sin(t * PI) +
            0.1 * cos(i * 7) * t +
            0.068 * abs(x),
          C(i % 3 ? "#50633b" : "#62754d").multiplyScalar(0.6 + 0.54 * t),
          r * 0.215 * x * sin(t * PI),
        );
      });
  } else {
    bead(g, base + 0.035, profile(0, 0), 0.039, color);
    if (!glass) bead(metal, top - 0.04, profile(1, 0), 0.012, gold);
  }
  add(
    group,
    g,
    glass ? "glass" : box ? "box" : "glaze",
    "vessel",
    0,
    glass ? 0.4 : 1,
  );
  if (metal.pos.length) add(group, metal, "foil", "vessel");
  return profile(((box ? 0.19 : -0.94) - base) / (top - base), 0);
}

function cord(group: T.Group, r: number, dye: T.Color, plain: boolean) {
  const g = new Surfaces();
  for (let i = 0; i < 5; i++) {
    g.add(8, 96, (u, t) => {
      const a = t * turn;
      return radial(
        r + 0.019 * cos(u * turn) + 0.007 * cos(a * 3 + i),
        a,
        waist - 0.072 + i * 0.036 + 0.026 * sin(a + i) + 0.02 * sin(u * turn),
        dye.clone().multiplyScalar(0.86 + 0.14 * cos(35 * a + turn * u)),
      );
    });
  }
  for (let side of [-1, 1]) {
    const len = plain ? 0.39 : 0.89;
    g.add(8, 58, (u, t) => {
      const a = turn * u;
      return [
        side * (len * sin(t * PI) + 0.018 * cos(a)),
        waist +
          len * (0.22 * sin(t * turn) + 0.15 * sin(t * PI)) +
          0.018 * sin(a),
        r + 0.043 + 0.2 * sin(t * PI),
        dye,
      ];
    });
    g.add(8, 42, (u, t) => [
      side * (len * (0.41 * t + 0.09 * sin(4 * t)) + 0.016 * cos(turn * u)),
      waist - (len + 0.12 * side) * t,
      r + 0.04 + 0.016 * sin(turn * u) + t * 0.45,
      dye,
    ]);
  }
  add(group, g, "Twine", "tie", 120);
}

function bow(group: T.Group, d: Design, r: number, container: boolean) {
  const c = C(tint(d.color));
  const silk = d.ribbon === "Silk",
    velvet = d.ribbon === "Velvet";
  const w = silk ? 0.41 : velvet ? 0.35 : 0.31;
  const sash = new Surfaces(),
    loops = new Surfaces(),
    tails = new Surfaces(),
    knot = new Surfaces();
  const tintAt = (u: number, t: number, light: number) => {
    const seam = abs(u - 0.5) * 2;
    return c
      .clone()
      .multiplyScalar(
        light + 0.07 * cos(PI * 4 * u + 0.26 * sin(t * 7)) - 0.12 * seam ** 7,
      )
      .lerp(C("#fff0d9"), seam > 0.95 ? 0.12 : 0);
  };
  sash.add(16, 128, (u, t) => {
    const a = t * turn + PI * 0.5;
    const x = u - 0.5;
    const rad =
      r +
      (0.024 + 0.015 * cos(x * turn * 2 + a)) +
      (container ? 0.0 : 0.062 * abs(x) * 2);
    return radial(
      rad,
      a,
      waist + x * w * 0.97 + 0.033 * sin(2 * a),
      tintAt(u, t, 0.88),
    );
  });
  for (const s of [-1, 1]) {
    const reach = (silk ? 1.15 : 1.04) + 0.063 * s;
    // Both ends of a continuous strip feed back into the knot. The cloth turns
    // over at the outside of the loop, bringing its underside into view.
    loops.add(20, 64, (u, t) => {
      const a = PI * t,
        f = sin(a),
        x = 2 * u - 1;
      const half = w * (0.28 + 0.34 * f);
      const twist = 0.21 + s * 0.19 + 2.64 * t;
      const ripple = 0.038 * cos(PI * x * 1.5 + 2 * t) * (1 - 0.56 * f);
      const px = reach * f + 0.06 + 0.093 * x * f + 0.047 * sin(a * 2);
      const py =
        0.171 * f +
        0.246 * sin(a * 2) * f ** 0.36 +
        s * 0.051 * f +
        0.021 * sin(a * 3);
      const pz = 0.134 + 0.44 * f - 0.15 * sin(2 * a) + ripple;
      return [
        s * px,
        waist + py + x * half * cos(twist),
        r + pz + x * half * sin(twist),
        tintAt(u, t, 0.67 + 0.37 * f),
      ];
    });
    tails.add(22, 58, (u, t) => {
      const x = 2 * u - 1;
      const length =
        (container ? (r > 1.2 ? 1.33 : 0.9) : 1.47) +
        0.108 * s +
        (silk ? 0.15 : 0);
      const twist = (s === 1 ? 0.43 : -0.38) + sin(t * 5.4 + s) * 0.92;
      const half = w * (0.34 + 0.29 * sin(t * 2.1));
      const cut = velvet ? 0.107 * x : 0.19 * (0.68 - abs(x)) + 0.067 * s * x;
      const px =
        0.04 +
        (0.77 + 0.056 * s) * t +
        0.11 * sin(6 * t + 0.08) +
        x * half * cos(twist);
      const py = waist - t * length + t ** 7 * cut - 0.047 * x * cos(4 * t);
      const pz =
        r +
        0.17 +
        (container ? 0.113 : 0.435) * t +
        0.088 * sin(5 * t) +
        0.046 * sin(t * 7 + s) +
        half * x * sin(twist) +
        0.04 * cos(4 * x + t);
      return [
        s * px,
        py,
        pz,
        tintAt(u, t, 0.79 + 0.16 * sin(8 * t + s) + 0.14 * t),
      ];
    });
  }
  knot.add(20, 44, (u, t) => {
    const x = 2 * u - 1,
      a = turn * t;
    const rad = w * (0.49 + 0.06 * cos(x * 4) + 0.032 * cos(9 * x + a));
    return [
      x * w * 0.55 + 0.042 * sin(a),
      waist + rad * cos(a) + 0.034 * x,
      r + 0.17 + rad * sin(a),
      tintAt(u, t, 0.9),
    ];
  });
  add(group, sash, d.ribbon, "tie", 0);
  add(group, tails, d.ribbon, "tails", 245);
  add(group, loops, d.ribbon, "loops", 315);
  add(group, knot, d.ribbon, "knot", 195);
}

export function finishing(d: Design, radius: number, blooms: Bloom[]) {
  const result = new T.Group();
  const vase =
    d.style === "Vase Arrangement" ||
    d.extras.some((x) => x === 10 || x === 11);
  const box = !vase && d.style === "Flower Box";
  const wrapped = d.wrap !== "Bare";
  let size = wrapped ? 0.39 : 0.187;
  if (vase || box) size = container(result, d, radius, box);
  else if (wrapped) wrap(result, d.wrap, radius, blooms);
  if (d.ribbon === "None") {
    if (wrapped && !box && !vase && d.stems.length > 1)
      cord(result, size, C("#c4a27b"), true);
  } else if (d.ribbon === "Twine")
    cord(result, size, C(tint(d.color)).lerp(C("#b18558"), 0.52), false);
  else if (wrapped && !vase && !box && d.ribbon === "Silk")
    silkBow(result, d, size);
  else bow(result, d, size, box || vase);
  if (vase || box)
    for (const m of result.children)
      if (m.userData.part !== "vessel") {
        m.userData.offset = box ? 0.73 : -0.4;
      }
  return result;
}

export function animateFinish(group: T.Group, now: number, instant: boolean) {
  let moving = false;
  for (const child of group.children) {
    const mesh = child as T.Mesh;
    const { part, delay, start, offset = 0 } = mesh.userData;
    mesh.position.y = offset;
    const t = instant
      ? 1
      : T.MathUtils.clamp(
          (now - start - delay) / (part === "tie" ? 390 : 540),
          0,
          1,
        );
    moving ||= t < 1;
    mesh.visible = t > 0;
    const ease = T.MathUtils.smootherstep(t, 0, 1);
    if (part === "panel") {
      mesh.rotation.y = mesh.userData.side * (1 - ease) * 0.96;
      mesh.scale.y = 0.22 + 0.78 * ease;
      mesh.position.y = waist * (1 - mesh.scale.y);
    } else if (part === "loops" || part === "tails" || part === "knot") {
      const f = ease + 0.052 * sin(3 * PI * t) * sin(PI * t);
      mesh.scale.set(max(0.001, f), max(0.001, f), 1);
      mesh.position.y = waist * (1 - f) + offset;
    } else if (part === "vessel") {
      mesh.scale.y = 0.035 + 0.965 * ease;
      mesh.position.y = -1.5 * (1 - mesh.scale.y);
    } else {
      const n = mesh.geometry.index!.count;
      mesh.geometry.setDrawRange(0, Math.floor((ease * n) / 3) * 3);
    }
  }
  return moving;
}
