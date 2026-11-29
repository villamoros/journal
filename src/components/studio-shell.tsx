import { StudioNavigation } from "./studio-navigation";
import { StudioSearch } from "./studio-search";
import "./studio.css";

export function StudioShell({ title, description, active, action, writing, children }: {
  title: string; description?: string; active?: string; action?: React.ReactNode; writing?: boolean; children: React.ReactNode;
}) {
  return <div className={writing ? "studio-layout studio-layout-writing" : "studio-layout"} lang="es">
    <a className="studio-skip-link" href="#studio-content">Saltar al contenido</a>
    <StudioNavigation active={active} />
    <main className="studio-main" id="studio-content" tabIndex={-1}>
      {writing ? <h1 className="sr-only">{title}</h1> : <header className="studio-heading">
        <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
        <div className="studio-heading-tools"><StudioSearch />{action}</div>
      </header>}
      {children}
    </main>
  </div>;
}
