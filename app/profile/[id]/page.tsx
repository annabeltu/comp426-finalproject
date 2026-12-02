import { PublicProfile } from "@/components/media/social";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublicProfile id={id} />;
}
