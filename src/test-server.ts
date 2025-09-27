// src/test-server.ts
const express = require("express");
const app = express();
const PORT = 3000;

app.post("/api/webhook/whop", (req: any, res: any) => {
  res.json({ ok: true, msg: "Test route hit!" });
});

app.listen(PORT, () => console.log(`Test server running on http://localhost:${PORT}`));
