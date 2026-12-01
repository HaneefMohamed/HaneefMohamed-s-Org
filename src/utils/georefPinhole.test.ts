import { describe, expect, it } from "vitest";
import {
  evaluatePositionalAccuracy,
  georeferencePinholePixel,
  haversineDistanceMeters,
} from "./georefPinhole";

describe("georeferencePinholePixel", () => {
  const CUDDALORE_ANCHOR = {
    cameraLat: 11.7435,
    cameraLng: 79.7862,
    imageWidthPx: 1000,
    imageHeightPx: 1000,
    focalLengthPx: 500,
  };

  it("projects nadir center pixel directly onto the camera ground anchor", () => {
    const res = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      altitudeMeters: 100,
      pitchDeg: 90,
      headingDeg: 0,
      pixelX: 500,
      pixelY: 500,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.lat).toBeCloseTo(CUDDALORE_ANCHOR.cameraLat, 6);
    expect(res.lng).toBeCloseTo(CUDDALORE_ANCHOR.cameraLng, 6);
    expect(res.northOffsetMeters).toBe(0);
    expect(res.eastOffsetMeters).toBe(0);
    expect(res.groundDistanceMeters).toBe(0);
    expect(res.gsdMetersPerPx).toBeCloseTo(0.2, 4);
  });

  it("projects known nadir pixel offsets accurately in metres and WGS84", () => {
    // At altitude=100 m, focal=500 px: +250 px right => +50 m East; -250 px up => +50 m North
    const res = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      altitudeMeters: 100,
      pitchDeg: 90,
      headingDeg: 0,
      pixelX: 750,
      pixelY: 250,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.eastOffsetMeters).toBeCloseTo(50, 2);
    expect(res.northOffsetMeters).toBeCloseTo(50, 2);
    expect(res.groundDistanceMeters).toBeCloseTo(Math.hypot(50, 50), 2);
    expect(res.lat).toBeGreaterThan(CUDDALORE_ANCHOR.cameraLat);
    expect(res.lng).toBeGreaterThan(CUDDALORE_ANCHOR.cameraLng);
  });

  it("projects oblique 45-degree pitch along camera heading accurately", () => {
    // At 45 deg pitch, altitude=100 m, heading=0 (North): center ray lands 100 m North
    const northOblique = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      altitudeMeters: 100,
      pitchDeg: 45,
      headingDeg: 0,
      pixelX: 500,
      pixelY: 500,
    });

    expect(northOblique.ok).toBe(true);
    if (!northOblique.ok) return;
    expect(northOblique.northOffsetMeters).toBeCloseTo(100, 1);
    expect(northOblique.eastOffsetMeters).toBeCloseTo(0, 1);

    // Same oblique camera rotated 90 deg clockwise (East): center ray lands 100 m East
    const eastOblique = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      altitudeMeters: 100,
      pitchDeg: 45,
      headingDeg: 90,
      pixelX: 500,
      pixelY: 500,
    });

    expect(eastOblique.ok).toBe(true);
    if (!eastOblique.ok) return;
    expect(eastOblique.northOffsetMeters).toBeCloseTo(0, 1);
    expect(eastOblique.eastOffsetMeters).toBeCloseTo(100, 1);
  });

  it("rejects zero and negative altitude edge cases", () => {
    const zeroAlt = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      altitudeMeters: 0,
      pitchDeg: 90,
      pixelX: 500,
      pixelY: 500,
    });
    expect(zeroAlt.ok).toBe(false);
    if (!zeroAlt.ok) expect(zeroAlt.errorCode).toBe("INVALID_ALTITUDE");

    const negAlt = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      altitudeMeters: -25,
      pitchDeg: 90,
      pixelX: 500,
      pixelY: 500,
    });
    expect(negAlt.ok).toBe(false);
    if (!negAlt.ok) expect(negAlt.errorCode).toBe("INVALID_ALTITUDE");
  });

  it("rejects extreme pitch angles and rays pointing above the horizon", () => {
    for (const pitchDeg of [0, 3, -15, 95]) {
      const res = georeferencePinholePixel({
        ...CUDDALORE_ANCHOR,
        altitudeMeters: 100,
        pitchDeg,
        pixelX: 500,
        pixelY: 500,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.errorCode).toBe("EXTREME_PITCH");
    }

    // Shallow downward pitch (10 deg) with a pixel near the top of the frame points above the horizon
    const aboveHorizon = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      altitudeMeters: 100,
      pitchDeg: 10,
      pixelX: 500,
      pixelY: 50,
    });
    expect(aboveHorizon.ok).toBe(false);
    if (!aboveHorizon.ok) expect(aboveHorizon.errorCode).toBe("ABOVE_HORIZON");
  });

  it("rejects pixels outside image bounds", () => {
    const outCases = [
      { pixelX: -1, pixelY: 500 },
      { pixelX: 1001, pixelY: 500 },
      { pixelX: 500, pixelY: -0.5 },
      { pixelX: 500, pixelY: 1200 },
    ];

    for (const coords of outCases) {
      const res = georeferencePinholePixel({
        ...CUDDALORE_ANCHOR,
        altitudeMeters: 100,
        pitchDeg: 90,
        ...coords,
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.errorCode).toBe("PIXEL_OUT_OF_BOUNDS");
    }
  });

  it("rejects invalid camera coordinates and non-positive intrinsics", () => {
    const badCoords = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      cameraLat: 95,
      altitudeMeters: 100,
      pitchDeg: 90,
      pixelX: 500,
      pixelY: 500,
    });
    expect(badCoords.ok).toBe(false);
    if (!badCoords.ok) expect(badCoords.errorCode).toBe("INVALID_COORDINATES");

    const badIntrinsics = georeferencePinholePixel({
      ...CUDDALORE_ANCHOR,
      focalLengthPx: 0,
      altitudeMeters: 100,
      pitchDeg: 90,
      pixelX: 500,
      pixelY: 500,
    });
    expect(badIntrinsics.ok).toBe(false);
    if (!badIntrinsics.ok) expect(badIntrinsics.errorCode).toBe("INVALID_INTRINSICS");
  });
});

describe("mean positional error & 10 m pass/fail logic", () => {
  // 1 degree of latitude is ~111,194.9 m on a 6,371 km sphere => 1 m ~ 0.0000089932 deg
  const DEG_PER_METER_LAT = 180 / (Math.PI * 6_371_000);
  const BASE_LAT = 11.7435;
  const BASE_LNG = 79.7862;

  it("computes zero Haversine distance for identical points", () => {
    expect(haversineDistanceMeters(BASE_LAT, BASE_LNG, BASE_LAT, BASE_LNG)).toBe(0);
  });

  it("passes when mean positional error across checkpoints is within 10 m", () => {
    const report = evaluatePositionalAccuracy([
      {
        predictedLat: BASE_LAT + 4 * DEG_PER_METER_LAT,
        predictedLng: BASE_LNG,
        actualLat: BASE_LAT,
        actualLng: BASE_LNG,
      },
      {
        predictedLat: BASE_LAT + 8 * DEG_PER_METER_LAT,
        predictedLng: BASE_LNG,
        actualLat: BASE_LAT,
        actualLng: BASE_LNG,
      },
    ]);

    expect(report.sampleCount).toBe(2);
    expect(report.errorsMeters[0]).toBeCloseTo(4, 1);
    expect(report.errorsMeters[1]).toBeCloseTo(8, 1);
    expect(report.meanErrorMeters).toBeCloseTo(6, 1);
    expect(report.maxErrorMeters).toBeCloseTo(8, 1);
    expect(report.thresholdMeters).toBe(10);
    expect(report.passed).toBe(true);
  });

  it("passes on the exact 10.0 m boundary and fails above 10.0 m", () => {
    const exactBoundary = evaluatePositionalAccuracy([
      {
        predictedLat: BASE_LAT + 10 * DEG_PER_METER_LAT,
        predictedLng: BASE_LNG,
        actualLat: BASE_LAT,
        actualLng: BASE_LNG,
      },
    ]);
    expect(exactBoundary.meanErrorMeters).toBeCloseTo(10, 2);
    expect(exactBoundary.passed).toBe(true);

    const overThreshold = evaluatePositionalAccuracy([
      {
        predictedLat: BASE_LAT + 12 * DEG_PER_METER_LAT,
        predictedLng: BASE_LNG,
        actualLat: BASE_LAT,
        actualLng: BASE_LNG,
      },
      {
        predictedLat: BASE_LAT + 14 * DEG_PER_METER_LAT,
        predictedLng: BASE_LNG,
        actualLat: BASE_LAT,
        actualLng: BASE_LNG,
      },
    ]);
    expect(overThreshold.meanErrorMeters).toBeCloseTo(13, 1);
    expect(overThreshold.maxErrorMeters).toBeCloseTo(14, 1);
    expect(overThreshold.passed).toBe(false);
  });

  it("fails safely when given zero validation samples", () => {
    const empty = evaluatePositionalAccuracy([]);
    expect(empty.sampleCount).toBe(0);
    expect(empty.meanErrorMeters).toBe(0);
    expect(empty.passed).toBe(false);
  });
});
