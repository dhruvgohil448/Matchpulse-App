import { AdminShell } from "@/components/admin-shell";

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <AdminShell token={token}>{children}</AdminShell>;
}
