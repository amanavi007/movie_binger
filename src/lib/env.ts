export class MissingEnvError extends Error {
  constructor(name: string) {
    super(`Missing environment variable ${name}. See .env.example.`);
    this.name = "MissingEnvError";
  }
}

function required(name: string, value: string | undefined): string {
  if (!value) throw new MissingEnvError(name);
  return value;
}

// NEXT_PUBLIC_* values must be referenced literally so Next can inline them in client bundles.
export const env = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: () => required("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  serviceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
  tmdbKey: () => required("TMDB_API_KEY", process.env.TMDB_API_KEY),
  tmdbBaseUrl: () => process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3",
  omdbKey: () => process.env.OMDB_API_KEY || undefined,
  appSecret: () => required("APP_SECRET", process.env.APP_SECRET),
};
