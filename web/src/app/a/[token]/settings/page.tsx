import { SettingsScreen } from "@/components/settings-screen";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SettingsScreen token={token} />;
}
