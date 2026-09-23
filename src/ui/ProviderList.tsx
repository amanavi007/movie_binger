import Image from "next/image";
import type { WatchProvider } from "@/lib/contracts/movies";
import { tmdbImage } from "./Poster";

const LABEL = { stream: "Stream", rent: "Rent", buy: "Buy" } as const;

export function ProviderList({ providers }: { providers: WatchProvider[] }) {
  if (providers.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {(["stream", "rent", "buy"] as const).map((type) => {
        const list = providers.filter((p) => p.type === type);
        if (list.length === 0) return null;
        return (
          <div key={type} className="flex items-center gap-2">
            <span className="w-12 text-[11px] uppercase tracking-[0.2em] text-paper/40">{LABEL[type]}</span>
            {list.map((p) => (
              <Image key={p.name} src={tmdbImage(p.logoPath, "w92")} alt={p.name} title={p.name} width={28} height={28} className="rounded-md" />
            ))}
          </div>
        );
      })}
    </div>
  );
}
