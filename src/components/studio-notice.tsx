export function StudioNotice({ title, children, action, variant = "neutral" }: {
  title: string; children?: React.ReactNode; action?: React.ReactNode;
  variant?: "neutral" | "loading" | "warning" | "error" | "success";
}) {
  return <div className="studio-notice" data-variant={variant}
    role={variant === "error" ? "alert" : variant === "loading" || variant === "success" ? "status" : undefined}>
    <div><strong>{title}</strong>{children && <p>{children}</p>}</div>
    {action && <div className="studio-notice-action">{action}</div>}
  </div>;
}
