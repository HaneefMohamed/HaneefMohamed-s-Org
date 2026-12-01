import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "18mb" }));

  app.get("/api/ai/status", (_req, res) => {
    const configured = Boolean(getAiClient());
    res.json({
      configured,
      model: configured ? "gemini-4-hydrogen" : null,
      mode: configured ? "ai_assisted" : "demo_rule_based",
    });
  });

  app.post("/api/ai/analyze-media", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(200).json({
        mode: "demo_rule_based",
        message: "AI backend key not configured; frontend deterministic demonstration analyzer active.",
      });
    }

    try {
      const { imageBase64, mimeType, localityHint, notes } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        localityHint?: string;
        notes?: string;
      };

      if (!imageBase64 || !mimeType) {
        return res.status(400).json({ error: "Missing imageBase64 or mimeType." });
      }

      const cleanBase64 = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text:
                `Analyze this disaster reconnaissance image for Cuddalore District, Tamil Nadu, India. ` +
                `Locality context: ${localityHint || "Cuddalore District"}. Operator notes: ${notes || "None"}. ` +
                `Identify visible objects/hazards from: human_presence, vehicle, building, damaged_building, flooded_area, waterlogging, blocked_road, debris, infrastructure_damage, rescue_access_point. ` +
                `Provide normalized bounding boxes [ymin, xmin, ymax, xmax] in 0..100 scale. Never claim certainty on hidden survivor counts.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "You are an objective disaster assessment vision assistant supporting Tamil Nadu State Disaster Response operations in Cuddalore District. Be conservative, factual, and never fabricate exact casualty or survivor counts.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              disasterType: { type: Type.STRING },
              severity: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              potentiallyAffectedPeopleRange: { type: Type.STRING },
              floodDepthIndicator: { type: Type.STRING },
              observations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendedResponse: { type: Type.STRING },
              detections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    label: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    box: {
                      type: Type.OBJECT,
                      properties: {
                        x: { type: Type.NUMBER },
                        y: { type: Type.NUMBER },
                        w: { type: Type.NUMBER },
                        h: { type: Type.NUMBER },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json({
        mode: "gemini_vision",
        model: "gemini-4-hydrogen",
        analysis: parsed,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI analysis request failed";
      return res.status(502).json({
        error: message,
        mode: "error",
      });
    }
  });

  app.post("/api/ai/orchestrate", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(200).json({
        mode: "demo_rule_based",
        message: "AI backend key not configured; running transparent deterministic five-agent workflow.",
      });
    }

    try {
      const { incident, nearbyAssets, resources } = req.body;
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents:
          `Synthesize a five-agent emergency response plan for this Cuddalore District incident.\n` +
          `Incident: ${JSON.stringify(incident)}\n` +
          `Nearby illustrative assets: ${JSON.stringify(nearbyAssets)}\n` +
          `Available inventory: ${JSON.stringify(resources)}\n` +
          `Produce concise, operational Tamil Nadu / Cuddalore disaster-response summaries for each of the 5 agents plus an overall recommendation requiring human approval.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            "You coordinate 5 emergency response agents (Disaster Assessment, Survivor Prioritisation, Geospatial Intelligence, Resource Allocation, Mission Planning) for Cuddalore District. Never claim exact unverified survivor counts, never auto-dispatch real services, and clearly cite missing data.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assessmentSummary: { type: Type.STRING },
              survivorSummary: { type: Type.STRING },
              geospatialSummary: { type: Type.STRING },
              resourceSummary: { type: Type.STRING },
              missionSummary: { type: Type.STRING },
              combinedRecommendation: { type: Type.STRING },
              operationalRisks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      return res.json({
        mode: "gemini_orchestration",
        model: "gemini-4-hydrogen",
        outputs: parsed,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI orchestration request failed";
      return res.status(502).json({
        error: message,
        mode: "error",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("/{*path}", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RESQ-AI server running at http://localhost:${PORT}`);
  });
}

startServer();
