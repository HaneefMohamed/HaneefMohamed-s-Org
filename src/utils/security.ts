export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

export interface FileValidationResult {
  ok: boolean;
  error?: string;
}

/**
 * Validates uploaded media files against an image MIME allowlist and max byte size.
 */
export function validateImageUpload(
  file: Pick<File, "name" | "type" | "size">,
  maxBytes = MAX_IMAGE_UPLOAD_BYTES
): FileValidationResult {
  if (!file.type || !ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      ok: false,
      error: `Unsupported file type "${file.type || "unknown"}". Please upload a JPEG, PNG, WebP, or GIF image.`,
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: `File "${file.name}" is empty.`,
    };
  }
  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      ok: false,
      error: `Image "${file.name}" exceeds the ${maxMb} MB maximum upload size.`,
    };
  }
  return { ok: true };
}

export const CAMERA_PARAM_BOUNDS = {
  lat: { min: -90, max: 90 },
  lng: { min: -180, max: 180 },
  altitudeMeters: { min: 1, max: 5000 },
  pitchDeg: { min: 6, max: 90 },
  headingDeg: { min: 0, max: 360 },
  imageDimPx: { min: 100, max: 20000 },
  focalLengthPx: { min: 50, max: 20000 },
} as const;

export interface CameraParamInput {
  cameraLat: number;
  cameraLng: number;
  altitudeMeters: number;
  pitchDeg: number;
  headingDeg: number;
  pixelX: number;
  pixelY: number;
  imageWidthPx: number;
  imageHeightPx: number;
  focalLengthPx: number;
}

export function validateCameraParameters(params: CameraParamInput): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!Number.isFinite(params.cameraLat) || params.cameraLat < CAMERA_PARAM_BOUNDS.lat.min || params.cameraLat > CAMERA_PARAM_BOUNDS.lat.max) {
    errors.push("Camera latitude must be between -90° and 90°.");
  }
  if (!Number.isFinite(params.cameraLng) || params.cameraLng < CAMERA_PARAM_BOUNDS.lng.min || params.cameraLng > CAMERA_PARAM_BOUNDS.lng.max) {
    errors.push("Camera longitude must be between -180° and 180°.");
  }
  if (
    !Number.isFinite(params.altitudeMeters) ||
    params.altitudeMeters < CAMERA_PARAM_BOUNDS.altitudeMeters.min ||
    params.altitudeMeters > CAMERA_PARAM_BOUNDS.altitudeMeters.max
  ) {
    errors.push(
      `Altitude must be between ${CAMERA_PARAM_BOUNDS.altitudeMeters.min} m and ${CAMERA_PARAM_BOUNDS.altitudeMeters.max} m AGL.`
    );
  }
  if (
    !Number.isFinite(params.pitchDeg) ||
    params.pitchDeg < CAMERA_PARAM_BOUNDS.pitchDeg.min ||
    params.pitchDeg > CAMERA_PARAM_BOUNDS.pitchDeg.max
  ) {
    errors.push(
      `Depression pitch must be between ${CAMERA_PARAM_BOUNDS.pitchDeg.min}° and ${CAMERA_PARAM_BOUNDS.pitchDeg.max}°.`
    );
  }
  if (
    !Number.isFinite(params.headingDeg) ||
    params.headingDeg < CAMERA_PARAM_BOUNDS.headingDeg.min ||
    params.headingDeg > CAMERA_PARAM_BOUNDS.headingDeg.max
  ) {
    errors.push("Heading must be between 0° and 360°.");
  }
  if (
    !Number.isFinite(params.imageWidthPx) ||
    params.imageWidthPx < CAMERA_PARAM_BOUNDS.imageDimPx.min ||
    params.imageWidthPx > CAMERA_PARAM_BOUNDS.imageDimPx.max ||
    !Number.isFinite(params.imageHeightPx) ||
    params.imageHeightPx < CAMERA_PARAM_BOUNDS.imageDimPx.min ||
    params.imageHeightPx > CAMERA_PARAM_BOUNDS.imageDimPx.max
  ) {
    errors.push(
      `Image dimensions must be between ${CAMERA_PARAM_BOUNDS.imageDimPx.min} and ${CAMERA_PARAM_BOUNDS.imageDimPx.max} px.`
    );
  }
  if (
    !Number.isFinite(params.focalLengthPx) ||
    params.focalLengthPx < CAMERA_PARAM_BOUNDS.focalLengthPx.min ||
    params.focalLengthPx > CAMERA_PARAM_BOUNDS.focalLengthPx.max
  ) {
    errors.push(
      `Focal length must be between ${CAMERA_PARAM_BOUNDS.focalLengthPx.min} and ${CAMERA_PARAM_BOUNDS.focalLengthPx.max} px.`
    );
  }
  if (
    !Number.isFinite(params.pixelX) ||
    params.pixelX < 0 ||
    params.pixelX > params.imageWidthPx ||
    !Number.isFinite(params.pixelY) ||
    params.pixelY < 0 ||
    params.pixelY > params.imageHeightPx
  ) {
    errors.push("Target pixel (X, Y) must lie within the image width and height.");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Strips ASCII control characters and trims text inputs safely before storage/display.
 */
export function sanitizeTextInput(value: string, maxLength = 500): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLength);
}

/**
 * Prevents spreadsheet formula injection (CSV injection) by neutralizing cells starting with =, +, -, @, tab, or CR.
 */
export function sanitizeCsvFormulaCell(val: string | number | null | undefined): string {
  const raw = val === null || val === undefined ? "" : String(val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (safe.includes(",") || safe.includes('"') || safe.includes("\n") || safe.includes("\r")) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
