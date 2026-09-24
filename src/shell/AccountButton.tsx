import Image from "next/image";
import { createSupabaseServer } from "@/lib/supabase/server";
import { SignInSheet } from "./SignInSheet";

export async function AccountButton() {
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return <SignInSheet />;
  const avatar = user.user_metadata?.avatar_url as string | undefined;
  const name = (user.user_metadata?.full_name as string | undefined) ?? "You";
  return avatar
    ? <Image src={avatar} alt={name} width={32} height={32} className="rounded-full" />
    : <span className="grid h-8 w-8 place-items-center rounded-full bg-amber/20 text-sm">{name[0]}</span>;
}
