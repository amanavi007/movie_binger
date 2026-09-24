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
  cronSecret: () => required("CRON_SECRET", process.env.CRON_SECRET),
  tokenEncryptionKey: () => required("TOKEN_ENCRYPTION_KEY", process.env.TOKEN_ENCRYPTION_KEY),
  anthropicKey: () => required("ANTHROPIC_API_KEY", process.env.ANTHROPIC_API_KEY),
  recommenderModel: () => process.env.RECOMMENDER_MODEL || "claude-opus-5",
  traktClientId: () => required("TRAKT_CLIENT_ID", process.env.TRAKT_CLIENT_ID),
  traktClientSecret: () => required("TRAKT_CLIENT_SECRET", process.env.TRAKT_CLIENT_SECRET),
  simklClientId: () => required("SIMKL_CLIENT_ID", process.env.SIMKL_CLIENT_ID),
  simklClientSecret: () => required("SIMKL_CLIENT_SECRET", process.env.SIMKL_CLIENT_SECRET),
};
