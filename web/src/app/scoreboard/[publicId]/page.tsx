import { redirect } from "next/navigation";

export default async function Page({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  redirect(`/live/${publicId}`);
}
