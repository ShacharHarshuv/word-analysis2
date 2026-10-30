import "../loadEnv.js";

import path from "node:path";
import { fileURLToPath } from "node:url";

import { createServer as createViteServer } from "vite";

import { createInternalUiApp } from "../tools/internal-ui/createApp.js";

const internalUiRoot = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../internal-ui",
);

const port = Number(process.env.INTERNAL_UI_PORT ?? 5173);

const app = createInternalUiApp();

const vite = await createViteServer({
  root: internalUiRoot,
  server: { middlewareMode: true },
  appType: "spa",
});

app.use(vite.middlewares);

app.listen(port, () => {
  console.log(`Internal UI: http://localhost:${port}`);
});
