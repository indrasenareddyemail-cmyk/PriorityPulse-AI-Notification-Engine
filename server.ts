import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import { GoogleGenAI } from "@google/genai";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("notifications.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT,
    source TEXT,
    priority_hint TEXT,
    action TEXT, -- NOW, LATER, NEVER
    description TEXT
  );

  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT,
    event_type TEXT,
    title TEXT,
    source TEXT,
    decision TEXT,
    reason TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS suppression_list (
    user_id TEXT,
    event_type TEXT,
    expires_at DATETIME,
    PRIMARY KEY (user_id, event_type)
  );
`);

// Seed some default rules if empty
const ruleCount = db.prepare("SELECT COUNT(*) as count FROM rules").get() as { count: number };
if (ruleCount.count === 0) {
  const insertRule = db.prepare("INSERT INTO rules (event_type, source, action, description) VALUES (?, ?, ?, ?)");
  insertRule.run("system_alert", "monitor", "NOW", "Critical system alerts always go through.");
  insertRule.run("marketing", "promo", "LATER", "Promotional content is deferred by default.");
  insertRule.run("duplicate", "any", "NEVER", "Suppressed by deduplication logic.");
}

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  // --- API Endpoints ---

  // 1. Process Notification
  app.post("/api/notify", async (req, res) => {
    const event = req.body;
    const { user_id, event_type, title, source, priority_hint, dedupe_key } = event;

    let decision = "NOW";
    let reason = "Default action";

    try {
      // Step 1: Exact Deduplication (Check recent history)
      const recentMatch = db.prepare(`
        SELECT id FROM history 
        WHERE user_id = ? AND title = ? AND timestamp > datetime('now', '-5 minutes')
        LIMIT 1
      `).get(user_id, title);

      if (recentMatch) {
        decision = "NEVER";
        reason = "Exact duplicate detected within 5 minutes.";
      } else {
        // Step 2: Rule-based Classification
        const rule = db.prepare("SELECT action, description FROM rules WHERE event_type = ? OR source = ? LIMIT 1").get(event_type, source) as { action: string, description: string } | undefined;
        
        if (rule) {
          decision = rule.action;
          reason = `Matched rule: ${rule.description}`;
        } else {
          // Step 3: AI-based Classification (Fallback to rule-based if fails)
          try {
            const response = await ai.models.generateContent({
              model: "gemini-2.0-flash-exp", // Using a fast model for latency
              contents: `Classify this notification event for user ${user_id}. 
              Event: ${JSON.stringify(event)}
              Recent history context: User received 3 notifications in the last hour.
              Output JSON: { "decision": "NOW" | "LATER" | "NEVER", "reason": "string" }`,
              config: { responseMimeType: "application/json" }
            });

            const aiResult = JSON.parse(response.text || "{}");
            if (aiResult.decision) {
              decision = aiResult.decision;
              reason = `AI Decision: ${aiResult.reason}`;
            }
          } catch (aiError) {
            console.error("AI Classification failed, falling back:", aiError);
            decision = priority_hint === "high" ? "NOW" : "LATER";
            reason = "AI unavailable, fallback to priority_hint logic.";
          }
        }
      }

      // Step 4: Alert Fatigue Check (Frequency Capping)
      if (decision === "NOW") {
        const hourlyCount = db.prepare(`
          SELECT COUNT(*) as count FROM history 
          WHERE user_id = ? AND decision = 'NOW' AND timestamp > datetime('now', '-1 hour')
        `).get(user_id) as { count: number };

        if (hourlyCount.count >= 5) {
          decision = "LATER";
          reason = "Alert fatigue: User reached hourly limit (5). Deferring.";
        }
      }

      // Log decision
      db.prepare("INSERT INTO history (user_id, event_type, title, source, decision, reason) VALUES (?, ?, ?, ?, ?, ?)")
        .run(user_id, event_type, title, source, decision, reason);

      res.json({ decision, reason, event_id: Date.now() });
    } catch (error) {
      console.error("Processing error:", error);
      res.status(500).json({ error: "Internal engine error" });
    }
  });

  // 2. Get History/Logs
  app.get("/api/history", (req, res) => {
    const logs = db.prepare("SELECT * FROM history ORDER BY timestamp DESC LIMIT 50").all();
    res.json(logs);
  });

  // 3. Get Metrics
  app.get("/api/metrics", (req, res) => {
    const metrics = {
      total: db.prepare("SELECT COUNT(*) as count FROM history").get(),
      now: db.prepare("SELECT COUNT(*) as count FROM history WHERE decision = 'NOW'").get(),
      later: db.prepare("SELECT COUNT(*) as count FROM history WHERE decision = 'LATER'").get(),
      never: db.prepare("SELECT COUNT(*) as count FROM history WHERE decision = 'NEVER'").get(),
    };
    res.json(metrics);
  });

  // 4. Manage Rules
  app.get("/api/rules", (req, res) => {
    res.json(db.prepare("SELECT * FROM rules").all());
  });

  app.post("/api/rules", (req, res) => {
    const { event_type, source, action, description } = req.body;
    db.prepare("INSERT INTO rules (event_type, source, action, description) VALUES (?, ?, ?, ?)")
      .run(event_type, source, action, description);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
