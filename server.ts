import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  GEMINI_VISION_MODEL,
  identifySnakeWithGemini,
} from './server/geminiSnakeService.ts';
import {
  getOfficialDirectoryStatus,
  syncFromAbdmHfrApi,
  syncFromDataGovInApi,
  validateAndNormalizeOfficialDataset,
} from './server/officialDirectoryService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB safe limit
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Lightweight in-memory sliding-window rate limiter for POST /api/identify-snake
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateLimitBuckets = new Map<string, number[]>();

function isRateLimited(clientKey: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (rateLimitBuckets.get(clientKey) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(clientKey, recent);
    return true;
  }

  recent.push(now);
  rateLimitBuckets.set(clientKey, recent);

  // Prevent unbounded map growth
  if (rateLimitBuckets.size > 2000) {
    for (const [key, timestamps] of rateLimitBuckets.entries()) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        rateLimitBuckets.delete(key);
      }
    }
  }
  return false;
}

/**
 * Verifies actual image file signature (magic bytes) so malformed or spoofed
 * payloads are rejected before reaching the Gemini API.
 */
function hasValidImageMagicBytes(
  buffer: Buffer,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function mapGeminiError(error: unknown): { statusCode: number; code: string; message: string } {
  const errObj = error as {
    status?: number;
    statusCode?: number;
    code?: string;
    message?: string;
  };

  if (errObj?.code === 'API_KEY_MISSING') {
    return {
      statusCode: 503,
      code: 'API_KEY_MISSING',
      message:
        errObj.message ||
        'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to enable AI snake identification.',
    };
  }

  if (errObj?.code === 'TIMEOUT') {
    return {
      statusCode: 504,
      code: 'TIMEOUT',
      message:
        errObj.message ||
        'The image analysis request timed out. Please try again or seek emergency care immediately.',
    };
  }

  if (errObj?.code === 'INVALID_AI_JSON' || errObj?.code === 'EMPTY_RESPONSE') {
    return {
      statusCode: 502,
      code: errObj.code,
      message:
        errObj.message ||
        'The AI service returned an unreadable response. Please retry or seek emergency medical care immediately.',
    };
  }

  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';
  const status = errObj?.status || errObj?.statusCode || 500;

  if (
    status === 401 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('UNAUTHENTICATED') ||
    rawMessage.toLowerCase().includes('api key not valid')
  ) {
    return {
      statusCode: 401,
      code: 'API_AUTH_ERROR',
      message:
        'Gemini API authentication failed. Verify that GEMINI_API_KEY in server configuration or Settings > Secrets is valid.',
    };
  }

  if (status === 400) {
    return {
      statusCode: 400,
      code: 'INVALID_AI_REQUEST',
      message:
        'The Gemini API rejected the image request. Verify the photograph is a valid JPEG, PNG, or WebP file and try again.',
    };
  }

  if (status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      statusCode: 403,
      code: 'PERMISSION_DENIED',
      message:
        'Gemini API access was denied. Check that your GEMINI_API_KEY in Settings > Secrets has permission to use this model.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      statusCode: 429,
      code: 'RATE_LIMITED',
      message:
        'Gemini API quota or rate limit was reached. Wait briefly and try again, or seek emergency care immediately without waiting for AI analysis.',
    };
  }

  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      statusCode: 502,
      code: 'MODEL_UNAVAILABLE',
      message: `The configured Gemini vision model (${GEMINI_VISION_MODEL}) is currently unavailable. Please contact the administrator.`,
    };
  }

  return {
    statusCode: 502,
    code: 'UPSTREAM_AI_ERROR',
    message:
      'Unable to complete AI image analysis due to an upstream service error. Do not wait for AI results in an emergency—seek medical care immediately.',
  };
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (preserve iframe embedding compatibility)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Never cache API responses or user-submitted photo analysis results
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Safe body limit accommodating up to 8 MB raw image encoded as base64
  app.use(express.json({ limit: '12mb' }));

  // Lightweight health/capability endpoint (never exposes secrets)
  app.get('/api/health', (_req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    res.json({
      status: 'ok',
      aiConfigured: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY'),
      model: GEMINI_VISION_MODEL,
    });
  });

  // Server-side multimodal snake identification endpoint (in-memory only, no permanent image storage)
  app.post('/api/identify-snake', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        error:
          'Too many image identification requests in a short period. Please wait a minute and try again, or seek emergency medical care immediately.',
      });
      return;
    }

    try {
      const { imageBase64, mimeType } = (req.body ?? {}) as {
        imageBase64?: unknown;
        mimeType?: unknown;
      };

      if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          code: 'INVALID_MIME_TYPE',
          error: 'Unsupported image format. Please upload a JPEG, PNG, or WebP photograph.',
        });
        return;
      }

      if (typeof imageBase64 !== 'string' || imageBase64.trim().length < 32) {
        res.status(400).json({
          code: 'MISSING_IMAGE',
          error: 'No valid image payload was provided.',
        });
        return;
      }

      const cleanedBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
      if (!/^[A-Za-z0-9+/=\r\n]+$/.test(cleanedBase64)) {
        res.status(400).json({
          code: 'INVALID_BASE64',
          error: 'Image data is malformed. Please select or capture the photograph again.',
        });
        return;
      }

      const imageBuffer = Buffer.from(cleanedBase64, 'base64');
      if (imageBuffer.length === 0 || imageBuffer.length > MAX_IMAGE_BYTES) {
        res.status(413).json({
          code: 'IMAGE_TOO_LARGE',
          error: 'Image exceeds the 8 MB upload limit. Please use a smaller photograph.',
        });
        return;
      }

      const typedMime = mimeType as 'image/jpeg' | 'image/png' | 'image/webp';
      if (!hasValidImageMagicBytes(imageBuffer, typedMime)) {
        res.status(400).json({
          code: 'CORRUPT_OR_INVALID_IMAGE',
          error: 'The uploaded file does not appear to be a valid JPEG, PNG, or WebP image.',
        });
        return;
      }

      const analysis = await identifySnakeWithGemini(cleanedBase64, typedMime);
      res.status(200).json(analysis);
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.statusCode).json({
        code: mapped.code,
        error: mapped.message,
      });
    }
  });

  // Official India Hospital Directory integration status (never exposes secrets)
  app.get('/api/directory/status', (_req, res) => {
    res.json(getOfficialDirectoryStatus());
  });

  // Secure server-side validation & deduplication for official CSV/JSON datasets (ABDM HFR, data.gov.in, State Health Dept)
  app.post('/api/directory/validate-import', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`dir-import:${clientIp}`)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Too many directory import requests. Please wait a minute and try again.',
      });
      return;
    }

    try {
      const { content, format, existingFacilityIds, existingCompositeKeys } = (req.body ?? {}) as {
        content?: unknown;
        format?: unknown;
        existingFacilityIds?: unknown;
        existingCompositeKeys?: unknown;
      };

      if (format !== 'json' && format !== 'csv') {
        res.status(400).json({
          code: 'INVALID_FORMAT',
          error: 'Dataset format must be "json" or "csv".',
        });
        return;
      }

      if (typeof content !== 'string' || content.trim().length === 0) {
        res.status(400).json({
          code: 'EMPTY_DATASET',
          error: 'Uploaded official dataset file is empty.',
        });
        return;
      }

      if (Buffer.byteLength(content, 'utf8') > 5 * 1024 * 1024) {
        res.status(413).json({
          code: 'DATASET_TOO_LARGE',
          error: 'Dataset exceeds the 5 MB limit. Split large nationwide files by state or district.',
        });
        return;
      }

      const result = validateAndNormalizeOfficialDataset(content, format, {
        facilityIds: Array.isArray(existingFacilityIds)
          ? existingFacilityIds.filter((x): x is string => typeof x === 'string')
          : [],
        compositeKeys: Array.isArray(existingCompositeKeys)
          ? existingCompositeKeys.filter((x): x is string => typeof x === 'string')
          : [],
      });

      res.status(200).json(result);
    } catch (err) {
      res.status(400).json({
        code: 'INVALID_DATASET',
        error:
          err instanceof Error
            ? err.message
            : 'Unable to parse or validate official hospital dataset.',
      });
    }
  });

  // Authorised ABDM HFR API sync endpoint (fails honestly with 503 if credentials/approval are missing)
  app.post('/api/directory/sync/abdm-hfr', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`dir-abdm:${clientIp}`)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Too many ABDM HFR sync requests. Please wait a minute and try again.',
      });
      return;
    }

    try {
      const { state, district, facilityName, existingFacilityIds } = (req.body ?? {}) as {
        state?: unknown;
        district?: unknown;
        facilityName?: unknown;
        existingFacilityIds?: unknown;
      };

      const result = await syncFromAbdmHfrApi({
        state: typeof state === 'string' ? state.trim() : undefined,
        district: typeof district === 'string' ? district.trim() : undefined,
        facilityName: typeof facilityName === 'string' ? facilityName.trim() : undefined,
        existingFacilityIds: Array.isArray(existingFacilityIds)
          ? existingFacilityIds.filter((x): x is string => typeof x === 'string')
          : [],
      });
      res.status(200).json(result);
    } catch (err) {
      const e = err as Error & { code?: string; statusCode?: number };
      res.status(e.statusCode || 502).json({
        code: e.code || 'ABDM_SYNC_ERROR',
        error:
          e.message ||
          'ABDM HFR sync failed. Verify server credentials and NHA M4 HFR access approval.',
      });
    }
  });

  // Official data.gov.in National Hospital Directory API sync endpoint (fails honestly with 503 if credentials missing)
  app.post('/api/directory/sync/data-gov', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(`dir-ogd:${clientIp}`)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Too many data.gov.in sync requests. Please wait a minute and try again.',
      });
      return;
    }

    try {
      const { state, district, limit, offset, existingFacilityIds } = (req.body ?? {}) as {
        state?: unknown;
        district?: unknown;
        limit?: unknown;
        offset?: unknown;
        existingFacilityIds?: unknown;
      };

      const result = await syncFromDataGovInApi({
        state: typeof state === 'string' ? state.trim() : undefined,
        district: typeof district === 'string' ? district.trim() : undefined,
        limit: typeof limit === 'number' ? limit : undefined,
        offset: typeof offset === 'number' ? offset : undefined,
        existingFacilityIds: Array.isArray(existingFacilityIds)
          ? existingFacilityIds.filter((x): x is string => typeof x === 'string')
          : [],
      });
      res.status(200).json(result);
    } catch (err) {
      const e = err as Error & { code?: string; statusCode?: number };
      res.status(e.statusCode || 502).json({
        code: e.code || 'DATA_GOV_SYNC_ERROR',
        error:
          e.message ||
          'data.gov.in National Hospital Directory sync failed. Check server API key and resource ID.',
      });
    }
  });

  // Explicit 404 JSON response for any unknown /api/* endpoint
  app.all('/api/*', (_req, res) => {
    res.status(404).json({
      code: 'NOT_FOUND',
      error: 'Requested API endpoint does not exist.',
    });
  });

  // Sanitized JSON error middleware (oversized payload, malformed JSON, unexpected API errors)
  app.use(
    (
      err: { type?: string; status?: number },
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        res.status(413).json({
          code: 'IMAGE_TOO_LARGE',
          error: 'Image exceeds the maximum 8 MB upload limit. Please choose a smaller image.',
        });
        return;
      }
      if (err?.type === 'entity.parse.failed' || err?.status === 400) {
        res.status(400).json({
          code: 'INVALID_JSON',
          error: 'Malformed JSON request payload.',
        });
        return;
      }
      if (req.path.startsWith('/api/')) {
        res.status(500).json({
          code: 'INTERNAL_SERVER_ERROR',
          error: 'An unexpected server error occurred. Please try again.',
        });
        return;
      }
      next(err);
    }
  );

  // Mount Vite middleware in development or static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VishPath server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VishPath server:', err);
  process.exit(1);
});
