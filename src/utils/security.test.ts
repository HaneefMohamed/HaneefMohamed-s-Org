import { describe, expect, it } from "vitest";
import { SEED_INCIDENTS } from "../data/cuddaloreSeed";
import { buildIncidentsCsv } from "./resqEngine";
import {
  CAMERA_PARAM_BOUNDS,
  MAX_IMAGE_UPLOAD_BYTES,
  sanitizeCsvFormulaCell,
  sanitizeTextInput,
  validateCameraParameters,
  validateImageUpload,
} from "./security";

describe("security input validation & CSV sanitization", () => {
  it("validates image uploads by MIME allowlist, non-empty size, and 8 MB limit", () => {
    expect(
      validateImageUpload({ name: "flood.jpg", type: "image/jpeg", size: 2048 }).ok
    ).toBe(true);
    expect(
      validateImageUpload({ name: "flood.png", type: "image/png", size: 4096 }).ok
    ).toBe(true);

    const badMime = validateImageUpload({
      name: "payload.svg",
      type: "image/svg+xml",
      size: 512,
    });
    expect(badMime.ok).toBe(false);
    expect(badMime.error).toMatch(/Unsupported file type/i);

    const scriptFile = validateImageUpload({
      name: "script.html",
      type: "text/html",
      size: 256,
    });
    expect(scriptFile.ok).toBe(false);

    const oversized = validateImageUpload({
      name: "huge.png",
      type: "image/png",
      size: MAX_IMAGE_UPLOAD_BYTES + 1,
    });
    expect(oversized.ok).toBe(false);
    expect(oversized.error).toMatch(/exceeds the 8 MB/i);

    const empty = validateImageUpload({
      name: "empty.jpg",
      type: "image/jpeg",
      size: 0,
    });
    expect(empty.ok).toBe(false);
  });

  it("enforces camera parameter min/max bounds", () => {
    const valid = validateCameraParameters({
      cameraLat: 11.7435,
      cameraLng: 79.7862,
      altitudeMeters: 120,
      pitchDeg: 65,
      headingDeg: 45,
      pixelX: 960,
      pixelY: 540,
      imageWidthPx: 1920,
      imageHeightPx: 1080,
      focalLengthPx: 850,
    });
    expect(valid.valid).toBe(true);
    expect(valid.errors).toHaveLength(0);

    const invalid = validateCameraParameters({
      cameraLat: 120,
      cameraLng: 79.7862,
      altitudeMeters: CAMERA_PARAM_BOUNDS.altitudeMeters.max + 500,
      pitchDeg: 2,
      headingDeg: 420,
      pixelX: 2500,
      pixelY: -10,
      imageWidthPx: 1920,
      imageHeightPx: 1080,
      focalLengthPx: 10,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(5);
  });

  it("strips control characters and enforces max length on text inputs", () => {
    const dirty = "  Devanampattinam\u0000\u0007 Pier  ";
    expect(sanitizeTextInput(dirty, 50)).toBe("Devanampattinam Pier");
    expect(sanitizeTextInput("abcdefghij", 4)).toBe("abcd");
  });

  it("neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR) in CSV exports", () => {
    expect(sanitizeCsvFormulaCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvFormulaCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvFormulaCell("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvFormulaCell("@SUM(1+1)")).toBe("'@SUM(1+1)");
    expect(sanitizeCsvFormulaCell("Cuddalore Sector")).toBe("Cuddalore Sector");

    const maliciousIncident = {
      ...SEED_INCIDENTS[0],
      title: "=HYPERLINK(\"http://evil.example\",\"Click\")",
      locality: "@ADMIN_SHEET",
    };
    const csv = buildIncidentsCsv([maliciousIncident]);
    expect(csv).toContain("\"'=HYPERLINK(");
    expect(csv).toContain("'@ADMIN_SHEET");
  });
});
