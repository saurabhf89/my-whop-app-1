/**
 * server.ts
 * Bootstraps Express server with:
 *  - raw body parser mounted for webhook path (so signature validation works)
 *  - events route for widget polling
 *  - debug logging + robust route introspection
 */

import express from "express";
import dotenv from "dotenv";
import webhookRouter from "./webhooks";
import eventsRouter from "./events";
import cors from "cors";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

// Allow CORS for local testing
app.use(cors({
  origin: "http://localhost:60195"  // allow your test page origin
}));

// Request logger for easy debugging
app.use((req, res, next) => {
  console.log(new Date().toISOString(), req.method, req.originalUrl);
  next();
});

// Mount raw body parser + webhook router under /api/webhook/whop
// IMPORTANT: raw body only for the webhook path (signature checks require raw bytes)
app.use(
  "/api/webhook/whop",
  express.raw({ type: "application/json", limit: "2mb" }),
  (req, res, next) => {
    // reattach raw buffer to req.rawBody for handlers
    (req as any).rawBody = req.body;
    next();
  },
  webhookRouter
);

// JSON body parser for normal API routes
app.use(express.json());
app.use("/api/events", eventsRouter);

// Health
app.get("/", (req, res) => res.send("Whop Social Proof backend — healthy"));

// Improved route printer (walk nested routers)
function printRoutes() {
  console.log("Registered routes (top-level):");
  const stack = (app as any)._router?.stack || [];

  for (const layer of stack) {
    if (layer.route && layer.route.path) {
      // direct route
      console.log("  route:", layer.route.path, Object.keys(layer.route.methods));
    } else if (layer.name === "router" && layer.handle && layer.handle.stack) {
      // nested router -> introspect deeper
      for (const l of layer.handle.stack) {
        if (l.route && l.route.path) {
          console.log("  nested route:", l.route.path, Object.keys(l.route.methods));
        }
      }
    } else if (layer.name) {
      // middleware (printed for info)
      // console.log("  middleware:", layer.name);
    }
  }
}

printRoutes();

app.listen(PORT, () => {
  console.log(`Server running: http://localhost:${PORT}`);
  console.log(`Webhook endpoint (mounted): POST http://localhost:${PORT}/api/webhook/whop`);
  console.log(`Events endpoint: GET http://localhost:${PORT}/api/events/recent`);
});
