# RESQ-AI — Disaster Intelligence & Emergency Response System

RESQ-AI is a GPS-free disaster assessment, geospatial intelligence, and five-agent rescue coordination command centre built for **Cuddalore District, Tamil Nadu, India**.

> Note: Built-in scenarios, hazard bulletins, resource pools, SAR/temporal map overlays, and Jetson edge deployment telemetry are clearly labeled **DEMO DATA** or **SIMULATED** for evaluation and offline training drills.

## Architecture

- **Frontend SPA (`src/`)**: React 19 + TypeScript + Tailwind CSS v4 + Vite.
  - **`src/types/resq.ts`**: Domain models for incidents, bounding-box `Detection`, `Facility`, `Zone`, `Team`, `AgentResult`, rescue missions, and deliverables checklist items.
  - **`src/data/cuddaloreConstants.ts` & `src/data/cuddaloreSeed.ts`**: Centralized constants, taluk risk hubs, ground-control landmarks, deliverables traceability matrix, and simulated Jetson edge presets.
  - **`src/utils/georefPinhole.ts`**: Pure 3D pinhole-camera ray-plane intersection (`georeferencePinholePixel`) and Haversine `<= 10 m` accuracy verification (`evaluatePositionalAccuracy`).
  - **`src/utils/resqEngine.ts`**: Priority scoring, spatial proximity calculations, deterministic vision heuristics, sequential five-agent workflow orchestration, global search, and GeoJSON/CSV exports.
  - **`src/utils/security.ts`**: Image MIME/size validation (`validateImageUpload`), camera parameter min/max validation (`validateCameraParameters`), text control-character sanitization (`sanitizeTextInput`), and CSV formula-injection neutralization (`sanitizeCsvFormulaCell`).
  - **`src/utils/storage.ts`**: Resilient `localStorage` persistence with availability checks and corrupt-state recovery.
  - **`src/components/`**: 15 command centre views (`DashboardView`, `GuidedAssessmentView`, `CuddaloreMap`, `MapDetailInspector`, `VisionAnalysisView`, `EdgeDeploymentPanel`, `DamageAssessmentView`, `GeorefView`, `GeorefPinholePanel`, `AgentsView`, `IncidentManagerView`, `SavedAssessmentsView`, `MissionPlannerView`, `ResourcesView`, `MonitoringView`, `ReportsView`, `DeliverablesChecklistPanel`, `HelpCentreView`, `SettingsView`), each wrapped in an accessible `ErrorBoundary`.
- **Backend Server (`server.ts`)**: Express server with Vite dev middleware (port `3000`) and optional server-side `@google/genai` endpoints (`/api/ai/status`, `/api/ai/analyze-media`, `/api/ai/run-agents`). When `GEMINI_API_KEY` is absent or offline mode is active, RESQ-AI falls back cleanly to transparent rule-based demonstration logic.

## Five-Agent AI Command System

Agents run sequentially (`Agent 1 → Agent 2 → Agent 3 → Agent 4 → Agent 5`), forwarding upstream findings into downstream reasoning, and always require explicit **Human Approval** before creating or approving rescue missions:

1. **Agent 01 — Disaster Assessment Agent**: Fuses vision bounding-box detections, flood depth, road blockage, and building damage into severity classification.
2. **Agent 02 — Survivor Prioritisation Agent**: Computes the deterministic `0–100` priority score (`severity weight + capped exposure bonus + water-ingress & coastal bonuses`) and highlights vulnerable populations.
3. **Agent 03 — Geospatial Intelligence Agent**: Computes Haversine distances from GPS-free incident coordinates to nearby hospitals, shelters, and blocked roads, recommending safe approach corridors.
4. **Agent 04 — Resource Allocation Agent**: Checks live available rescue boats, ambulances, medical kits, food/water packs, and teams against mission requirements and flags deficits.
5. **Agent 05 — Mission Planning Agent**: Synthesizes Agents 1–4 into an explainable operational recommendation, estimated INR budget, and draft rescue mission awaiting Duty Officer approval.

## Security & Accessibility (WCAG 2.1 AA)

- Skip-to-content link, semantic landmarks (`header`, `nav`, `main`, `section`), ordered `h1–h3` headings, high-contrast (`>= 4.5:1`) typography, non-colour severity badges, `aria-live` status/alert regions, keyboard-accessible map markers/pickers, `prefers-reduced-motion` support, and `>= 44 px` mobile touch targets.
- Strict input validation for uploaded images (JPEG/PNG/WebP/GIF, max 8 MB), bounded camera projection inputs, CSV formula-injection neutralization (`=`, `+`, `-`, `@`), and automatic fallback to an offline Cuddalore vector map if Leaflet tiles fail.

## Running the App

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```
3. Build for production:
   ```bash
   npm run build
   ```

## Automated Tests

This project uses **Vitest** and **React Testing Library** (`jsdom`) to verify geospatial math, security validation, triage scoring, exports, detection filters, the five-agent workflow, and UI rendering.

Run the full test suite once:

```bash
npm test
```

Run tests in interactive watch mode:

```bash
npm run test:watch
```

### What Is Tested

- **`src/utils/georefPinhole.test.ts`**: 3D pinhole-camera GPS-free pixel-to-WGS84 ground projection (nadir, pixel offsets, oblique pitch + azimuth rotation, and edge cases including zero/negative altitude, extreme pitch, above-horizon rays, out-of-bounds pixels, and invalid coordinates/intrinsics) plus Haversine mean positional error calculation and `<= 10 m` pass/fail validation.
- **`src/utils/resqEngine.test.ts`**: Priority scoring formula (`calculatePriorityScore`), GeoJSON `FeatureCollection` & RFC-4180 CSV exports (`buildIncidentsGeoJson`, `buildIncidentsCsv`), vision & detection category filtering (`filterVisionAnalyses`, `filterDetectionsByCategory`), sequential 5-agent orchestration (`executeFiveAgentWorkflow`), coordinate validation, global search, and IST date/time formatting.
- **`src/utils/security.test.ts`**: Image MIME/size upload validation (`validateImageUpload`), camera parameter min/max validation (`validateCameraParameters`), text sanitization (`sanitizeTextInput`), and CSV formula-injection escaping (`sanitizeCsvFormulaCell`).
- **`src/components/MainPages.test.tsx`**: Render and interactive tests across `App`, all 15 command centre views, `DeliverablesChecklistPanel`, `EdgeDeploymentPanel`, `CuddaloreMap` (SAR vs Optical toggle & temporal slider), `GeorefPinholePanel`, and `ErrorBoundary`.
