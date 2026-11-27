import { Chart } from "./icons";

const number = new Intl.NumberFormat("es-CO");

export function StudioMetrics({ items }: { items: { label: string; value?: number; caption?: string }[] }) {
  return <div className="studio-metrics">{items.map(({ label, value, caption }) =>
    <section className="studio-panel studio-metric" key={label}>
      <Chart aria-hidden="true" />
      <div><strong>{value === undefined ? "—" : number.format(value)}</strong><span>{label}</span>{caption && <small>{caption}</small>}</div>
    </section>)}</div>;
}
