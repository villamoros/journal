import { requireStudioPageOwner } from "@/modules/studio/service";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireStudioPageOwner();
  return children;
}
