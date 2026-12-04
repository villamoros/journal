import { Chart } from "./icons";

const number = new Intl.NumberFormat("es-CO");

export function StudioMetrics({ items }: { items: { label: string; value?: number; source: string; caption?: string; unavailable?: string }[] }) {
  return <div className="studio-metrics">{items.map(({ label, value, source, caption, unavailable }) =>
    <section className="studio-panel studio-metric" key={label}>
      <Chart aria-hidden="true" />
      <div><strong>{value === undefined ? "—" : number.format(value)}</strong><span>{label}</span>
        <small>{source}{caption && ` · ${caption}`}</small>
        {value === undefined && <small>{unavailable ?? "No disponible"}</small>}
      </div>
    </section>)}</div>;
}
