# Movie Binger

Minimal, immersive movie-night picker inspired by a theater hallway. It shows 3-5 carefully framed options based on vibe and time.

## Quick Start

```bash
npm run dev
```

## Environment

Create a `.env.local` file with your TMDB API key:

```
TMDB_API_KEY=your_key_here
```

## Notes

- Frontend: Next.js App Router with Tailwind CSS.
- API: `/api/recommend` maps vibe and time to TMDB discovery constraints.
