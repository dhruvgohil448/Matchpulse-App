import { HomeScreen } from "@/components/home-screen";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <HomeScreen token={token} />;
}
