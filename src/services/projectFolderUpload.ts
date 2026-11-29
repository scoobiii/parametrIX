import type { FormalVucCertificate, LocalProjectFolderFile } from '../types/cad';
import { verifyFormalVucAndNotify } from '../kernel/vucToastNotifier';

const MAX_RAW_UPLOAD_BYTES = 35 * 1024 * 1024;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export interface WorkspaceUploadResult {
  ok: boolean;
  userSlug?: string;
  file?: LocalProjectFolderFile;
  error?: string;
}

export async function uploadRawCadFileToWorkspace(
  file: File,
  sessionToken?: string | null
): Promise<WorkspaceUploadResult> {
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    return {
      ok: false,
      error: `Arquivo "${file.name}" excede o limite de 35 MB para upload direto.`,
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    const contentBase64 = arrayBufferToBase64(buffer);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }

    const resp = await fetch('/api/projects/folder', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        filename: file.name,
        content: contentBase64,
        encoding: 'base64',
      }),
    });

    const data = (await resp.json()) as {
      userSlug?: string;
      file?: LocalProjectFolderFile;
      formalVuc?: FormalVucCertificate;
      error?: string;
    };

    if (!resp.ok) {
      return { ok: false, error: data.error || `HTTP ${resp.status} ao salvar arquivo.` };
    }

    if (data.formalVuc) {
      void verifyFormalVucAndNotify(data.formalVuc, { domain: 'PROJECT_FOLDER_WRITE' });
    }

    return { ok: true, userSlug: data.userSlug, file: data.file };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Falha de rede ao salvar arquivo CAD no servidor.',
    };
  }
}
