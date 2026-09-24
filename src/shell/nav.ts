export const NAV_ITEMS = [
  { href: "/", label: "Tonight", icon: "✦", match: (p: string) => p === "/" },
  { href: "/library", label: "Library", icon: "▤", match: (p: string) => p.startsWith("/library") },
  { href: "/room/new", label: "Rooms", icon: "◎", match: (p: string) => p.startsWith("/room") },
  { href: "/settings/connections", label: "Settings", icon: "⚙", match: (p: string) => p.startsWith("/settings") },
];
