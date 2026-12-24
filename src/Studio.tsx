import { useState, useRef, useEffect } from "react";
import {
  Plus,
  Minus,
  RotateCcw,
  Undo2,
  Redo2,
  Trash2,
  Heart,
  Share2,
  Download,
  ArrowLeft,
  ArrowRight,
  Flower2,
  Sparkles,
  SlidersHorizontal,
  X,
  CircleHelp,
  Move3d,
  Search,
  Check,
} from "lucide-react";
import {
  BotanicalSignature,
  useShop,
  item,
  type Design,
  type Stem,
  type Config,
} from "./ui";
import {
  brandName,
  money,
  price,
  stemImage,
  emptyDesign,
  recipe,
  styles,
  occasions,
} from "./catalog.mjs";
import { tint } from "./botany";
import { papers } from "./finishing";
import { createScene } from "./scene";
import { Extras } from "./Extras";
import "./studio.css";
let uid = Date.now();
const fresh = (kind: number, color: string): Stem => ({
  kind,
  color,
  uid: ++uid,
});
// An editable starter, constructed with the same stem coordinates saved by dragging.
function blushGarden(c: Config): Design | undefined {
  const points: [number, string, number, number, number][] = [
    [8, "Ivory", -1.68, 1.79, 0.04],
    [8, "Ivory", 1.78, 1.51, 0.44],
    [8, "Ivory", 0.16, 2.19, -1.21],
    [0, "Blush", -0.99, 1.9, 0.92],
    [0, "Blush", 0.09, 2.47, 0.24],
    [0, "Ivory", 0.64, 2.48, -0.63],
    [7, "Blush", -0.93, 2.66, -0.46],
    [7, "Blush", 0.07, 1.74, 1.51],
    [7, "Blush", 1.15, 2.16, -0.16],
    [7, "Blush", 0.64, 2.12, 0.99],
    [7, "Peach", -0.6, 2.36, 0.54],
    [9, "Ivory", -1.44, 2.11, -1.02],
    [9, "Ivory", 1.22, 2.13, -1.1],
    [9, "Ivory", 2.12, 1.53, 0.11],
    [10, "Blush", -1.9, 1.91, -0.92],
    [10, "Blush", -0.57, 2.02, -1.11],
    [6, "Ivory", -1.37, 2.33, -0.28],
    [6, "Ivory", -1.01, 1.61, 1.52],
    [6, "Ivory", 1.05, 1.66, 1.55],
    [6, "Ivory", 1.83, 2.21, 0.21],
  ];
  const stems = points.map(([kind, color, x, y, z], i) => ({
    kind,
    color,
    x,
    y,
    z,
    uid: 37481 + i,
  }));
  if (
    stems.some(
      (s) =>
        !c.flowers[s.kind]?.colors.includes(s.color) ||
        c.flowers[s.kind].stock < stems.filter((b) => b.kind === s.kind).length,
    )
  )
    return;
  return { ...emptyDesign(), stems };
}
function start(c: Config, param: string, arg: string, saved: Design[]): Design {
  try {
    if (param === "blush") {
      const sample = blushGarden(c);
      if (sample) return sample;
    }
    if (param === "saved" && saved[+arg]) return saved[+arg];
    if (param === "share") {
      const shared = JSON.parse(decodeURIComponent(atob(arg)));
      if (
        !Array.isArray(shared.extras) ||
        !Array.isArray(shared.tones) ||
        !styles.includes(shared.style) ||
        !Number.isFinite(shared.budget) ||
        !shared.stems.every(
          (s: Stem) =>
            Number.isInteger(s.uid) &&
            (s.x == null ||
              [s.x, s.y, s.z].every(
                (n) => Number.isFinite(n) && Math.abs(n!) <= 3.5,
              )),
        )
      )
        throw Error();
      if (
        shared.stems.length <= 36 &&
        shared.stems.every((s: Stem) =>
          c.flowers[s.kind].colors.includes(s.color),
        ) &&
        Number.isFinite(price(c, { design: shared }))
      )
        return shared;
    }
    if (param === "budget") return { ...emptyDesign(), budget: 50 };
    if (param && c.products[+param]?.recipe.length) {
      let d = recipe(c, +param, +arg || 0),
        l = JSON.parse(sessionStorage.getItem("transfer") || "{}");
      if (l.id === +param) {
        d.message = l.message;
        d.extras = l.extras;
        d.text = l.notes;
      }
      return d;
    }
  } catch {}
  const mix =
    param === "simple"
      ? [
          [2, 0],
          [0, 2],
          [0, 0],
          [3, 0],
          [1, 0],
          [1, 2],
          [4, 0],
          [4, 0],
          [6, 0],
          [6, 0],
          [6, 0],
        ]
      : [
          [0, 0],
          [0, 0],
          [0, 1],
        ];
  return {
    ...emptyDesign(),
    stems: mix.flatMap(([i, j], index, mix) =>
      c.flowers[i]?.stock >
      mix.slice(0, index).filter(([kind]) => kind === i).length
        ? [
            {
              uid: 12345 + index,
              kind: i,
              color: c.flowers[i].colors[j] || c.flowers[i].colors[0],
            },
          ]
        : [],
    ),
  };
}
const arrangeTabs = ["Flowers", "Budget"] as const;
type Panel = (typeof arrangeTabs)[number] | "Finish" | "Preview";
export default function Studio({ param, arg }: { param: string; arg: string }) {
  const { c, saved, save, notify, add, open } = useShop(),
    [d, set] = useState<Design>(() => start(c, param, arg, saved));
  const past = useRef<Design[]>([]),
    future = useRef<Design[]>([]),
    canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof createScene> | null>(null);
  const [lite, setLite] = useState(false),
    [failed, fallback] = useState(false),
    [selected, pick] = useState(-1),
    [replace, swap] = useState(false),
    [panel, tab] = useState<Panel>(() =>
      param === "budget"
        ? "Budget"
        : d.stems.length && (d.wrap !== "Bare" || d.ribbon !== "None")
          ? "Finish"
          : "Flowers",
    ),
    [q, search] = useState(""),
    [filters, filter] = useState<Record<string, string>>({}),
    [more, expand] = useState(false),
    [colors, color] = useState(c.flowers.map((f) => f.colors[0]));
  const preview = panel === "Preview",
    finishing = panel === "Finish" || preview,
    step = preview ? 2 : finishing ? 1 : 0,
    total = price(c, { design: d }),
    left = d.budget ? d.budget - total : Infinity;
  const counts = c.flowers.map((_, i) => d.stems.filter((s) => s.kind === i));
  function commit(change: Partial<Design>) {
    past.current = [...past.current.slice(-39), d];
    future.current = [];
    set({ ...d, ...change });
    pick(-1);
    swap(false);
  }
  function history(undo: boolean) {
    const from = undo ? past : future,
      to = undo ? future : past;
    if (from.current.length) {
      to.current.push(d);
      const restored = from.current.pop()!;
      if (finishing && !restored.stems.length) tab("Flowers");
      set(restored);
      pick(-1);
      swap(false);
    }
  }
  const latest = useRef({ d, commit, history });
  latest.current = { d, commit, history };
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        !(e.metaKey || e.ctrlKey) ||
        e.altKey ||
        e.key.toLowerCase() !== "z" ||
        e.defaultPrevented ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable ||
            e.target.matches("input, textarea, select")))
      )
        return;
      e.preventDefault();
      latest.current.history(!e.shiftKey);
    }
    if (preview) return;
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [preview]);
  useEffect(() => {
    // Warm the available swatches so even the first color change feels immediate.
    c.flowers.forEach((f, k) => {
      for (const shade of f.colors.slice(1)) {
        const photo = new Image();
        photo.fetchPriority = "low";
        photo.src = stemImage(k, shade);
      }
    });
  }, [c.flowers]);
  useEffect(() => {
    try {
      engine.current = createScene(
        canvas.current!,
        (id) => {
          pick(id);
          swap(false);
        },
        (s) =>
          latest.current.commit({
            stems: latest.current.d.stems.map((b) => (b.uid === s.uid ? s : b)),
          }),
      );
      setLite(engine.current.lite);
    } catch {
      fallback(true);
    }
    return () => engine.current?.destroy();
  }, []);
  // Keep the chosen finishes in the design and price while exposing the stems for editing.
  useEffect(() => {
    const visible = finishing ? d : { ...d, wrap: "Bare", ribbon: "None" };
    engine.current?.update(visible, !finishing);
  }, [d, finishing]);
  useEffect(() => engine.current?.highlight(selected), [selected]);
  useEffect(
    () =>
      engine.current?.view(preview ? "Rotate" : finishing ? "Finish" : "Full"),
    [preview, finishing],
  );
  function plus(
    k: number,
    el?: Element | null,
    drop?: { clientX: number; clientY: number },
  ) {
    let base = replace ? d.stems.filter((s) => s.uid !== selected) : d.stems;
    if (
      base.length >= 36 ||
      base.filter((s) => s.kind === k).length >= c.flowers[k].stock
    ) {
      notify("No more stems available for this arrangement.");
      return;
    }
    if (d.style === "Single Variety" && base.some((s) => s.kind !== k)) {
      notify("Choose a mixed style to add another variety.");
      return;
    }
    const stem = fresh(k, colors[k]);
    if (drop) engine.current?.launch(stem.uid, drop.clientX, drop.clientY);
    if (el && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const rect = el.getBoundingClientRect(),
        target = canvas.current!.getBoundingClientRect();
      const clone = document.createElement("img");
      clone.src = stemImage(k, stem.color);
      Object.assign(clone.style, {
        position: "fixed",
        top: rect.top + "px",
        left: rect.left + "px",
        width: rect.width + "px",
        borderRadius: "50%",
        pointerEvents: "none",
        boxShadow: "0 14px 23px #33221538",
        zIndex: "12",
      });
      document.body.append(clone);
      // Aim at the nearest edge of the canvas, regardless of panel placement.
      const endX = Math.max(
        target.left,
        Math.min(rect.left, target.right - rect.width),
      );
      const endY = Math.max(
        target.top,
        Math.min(rect.top, target.bottom - rect.height),
      );
      engine.current?.launch(
        stem.uid,
        endX + rect.width / 2,
        endY + rect.height / 2,
      );
      clone.animate(
        [
          { transform: "translateY(0)" },
          { transform: "translateY(-12px) scale(1.1)", offset: 0.45 },
          {
            transform: `translate(${endX - rect.left}px,${endY - rect.top}px) rotate(-12deg) scale(.7)`,
            opacity: 0,
          },
        ],
        { duration: 220, easing: "ease-in-out" },
      ).onfinish = () => clone.remove();
    }
    commit({ stems: [...base, stem] });
  }
  function finish(reset = false) {
    const list = reset ? [] : [...d.stems],
      budget = d.budget || (reset ? 50 : Math.max(55, total + 16));
    const match = (k: number) =>
      !d.tones.length ||
      k === 4 ||
      c.flowers[k].colors.some((v) => d.tones.includes(v));
    let kinds = c.rules[d.occasion] || c.rules.Default;
    if (d.tones.length)
      kinds = [...new Set([...kinds, ...c.flowers.map((_, i) => i)])].filter(
        match,
      );
    if (d.style === "Single Variety") kinds = [list[0]?.kind ?? kinds[0]];
    let cost = price(c, { design: { ...d, stems: list } }),
      i = 0;
    while (i < 110 && list.length < 36) {
      const k = kinds[i++ % kinds.length],
        f = c.flowers[k];
      if (
        !f ||
        cost + f.price > budget ||
        list.filter((s) => s.kind === k).length >= f.stock
      )
        continue;
      const suitable = d.tones.filter((v) => f.colors.includes(v));
      const tone = suitable.sort(
        (a, b) =>
          list.filter((s) => s.color === a).length -
          list.filter((s) => s.color === b).length,
      )[0];
      list.push(fresh(k, tone || colors[k]));
      cost += f.price;
    }
    if (list.length === (reset ? 0 : d.stems.length)) {
      notify("No matching stems fit. Try a higher budget or different colors.");
      return;
    }
    commit({ stems: list, ...(reset ? { budget } : {}) });
    tab("Flowers");
  }
  function style(style: string) {
    if (
      style === "Single Variety" &&
      new Set(d.stems.map((s) => s.kind)).size > 1
    ) {
      notify("Clear the bouquet or keep one variety first.");
      return;
    }
    commit({
      style,
      stems: d.stems.map(({ kind, color, uid }) => ({ kind, color, uid })),
    });
  }
  const stem = d.stems.find((s) => s.uid === selected),
    remove = (id: number) =>
      commit({
        stems: d.stems.filter((s) => s.uid !== id),
        ...(d.stems.length === 1 ? { wrap: "Bare", ribbon: "None" } : {}),
      });
  const fields = {
    role: ["Focal", "Supporting", "Filler", "Greenery"],
    color: ["Blush", "Red", "Ivory", "Peach", "Lilac", "Gold", "Sage"],
    size: ["Small", "Medium", "Large"],
    scent: ["Light", "Fragrant"],
    season: ["Spring", "Summer", "All year"],
    price: ["Under $4", "Under $6"],
    stock: ["In stock"],
    occasion: occasions,
  };
  const visible = c.flowers
    .map((f, k) => ({ f, k }))
    .filter(
      ({ f, k }) =>
        f.name.toLowerCase().includes(q.toLowerCase()) &&
        Object.entries(filters).every(
          ([key, v]) =>
            !v ||
            (key === "color"
              ? f.colors.includes(v)
              : key === "stock"
                ? counts[k].length < f.stock
                : key === "price"
                  ? f.price < Number(v.slice(-1))
                  : key === "occasion"
                    ? (c.rules[v] || c.rules.Default).includes(k)
                    : (f as any)[key] === v),
        ),
    );
  const choices = (field: "wrap" | "ribbon") => (
    <div className={"materialChoices " + field}>
      {Object.entries(c[field]).map(([key, n]) => (
        <button
          key={key}
          aria-pressed={d[field] === key}
          onClick={() => commit({ [field]: key })}
        >
          <i
            aria-hidden="true"
            className={"sample sample" + key}
            style={{
              backgroundColor:
                field === "wrap"
                  ? papers[key]
                  : key === "Twine"
                    ? "#bf996e"
                    : key === "None"
                      ? undefined
                      : tint(d.color),
            }}
          />
          <span>
            {key}
            {n ? <small>{" +" + money(n)}</small> : null}
          </span>
        </button>
      ))}
    </div>
  );
  const selectStyle = (
    <label>
      Arrangement style
      <select value={d.style} onChange={(e) => style(e.target.value)}>
        {styles.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </label>
  );
  const ready =
    !failed &&
    !!d.stems.length &&
    left >= 0 &&
    d.stems.length <= 36 &&
    counts.every((g, i) => g.length <= c.flowers[i].stock);
  function order() {
    const images = engine.current?.capture() || [];
    add({ ...item(-1), message: d.message, notes: d.text, design: d, images });
  }
  function download() {
    const a = document.createElement("a");
    a.href = engine.current!.capture(false)[0];
    a.download = brandName.replaceAll(" ", "-") + ".jpg";
    a.click();
  }
  async function share() {
    const url =
      location.href.split("#")[0] +
      "#studio/share/" +
      btoa(encodeURIComponent(JSON.stringify({ ...d, message: "", text: "" })));
    try {
      await navigator.clipboard.writeText(url);
      notify("Design link copied without personal notes.");
    } catch {
      prompt("Copy this design link", url);
    }
  }
  const actions = (
    <>
      <button
        aria-label="Save design"
        title="Save design"
        onClick={() => {
          save([
            d,
            ...saved.filter((x) => JSON.stringify(d) !== JSON.stringify(x)),
          ]);
          notify("Design saved to Favorites");
        }}
      >
        <Heart />
      </button>
      <button aria-label="Share design" title="Share" onClick={share}>
        <Share2 />
      </button>
      {!failed && (
        <button
          aria-label="Download preview"
          title="Download"
          onClick={download}
        >
          <Download />
        </button>
      )}
    </>
  );
  const summary = (
    <div className="summary">
      <div className="row summaryHeading">
        <h3>{preview ? "Your design" : "Your bouquet"}</h3>
        {!finishing && d.stems.length > 0 && (
          <button
            className="clearBouquet"
            onClick={() => {
              commit({ stems: [], wrap: "Bare", ribbon: "None" });
              tab("Flowers");
            }}
          >
            Clear bouquet
          </button>
        )}
      </div>
      {counts.map(
        (group, k) =>
          group.length > 0 && (
            <div key={k} className="stemline">
              <div className="stemPhotos" aria-hidden="true">
                {[...new Set(group.map((s) => s.color))]
                  .slice(0, 2)
                  .map((shade) => (
                    <img key={shade} src={stemImage(k, shade)} alt="" />
                  ))}
              </div>
              <div>
                {group.length} × {c.flowers[k].name}
                <span className="meta">
                  {[...new Set(group.map((s) => s.color))].join(", ")}
                </span>
              </div>
              <span>{money(group.length * c.flowers[k].price)}</span>
              {!finishing && (
                <button
                  aria-label={"Remove " + c.flowers[k].name}
                  onClick={() => remove(group.at(-1)!.uid)}
                >
                  <Minus size={15} />
                </button>
              )}
            </div>
          ),
      )}
      {!d.stems.length && <p>Select your first stem to begin.</p>}
      {d.wrap !== "Bare" && (
        <div className="stemline">
          {d.wrap} wrap
          <span>{money(c.wrap[d.wrap as keyof typeof c.wrap])}</span>
        </div>
      )}
      {d.ribbon !== "None" && (
        <div className="stemline">
          {d.color} {d.ribbon}
          <span>{money(c.ribbon[d.ribbon as keyof typeof c.ribbon])}</span>
        </div>
      )}
      {!!c.fee && (
        <div className="stemline">
          Arrangement fee<span>{money(c.fee)}</span>
        </div>
      )}
      {d.extras.map((i) => (
        <div className="stemline" key={i}>
          {c.products[i].name}
          <span>{money(c.products[i].price)}</span>
        </div>
      ))}
      {preview ? (
        <>
          <p>
            {d.style} · Approx. {Math.round(6 + Math.sqrt(d.stems.length) * 2)}″
            wide × 17″ tall
          </p>
          <p>
            Natural flowers vary in size and shade. This preview represents your
            finished design.
          </p>
          <div className="row">{actions}</div>
        </>
      ) : (
        !finishing && (
          <div className="advice">
            <b>
              <Sparkles size={16} /> Florist’s tip
            </b>
            <p>
              {!counts[4].length
                ? "A sprig of eucalyptus adds texture between blooms."
                : !counts[3].length
                  ? "Try white daisies for a delicate contrast."
                  : d.wrap === "Bare"
                    ? "Ivory wrapping will bring out the softer tones."
                    : d.ribbon === "None"
                      ? "Try a ribbon to hold the folds together."
                      : "Use the front and side views in Preview to see how the wrap frames your flowers."}
            </p>
            <button className="under" onClick={() => finish()}>
              Finish it for me
            </button>
          </div>
        )
      )}
    </div>
  );
  return (
    <section className={"studio " + (preview ? "preview" : "")}>
      <div className="studioTop row">
        <div className="inline studioHeading">
          <div>
            <BotanicalSignature />
            <h1>Floral Studio{lite ? " · Lite" : ""}</h1>
          </div>
          <button
            className="studioHelp"
            aria-label="How it works"
            title="How it works"
            onClick={() => open("guide")}
          >
            <CircleHelp />
            <span>How it works</span>
          </button>
        </div>
        <ol className="designSteps" aria-label="Bouquet design progress">
          {["Arrange", "Wrap", "Preview"].map((name, i) => (
            <li
              key={name}
              aria-current={step === i ? "step" : undefined}
              className={i < step ? "completed" : undefined}
            >
              <span>{i < step ? <Check aria-label="Completed" /> : i + 1}</span>
              {name}
            </li>
          ))}
        </ol>
        <div className="inline studioActions">
          {!preview && (
            <>
              <button
                aria-label="Undo"
                aria-keyshortcuts="Control+Z Meta+Z"
                title="Undo (⌘/Ctrl + Z)"
                disabled={!past.current.length}
                onClick={() => history(true)}
              >
                <Undo2 />
              </button>
              <button
                aria-label="Redo"
                aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
                title="Redo (⌘/Ctrl + Shift + Z)"
                disabled={!future.current.length}
                onClick={() => history(false)}
              >
                <Redo2 />
              </button>
            </>
          )}
          {actions}
        </div>
      </div>
      <div className="workspace">
        <div
          className="stage"
          onDragOver={(e) => {
            if (!finishing) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (finishing) return;
            let value = e.dataTransfer.getData("stem");
            if (value) plus(+value, null, e);
          }}
        >
          {!finishing && <div className="styleMenu">{selectStyle}</div>}
          <canvas
            ref={canvas}
            aria-label={
              finishing
                ? "Finished bouquet. Drag to rotate."
                : "Interactive bouquet. Drag a stem to arrange or drag the background to rotate."
            }
          />
          {failed && (
            <div className="lite">
              <h3>Stem list preview</h3>
              <p>
                3D requires WebGL. Please switch browsers to preview your
                design.
              </p>
              {counts.map(
                (g, i) =>
                  g.length > 0 && (
                    <div key={i} className="inline">
                      <img
                        width="40"
                        src={stemImage(i, g.at(-1)?.color)}
                        alt=""
                      />
                      {g.length} × {c.flowers[i].name}
                    </div>
                  ),
              )}
            </div>
          )}
          {!failed && !d.stems.length && (
            <div className="empty">
              <Flower2 size={45} />
              <h3>Choose your first flower</h3>
            </div>
          )}
          {stem && !finishing && (
            <div className="selected">
              <span>
                {stem.color} {c.flowers[stem.kind].name}
              </span>
              <button
                onClick={() => {
                  swap(true);
                  tab("Flowers");
                }}
              >
                {replace ? "Pick a stem" : "Replace"}
              </button>
              <button
                aria-label="Remove selected"
                onClick={() => remove(selected)}
              >
                <Trash2 />
              </button>
              <button
                aria-label="Deselect"
                onClick={() => {
                  pick(-1);
                  swap(false);
                }}
              >
                <X />
              </button>
            </div>
          )}
          {!failed && (
            <div className="stageTools">
              {preview ? (
                ["Full", "Front", "Top", "Side", "Detail", "Rotate"]
                  .filter(
                    (v) =>
                      v !== "Rotate" ||
                      (!lite &&
                        !matchMedia("(prefers-reduced-motion: reduce)")
                          .matches),
                  )
                  .map((v) => (
                    <button key={v} onClick={() => engine.current?.view(v)}>
                      {v}
                    </button>
                  ))
              ) : (
                <>
                  <button
                    aria-label="Zoom out"
                    onClick={() => engine.current?.view("-")}
                  >
                    <Minus />
                  </button>
                  <span>
                    <Move3d />
                    Drag to rotate
                  </span>
                  <button
                    aria-label="Zoom in"
                    onClick={() => engine.current?.view("+")}
                  >
                    <Plus />
                  </button>
                  <button
                    aria-label="Reset view"
                    onClick={() => engine.current?.view("Full")}
                  >
                    <RotateCcw />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {!preview && (
          <aside className="tools" key={finishing ? "finish" : "arrange"}>
            <div className="tabs">
              {finishing ? (
                <button className="backFlowers" onClick={() => tab("Flowers")}>
                  <ArrowLeft size={16} /> Back to flowers
                </button>
              ) : (
                arrangeTabs.map((s) => (
                  <button
                    key={s}
                    aria-pressed={panel === s}
                    onClick={() => tab(s)}
                  >
                    {s}
                  </button>
                ))
              )}
            </div>
            {panel === "Flowers" ? (
              <>
                <div className="inline flowerSearch">
                  <Search aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Find flowers"
                    aria-label="Find flowers"
                    value={q}
                    onChange={(e) => search(e.target.value)}
                  />
                  <button
                    aria-label="Filters"
                    title="Filters"
                    aria-expanded={more}
                    onClick={() => expand(!more)}
                  >
                    <SlidersHorizontal />
                  </button>
                </div>
                {more && (
                  <div className="filterset">
                    {Object.entries(fields).map(([k, vals]) => (
                      <select
                        aria-label={k}
                        value={filters[k] || ""}
                        key={k}
                        onChange={(e) =>
                          filter({ ...filters, [k]: e.target.value })
                        }
                      >
                        <option value="">{k}</option>
                        {vals.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ))}
                    <button onClick={() => filter({})}>Reset filters</button>
                  </div>
                )}
                <div className="stems">
                  {visible.map(({ f, k }) => (
                    <div className="stem" key={k}>
                      <button
                        className="pick"
                        draggable
                        disabled={counts[k].length >= f.stock}
                        onDragStart={(e) =>
                          e.dataTransfer.setData("stem", String(k))
                        }
                        onClick={(e) =>
                          plus(k, e.currentTarget.querySelector("img"))
                        }
                        aria-label={"Add " + f.name}
                      >
                        <img
                          src={stemImage(k, colors[k])}
                          alt={colors[k] + " " + f.name}
                        />
                        <span>
                          {f.name}
                          <b>
                            {counts[k].length >= f.stock
                              ? "Sold out"
                              : money(f.price) + " / stem"}
                          </b>
                        </span>
                      </button>
                      <div
                        className="counter"
                        role="group"
                        aria-label={f.name + " stems"}
                      >
                        <button
                          aria-label={"Add one " + f.name}
                          disabled={counts[k].length >= f.stock}
                          onClick={(e) =>
                            plus(
                              k,
                              e.currentTarget
                                .closest(".stem")
                                ?.querySelector("img"),
                            )
                          }
                        >
                          <Plus />
                        </button>
                        <output aria-label={f.name + " count"}>
                          {counts[k].length}
                        </output>
                        <button
                          aria-label={"Remove one " + f.name}
                          disabled={!counts[k].length}
                          onClick={() => remove(counts[k].at(-1)!.uid)}
                        >
                          <Minus />
                        </button>
                      </div>
                      <div className="tones">
                        {f.colors.map((v) => (
                          <button
                            key={v}
                            aria-pressed={colors[k] === v}
                            title={v}
                            aria-label={v + " " + f.name}
                            style={{ background: tint(v) }}
                            onClick={() =>
                              color(colors.map((x, i) => (k === i ? v : x)))
                            }
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  {!visible.length && <p>No matching stems.</p>}
                </div>
              </>
            ) : panel === "Finish" ? (
              <div className="stack">
                <h3>Wrapping</h3>
                {choices("wrap")}
                <h3>Ribbon</h3>
                {choices("ribbon")}
                <div
                  className="tones ribbonColors"
                  role="group"
                  aria-label="Ribbon color"
                >
                  {["Blush", "Ivory", "Red", "Lilac", "Sage", "Peach"].map(
                    (v) => (
                      <button
                        key={v}
                        aria-pressed={d.color === v}
                        style={{ background: tint(v) }}
                        title={v}
                        aria-label={v + " ribbon"}
                        onClick={() => commit({ color: v })}
                      />
                    ),
                  )}
                </div>
                <label>
                  Ribbon text
                  <input
                    maxLength={45}
                    value={d.text}
                    onChange={(e) => commit({ text: e.target.value })}
                  />
                </label>
                <label>
                  Greeting card
                  <textarea
                    maxLength={300}
                    value={d.message}
                    onChange={(e) => commit({ message: e.target.value })}
                  />
                </label>
                <Extras
                  extras={d.extras}
                  set={(extras) => commit({ extras })}
                />
              </div>
            ) : (
              <div className="stack">
                <label>
                  Budget ($)
                  <input
                    type="number"
                    min="0"
                    value={d.budget || ""}
                    placeholder="50"
                    onChange={(e) =>
                      commit({ budget: Math.max(0, +e.target.value) })
                    }
                  />
                </label>
                <label>
                  Occasion
                  <select
                    value={d.occasion}
                    onChange={(e) => commit({ occasion: e.target.value })}
                  >
                    {occasions.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                {selectStyle}
                <label>Preferred colors</label>
                <div className="chips">
                  {["Red", "Blush", "Ivory", "Lilac", "Peach", "Gold"].map(
                    (v) => (
                      <button
                        key={v}
                        aria-pressed={d.tones.includes(v)}
                        onClick={() =>
                          commit({
                            tones: d.tones.includes(v)
                              ? d.tones.filter((x) => x !== v)
                              : [...d.tones, v],
                          })
                        }
                      >
                        {v}
                      </button>
                    ),
                  )}
                </div>
                <p>
                  Replaces your stems and keeps the finishing touches. Delivery
                  is separate.
                </p>
                <button className="button" onClick={() => finish(true)}>
                  Design for {money(d.budget || 50)}
                </button>
              </div>
            )}
          </aside>
        )}
        <aside className="totals">
          {summary}
          <div className="pay">
            <div>
              <div className="row">
                Total <strong key={total}>{money(total)}</strong>
              </div>
              <span>
                {d.stems.length > 36
                  ? "Remove stems to reach 36"
                  : counts.some((g, i) => g.length > c.flowers[i].stock)
                    ? "Insufficient stock"
                    : d.budget
                      ? money(Math.abs(left)) +
                        (left < 0 ? " over budget" : " remaining")
                      : d.stems.length + " stems"}
              </span>
            </div>
            <button
              className="button"
              disabled={finishing ? !ready : failed || !d.stems.length}
              onClick={() => {
                if (preview) order();
                else if (finishing) tab("Preview");
                else {
                  pick(-1);
                  swap(false);
                  tab("Finish");
                }
              }}
            >
              {preview
                ? "Add to Bag"
                : finishing
                  ? "Preview bouquet"
                  : "Continue to wrapping"}
              <ArrowRight size={16} />
            </button>
            {preview && (
              <button onClick={() => tab("Finish")}>Edit design</button>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
