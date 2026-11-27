import dotenv from "dotenv";
import express from "express";
import path from "path";
import { resolveUserContext } from "./server/middleware/auth";
import aiRoutes from "./server/routes/aiRoutes";
import careRoutes from "./server/routes/careRoutes";
import { attachLiveVoiceServer } from "./server/ws/liveVoiceServer";

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

app.use("/api", resolveUserContext);
app.use("/api", aiRoutes);
app.use("/api", careRoutes);

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`CareVoice AI Server running on http://localhost:${PORT}`);
  });

  attachLiveVoiceServer(server);
}

startServer();
