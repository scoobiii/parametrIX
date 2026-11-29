import fs from 'node:fs/promises';

export interface StepThreeMesh {
  name: string;
  positions: number[];
  indices: number[];
  normals: number[];
}

interface OcctImportMesh {
  name?: string;
  attributes?: {
    position?: { array?: ArrayLike<number> };
    normal?: { array?: ArrayLike<number> };
  };
  index?: { array?: ArrayLike<number> };
}

interface OcctImportResult {
  success?: boolean;
  meshes?: OcctImportMesh[];
}

interface OcctRuntime {
  ReadStepFile(buffer: Uint8Array, params: Record<string, unknown> | null): OcctImportResult;
}

export type OcctLoaderFn = () => Promise<OcctRuntime>;

let occtRuntimePromise: Promise<OcctRuntime> | null = null;

async function defaultOcctLoader(): Promise<OcctRuntime> {
  if (!occtRuntimePromise) {
    occtRuntimePromise = (async () => {
      const mod = (await import('occt-import-js')) as unknown as {
        default?: () => Promise<OcctRuntime>;
      };
      const initFn = mod.default as () => Promise<OcctRuntime>;
      return initFn();
    })();
  }
  return occtRuntimePromise;
}

export async function convertStepBufferToThreeJS(
  fileBuffer: Uint8Array,
  loader: OcctLoaderFn = defaultOcctLoader
): Promise<StepThreeMesh[]> {
  const occt = await loader();
  const result = occt.ReadStepFile(fileBuffer, {
    linearUnit: 'millimeter',
    linearDeflectionType: 'bounding_box_ratio',
    linearDeflection: 0.0025,
    angularDeflection: 0.4,
  });

  if (!result.success || !Array.isArray(result.meshes) || result.meshes.length === 0) {
    throw new Error('Falha ao converter STEP');
  }

  return result.meshes.map((mesh, idx) => ({
    name: mesh.name || `step_solid_${idx + 1}`,
    positions: Array.from(mesh.attributes?.position?.array ?? []),
    indices: Array.from(mesh.index?.array ?? []),
    normals: Array.from(mesh.attributes?.normal?.array ?? []),
  }));
}

export async function convertStepToThreeJS(
  stepPath: string,
  loader: OcctLoaderFn = defaultOcctLoader
): Promise<StepThreeMesh[]> {
  const fileBuffer = await fs.readFile(stepPath);
  return convertStepBufferToThreeJS(new Uint8Array(fileBuffer), loader);
}
