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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB safe limit
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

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

  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';
  const status = errObj?.status || errObj?.statusCode || 500;

  if (status === 400 || rawMessage.includes('API_KEY_INVALID')) {
    return {
      statusCode: 400,
      code: 'API_KEY_OR_REQUEST_INVALID',
      message:
        'The Gemini API rejected the request or API key. Check your GEMINI_API_KEY in Settings > Secrets and verify the uploaded image is valid.',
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

  // Handle oversized JSON payloads gracefully
  app.use(
    (
      err: { type?: string; status?: number },
      _req: express.Request,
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
