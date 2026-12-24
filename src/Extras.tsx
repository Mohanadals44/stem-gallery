import { useShop } from "./ui";
import { extrasIds, available, money } from "./catalog.mjs";
export function Extras({
  extras,
  set,
}: {
  extras: number[];
  set: (a: number[]) => void;
}) {
  const { c } = useShop();
  return (
    <div className="stack">
      {extrasIds
        .filter((i) => available(c, c.products[i]))
        .map((i) => (
          <label className="inline" key={i}>
            <input
              type="checkbox"
              checked={extras.includes(i)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...extras, i]
                    : extras.filter((x) => x !== i),
                )
              }
            />
            <img width="38" src={c.products[i].image} alt="" />
            {c.products[i].name} +{money(c.products[i].price)}
          </label>
        ))}
    </div>
  );
}
