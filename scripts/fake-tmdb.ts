import { createServer } from "node:http";
import { handleTmdbRequest } from "../tests/fixtures/tmdb-data";

const port = Number(process.env.FAKE_TMDB_PORT ?? 4010);
createServer((req, res) => {
  const { status, body } = handleTmdbRequest(new URL(req.url ?? "/", `http://localhost:${port}`));
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}).listen(port, () => console.log(`fake TMDB on http://localhost:${port}/3`));
