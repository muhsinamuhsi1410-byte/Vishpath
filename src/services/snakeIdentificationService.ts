import type { SnakeAiHealthStatus, SnakeIdentificationResult } from '../types';

export class SnakeIdentificationApiError extends Error {
  code: string;
  statusCode: number;

  constructor(message: string, code: string, statusCode: number) {
    super(message);
    this.name = 'SnakeIdentificationApiError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Checks whether the server-side Gemini API integration is configured.
 * Never exposes API credentials.
 */
export async function fetchAiHealthStatus(): Promise<SnakeAiHealthStatus | null> {
  try {
    const response = await fetch('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<SnakeAiHealthStatus>;
    if (typeof data.aiConfigured !== 'boolean' || typeof data.model !== 'string') {
      return null;
    }
    return {
      status: data.status ?? 'ok',
      aiConfigured: data.aiConfigured,
      model: data.model,
    };
  } catch {
    return null;
  }
}

function readFileAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Unable to read the selected image file.'));
        return;
      }
      const commaIndex = reader.result.indexOf(',');
      const base64 = commaIndex >= 0 ? reader.result.slice(commaIndex + 1) : reader.result;
      if (!base64) {
        reject(new Error('Image file appears empty or unreadable.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => {
      reject(new Error('Failed to read the selected image file. Please try again.'));
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Sends the actual user-uploaded or camera-captured photograph to the server-side
 * Gemini multimodal vision endpoint (/api/identify-snake).
 * Never returns simulated, static, or fallback species guesses.
 */
export async function analyzeSnakeImage(
  file: File,
  signal?: AbortSignal
): Promise<SnakeIdentificationResult> {
  const imageBase64 = await readFileAsBase64(file);

  let response: Response;
  try {
    response = await fetch('/api/identify-snake', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        imageBase64,
        mimeType: file.type,
      }),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new SnakeIdentificationApiError(
        'Analysis was cancelled before completion.',
        'ABORTED',
        0
      );
    }
    throw new SnakeIdentificationApiError(
      'Network error while contacting the VishPath AI server. Check your internet connection or seek emergency medical care immediately.',
      'NETWORK_ERROR',
      0
    );
  }

  let payload: Record<string, unknown> | null = null;
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorMessage =
      typeof payload?.error === 'string' && payload.error.trim().length > 0
        ? payload.error
        : `AI image analysis failed (HTTP ${response.status}). Do not wait for AI results in an emergency.`;
    const errorCode =
      typeof payload?.code === 'string' && payload.code.trim().length > 0
        ? payload.code
        : 'API_ERROR';
    throw new SnakeIdentificationApiError(errorMessage, errorCode, response.status);
  }

  if (
    !payload ||
    typeof payload.is_snake_visible !== 'boolean' ||
    typeof payload.possible_species !== 'string' ||
    typeof payload.result_status !== 'string'
  ) {
    throw new SnakeIdentificationApiError(
      'Received an unexpected response format from the AI identification service.',
      'INVALID_RESPONSE',
      502
    );
  }

  return payload as unknown as SnakeIdentificationResult;
}
