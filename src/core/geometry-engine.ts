export interface GeometryRequest {
  type: string;
  params: Record<string, number | string>;
}

export interface GeometryBoundingBox {
  x: number;
  y: number;
  z: number;
}

export interface GeometryMeta {
  volume: number;
  bbox: GeometryBoundingBox;
  sha256: string;
  solidCount?: number;
  faceCount?: number;
  isValid?: boolean;
  engine?: string;
}

export interface GeometryExpectedMeta {
  thickness?: number;
  thickness_mm?: number;
  minVolume?: number;
  toleranceMm?: number;
}

export interface GeometryResult {
  success: boolean;
  stepPath: string;
  metaPath: string;
  meta: GeometryMeta;
  error?: string;
}

export interface GeometryEngine {
  generatePart(request: GeometryRequest): Promise<GeometryResult>;
  validateStep(stepPath: string, expectedMeta: GeometryExpectedMeta): Promise<boolean>;
}

export interface PrevaylerBatchState {
  items?: Array<{
    status?: string;
    stepVucHash?: string;
  }>;
}
