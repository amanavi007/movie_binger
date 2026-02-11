# Movie Binger

An immersive movie recommendation app with a cozy carousel interface. Get personalized movie suggestions based on your mood, time availability, and preferences.

## Features

- 🎬 **Mood-based Discovery** - Choose from Chill, Intense, Funny, Emotional, or Surprise Me
- ⏱️ **Time Filters** - Filter by movie runtime (90 min, 2+ hours, or any)
- 📅 **Decade Selection** - Browse movies from specific decades (1970s-2020s)
- 🍅 **Rotten Tomatoes Scores** - See ratings directly on movie posters
- 🎞️ **Trailer Integration** - Watch YouTube trailers in-app
- 📺 **Streaming Links** - Find where to watch (Netflix, Prime, Disney+, Stremio)
- 🎯 **Preference Learning** - Rate popular movies to improve recommendations
- 🃏 **Beautiful Carousel** - Interactive poster carousel with fire-glow aesthetic

## Quick Start

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.local.example .env.local
# Edit .env.local with your API keys

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Environment Variables

Create a `.env.local` file with:

```env
TMDB_API_KEY=your_tmdb_api_key
OMDB_API_KEY=your_omdb_api_key
```

**Get your API keys:**
- TMDB: https://www.themoviedb.org/settings/api
- OMDB: https://www.omdbapi.com/apikey.aspx

## Tech Stack

- **Framework**: Next.js 16 with App Router (Turbopack)
- **UI**: React 19, Tailwind CSS 4
- **APIs**: TMDB (movies), OMDB (Rotten Tomatoes scores)
- **Deployment**: Optimized for Vercel

## Build for Production

```bash
npm run build
npm start
```

## Project Structure

```
src/
├── app/
│   ├── api/              # API routes
│   │   ├── popular/      # Popular movies with exclusions
│   │   ├── poster/       # CORS proxy for posters
│   │   ├── recommend/    # Main recommendation engine
│   │   └── search/       # Movie search autocomplete
│   ├── page.tsx          # Main application page
│   ├── layout.tsx        # Root layout
│   └── globals.css       # Global styles
└── components/
    └── CozyCarousel.tsx  # Interactive movie carousel
```

## License

MIT

