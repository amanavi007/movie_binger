import { EmptyState } from "@/ui";

export const metadata = { title: "Room" };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <EmptyState title={`Room ${code.toUpperCase()}`} body="Coming soon." />;
}
