import React, { createContext, useContext, useEffect, useState } from "react";
import { ArrowRight, X, Check, Plus, Minus } from "lucide-react";
import { brandName, initial, emptyDesign } from "./catalog.mjs";
export type Stem = {
  uid: number;
  kind: number;
  color: string;
  x?: number;
  y?: number;
  z?: number;
};
export type Design = Omit<
  ReturnType<typeof emptyDesign>,
  "stems" | "extras" | "tones"
> & { stems: Stem[]; extras: number[]; tones: string[] };
export type Line = {
  id: number;
  size: number;
  qty: number;
  message: string;
  notes: string;
  extras: number[];
  design?: Design;
  images?: string[];
};
export const item = (id: number): Line => ({
  id,
  size: 0,
  qty: 1,
  message: "",
  notes: "",
  extras: [],
});
export type Product = {
  name: string;
  description: string;
  image: string;
  tags: number[];
  enabled: boolean;
  price: number;
  tone: string;
  stock: number;
  recipe: number[];
};
export type Config = Omit<typeof initial, "products" | "rules"> & {
  products: Product[];
  rules: Record<string, number[]>;
};
type Shop = {
  c: Config;
  bag: Line[];
  setBag: (b: Line[]) => void;
  add: (l: Line) => void;
  open: (s: string) => void;
  favs: number[];
  like: (i: number) => void;
  saved: Design[];
  save: (d: Design[]) => void;
  notify: (s: string) => void;
  user: string;
  refresh: () => void;
  demo: boolean;
};
export const Context = createContext<Shop>(null!);
export const useShop = () => useContext(Context);
export function local<T>(key: string, value: T): [T, (v: T) => void] {
  const [state, set] = useState<T>(
    () => JSON.parse(localStorage.getItem(key) ?? "null") ?? value,
  );
  return [
    state,
    (v: T) => {
      localStorage.setItem(key, JSON.stringify(v));
      set(v);
    },
  ];
}
export async function api(path: string, data?: unknown, key?: string) {
  const r = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(key ? { Authorization: "Bearer " + key } : {}),
    },
    body: JSON.stringify(data),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Please try again.");
  return result;
}
export function Sprig() {
  return (
    <svg
      viewBox="0 0 87 41"
      width="73"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2 36Q37 21 66 15M18 29Q14 13 25 5Q27 22 18 29M32 24Q32 11 48 5Q44 18 32 24M48 19Q55 6 70 7Q62 16 48 19M26 27Q37 22 48 35Q33 35 26 27M46 20Q59 17 70 27Q58 30 46 20M63 16Q77 8 85 13Q75 20 63 16" />
    </svg>
  );
}
export function BotanicalSignature() {
  return (
    <div className="botanicalSignature eyebrow">
      <Sprig />
      {brandName}
    </div>
  );
}
export function Link({
  to,
  children,
  className = "button",
}: {
  to: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <a className={className} href={"#" + to}>
      {children}
      <ArrowRight size={18} />
    </a>
  );
}
export function Modal({
  name,
  children,
  wide = false,
}: {
  name: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const { open } = useShop();
  const ref = React.useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let el = ref.current!;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : ""}
      onClick={(e) => {
        if (e.target === ref.current) open("");
      }}
      onCancel={() => open("")}
    >
      <div className="panel">
        <div className="row">
          <h2>{name}</h2>
          <button aria-label="Close" onClick={() => open("")}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Counter({
  n,
  change,
}: {
  n: number;
  change: (n: number) => void;
}) {
  return (
    <div className="counter">
      <button aria-label="Remove one" onClick={() => change(n - 1)}>
        <Minus size={15} />
      </button>
      {n}
      <button aria-label="Add one" onClick={() => change(n + 1)}>
        <Plus size={15} />
      </button>
    </div>
  );
}
export function Form({
  send,
  button,
  children,
}: {
  send: (data: any) => Promise<any>;
  button: string;
  children: React.ReactNode;
}) {
  const [state, set] = useState("");
  return state === "done" ? (
    <p className="notice">
      <Check /> Thank you. Your request has been received.
    </p>
  ) : (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        set("busy");
        try {
          await send(data);
          set("done");
        } catch (err: any) {
          set(err.message);
        }
      }}
    >
      {children}
      {state && state !== "busy" && <strong role="alert">{state}</strong>}
      <button className="button" disabled={state === "busy"}>
        {state === "busy" ? "Please wait…" : button}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
export async function compress(file: File) {
  let img = await createImageBitmap(file),
    scale = Math.min(1, 960 / Math.max(img.width, img.height)),
    el = document.createElement("canvas");
  el.width = img.width * scale;
  el.height = img.height * scale;
  el.getContext("2d")!.drawImage(img, 0, 0, el.width, el.height);
  img.close();
  return el.toDataURL("image/jpeg", 0.78);
}
