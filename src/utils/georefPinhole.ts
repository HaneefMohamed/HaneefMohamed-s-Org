export interface PinholeGeorefInput {
  /** Reference camera WGS84 latitude in degrees (anchored via Ground-Control Landmark or known hover point). */
  cameraLat: number;
  /** Reference camera WGS84 longitude in degrees. */
  cameraLng: number;
  /** Camera altitude above ground level (AGL) in meters. Must be > 0. */
  altitudeMeters: number;
  /**
   * Camera depression pitch angle in degrees below horizontal:
   * 90 = straight down (nadir), 45 = oblique downward tilt, <= 5 = extreme/horizon pitch.
   */
  pitchDeg: number;
  /** Camera azimuth / heading in degrees clockwise from true North (0 = North, 90 = East). */
  headingDeg?: number;
  /** Image horizontal pixel coordinate (0 <= pixelX <= imageWidthPx). */
  pixelX: number;
  /** Image vertical pixel coordinate (0 <= pixelY <= imageHeightPx). */
  pixelY: number;
  /** Full image width in pixels. */
  imageWidthPx: number;
  /** Full image height in pixels. */
  imageHeightPx: number;
  /** Camera focal length in pixels. */
  focalLengthPx: number;
}

export type PinholeErrorCode =
  | "INVALID_COORDINATES"
  | "INVALID_ALTITUDE"
  | "INVALID_INTRINSICS"
  | "PIXEL_OUT_OF_BOUNDS"
  | "EXTREME_PITCH"
  | "ABOVE_HORIZON";

export type PinholeGeorefResult =
  | {
      ok: true;
      lat: number;
      lng: number;
      northOffsetMeters: number;
      eastOffsetMeters: number;
      groundDistanceMeters: number;
      gsdMetersPerPx: number;
    }
  | {
      ok: false;
      errorCode: PinholeErrorCode;
      reason: string;
    };

const EARTH_RADIUS_METERS = 6_371_000;
const MIN_SAFE_PITCH_DEG = 5;

/**
 * Projects an image pixel coordinate onto flat local WGS84 ground coordinates
 * using a 3D pinhole-camera ray-plane intersection model without requiring GPS/GPRS.
 */
export function georeferencePinholePixel(input: PinholeGeorefInput): PinholeGeorefResult {
  const {
    cameraLat,
    cameraLng,
    altitudeMeters,
    pitchDeg,
    headingDeg = 0,
    pixelX,
    pixelY,
    imageWidthPx,
    imageHeightPx,
    focalLengthPx,
  } = input;

  if (
    !Number.isFinite(cameraLat) ||
    !Number.isFinite(cameraLng) ||
    cameraLat < -90 ||
    cameraLat > 90 ||
    cameraLng < -180 ||
    cameraLng > 180
  ) {
    return {
      ok: false,
      errorCode: "INVALID_COORDINATES",
      reason: "Camera anchor latitude and longitude must be finite WGS84 coordinates.",
    };
  }

  if (!Number.isFinite(altitudeMeters) || altitudeMeters <= 0) {
    return {
      ok: false,
      errorCode: "INVALID_ALTITUDE",
      reason: "Camera altitude must be greater than zero metres above ground level.",
    };
  }

  if (
    !Number.isFinite(imageWidthPx) ||
    !Number.isFinite(imageHeightPx) ||
    !Number.isFinite(focalLengthPx) ||
    imageWidthPx <= 0 ||
    imageHeightPx <= 0 ||
    focalLengthPx <= 0
  ) {
    return {
      ok: false,
      errorCode: "INVALID_INTRINSICS",
      reason: "Image dimensions and focal length must be positive finite values.",
    };
  }

  if (
    !Number.isFinite(pixelX) ||
    !Number.isFinite(pixelY) ||
    pixelX < 0 ||
    pixelX > imageWidthPx ||
    pixelY < 0 ||
    pixelY > imageHeightPx
  ) {
    return {
      ok: false,
      errorCode: "PIXEL_OUT_OF_BOUNDS",
      reason: `Pixel (${pixelX}, ${pixelY}) lies outside image bounds (${imageWidthPx}x${imageHeightPx}).`,
    };
  }

  if (!Number.isFinite(pitchDeg) || pitchDeg <= MIN_SAFE_PITCH_DEG || pitchDeg > 90) {
    return {
      ok: false,
      errorCode: "EXTREME_PITCH",
      reason: `Pitch angle ${pitchDeg}° is outside safe ground-projection range (${MIN_SAFE_PITCH_DEG}° < pitch <= 90°).`,
    };
  }

  const cx = imageWidthPx / 2;
  const cy = imageHeightPx / 2;
  const dx = (pixelX - cx) / focalLengthPx;
  const dy = (pixelY - cy) / focalLengthPx;

  const pitchRad = (pitchDeg * Math.PI) / 180;
  const headingRad = ((Number.isFinite(headingDeg) ? headingDeg : 0) * Math.PI) / 180;

  // Camera ray in local (Forward, Right, Down) frame
  const rayForward = Math.cos(pitchRad) - dy * Math.sin(pitchRad);
  const rayRight = dx;
  const rayDown = Math.sin(pitchRad) + dy * Math.cos(pitchRad);

  if (rayDown <= 0.01) {
    return {
      ok: false,
      errorCode: "ABOVE_HORIZON",
      reason: "Projected camera ray points at or above the horizon and does not intersect the ground plane.",
    };
  }

  const scale = altitudeMeters / rayDown;
  const forwardMeters = scale * rayForward;
  const rightMeters = scale * rayRight;

  // Rotate local (Forward, Right) by clockwise heading from true North
  const northOffsetMeters =
    forwardMeters * Math.cos(headingRad) - rightMeters * Math.sin(headingRad);
  const eastOffsetMeters =
    forwardMeters * Math.sin(headingRad) + rightMeters * Math.cos(headingRad);

  const latRad = (cameraLat * Math.PI) / 180;
  const cosLat = Math.max(1e-6, Math.cos(latRad));

  const lat = cameraLat + (northOffsetMeters / EARTH_RADIUS_METERS) * (180 / Math.PI);
  const lng = cameraLng + (eastOffsetMeters / (EARTH_RADIUS_METERS * cosLat)) * (180 / Math.PI);
  const groundDistanceMeters = Math.hypot(northOffsetMeters, eastOffsetMeters);
  const slantRange = Math.hypot(altitudeMeters, groundDistanceMeters);
  const gsdMetersPerPx = slantRange / focalLengthPx;

  return {
    ok: true,
    lat: Number(lat.toFixed(7)),
    lng: Number(lng.toFixed(7)),
    northOffsetMeters: Number(northOffsetMeters.toFixed(3)),
    eastOffsetMeters: Number(eastOffsetMeters.toFixed(3)),
    groundDistanceMeters: Number(groundDistanceMeters.toFixed(3)),
    gsdMetersPerPx: Number(gsdMetersPerPx.toFixed(4)),
  };
}

/**
 * Great-circle Haversine distance in metres between two WGS84 points.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export interface PositionalValidationSample {
  predictedLat: number;
  predictedLng: number;
  actualLat: number;
  actualLng: number;
}

export interface PositionalAccuracyReport {
  sampleCount: number;
  errorsMeters: number[];
  meanErrorMeters: number;
  maxErrorMeters: number;
  thresholdMeters: number;
  passed: boolean;
}

/**
 * Calculates per-checkpoint error, mean positional error (m), and pass/fail status
 * against the 10 m operational georeferencing accuracy threshold.
 */
export function evaluatePositionalAccuracy(
  samples: PositionalValidationSample[],
  thresholdMeters = 10
): PositionalAccuracyReport {
  if (samples.length === 0) {
    return {
      sampleCount: 0,
      errorsMeters: [],
      meanErrorMeters: 0,
      maxErrorMeters: 0,
      thresholdMeters,
      passed: false,
    };
  }

  const errorsMeters = samples.map((s) =>
    Number(
      haversineDistanceMeters(s.predictedLat, s.predictedLng, s.actualLat, s.actualLng).toFixed(3)
    )
  );
  const total = errorsMeters.reduce((sum, e) => sum + e, 0);
  const meanErrorMeters = Number((total / errorsMeters.length).toFixed(3));
  const maxErrorMeters = Number(Math.max(...errorsMeters).toFixed(3));

  return {
    sampleCount: samples.length,
    errorsMeters,
    meanErrorMeters,
    maxErrorMeters,
    thresholdMeters,
    passed: meanErrorMeters <= thresholdMeters,
  };
}
