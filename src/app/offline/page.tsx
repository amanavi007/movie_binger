import { EmptyState } from "@/ui";

export const metadata = { title: "Offline" };

export default function Offline() {
  return <EmptyState title="The projector's off" body="You're offline. Reconnect and we'll roll the film." />;
}
