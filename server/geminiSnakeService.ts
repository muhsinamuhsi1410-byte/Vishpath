import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type SnakeIdentificationStatus =
  | 'POSSIBLE_MATCH'
  | 'UNCERTAIN'
  | 'UNKNOWN'
  | 'NOT_A_SNAKE';

export interface SnakeIdentificationResult {
  is_snake_visible: boolean;
  possible_species: string;
  scientific_name: string;
  alternative_possible_species: string[];
  visible_identifying_features: string[];
  identification_limitations: string[];
  result_status: SnakeIdentificationStatus;
  model_used: string;
  analyzed_at: string;
}

export const GEMINI_VISION_MODEL = 'gemini-4-hydrogen';

const ALLOWED_STATUSES: SnakeIdentificationStatus[] = [
  'POSSIBLE_MATCH',
  'UNCERTAIN',
  'UNKNOWN',
  'NOT_A_SNAKE',
];

const SNAKE_SYSTEM_INSTRUCTION = `You are a careful herpetology image-analysis assistant for VishPath, an Indian snakebite emergency awareness tool.

CRITICAL RULES:
1. Examine ONLY the actual uploaded image. Never invent features that are not clearly visible.
2. Prioritise visual evaluation for Indian snake species, especially the Indian Big Four when visible traits genuinely support them:
   - Indian Cobra (Naja naja)
   - Common Krait (Bungarus caeruleus)
   - Russell's Viper (Daboia russelii)
   - Saw-scaled Viper (Echis carinatus)
3. Do NOT force a Big Four match. If the snake looks like another Indian species (for example Indian Rat Snake / Ptyas mucosa, Checkered Keelback / Fowlea piscator, Common Wolf Snake / Lycodon aulicus, Green Pit Viper, Indian Rock Python, etc.), report that species.
4. If the image clearly shows NO snake (for example household objects, people, landscapes, pets, or text), set is_snake_visible to false, result_status to "NOT_A_SNAKE", possible_species to "No snake clearly visible", and scientific_name to "".
5. If the image is blurry, dark, distant, cropped, occluded, low-resolution, or lacks diagnostic scale/head/pattern details (including when a faint or partial snake-like shape cannot be confirmed), set result_status to "UNCERTAIN" or "UNKNOWN" instead of guessing a species.
6. NEVER include confidence percentages or probabilities anywhere in the output.
7. NEVER claim scientific confirmation.
8. NEVER provide medical diagnosis, never declare a snakebite safe, never tell anyone whether they need antivenom, and never discourage immediate emergency hospital care.
9. Keep every array concise (2 to 5 clear, plain-language points).`;

const SNAKE_USER_PROMPT =
  'Analyse this photograph for possible visual identification of an Indian snake species. Return strictly valid JSON matching the schema. Be conservative: if the image clearly contains no snake return NOT_A_SNAKE; if details are too blurry, dark, partial, or ambiguous return UNCERTAIN or UNKNOWN.';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add a valid Gemini API key in Settings > Secrets (or server environment variables) to enable AI snake image analysis.'
    );
    (err as Error & { code?: string; statusCode?: number }).code = 'API_KEY_MISSING';
    (err as Error & { code?: string; statusCode?: number }).statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeText(value: unknown): string {
  if (typeof value !== 'string') return '';
  // Strip any accidental fabricated percentage claims like "(85%)" or "90% confidence"
  return value
    .replace(/\b\d{1,3}\s*%\s*(?:confidence|certainty|probability|match|likely)?/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function sanitizeStringArray(value: unknown, maxItems = 6): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => sanitizeText(item))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function parseJsonSafely(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Parsed JSON is not an object.');
    }
    return parsed as Record<string, unknown>;
  } catch {
    const err = new Error(
      'The Gemini API returned an unreadable structured response. Please try again with a clearer image.'
    );
    (err as Error & { code?: string; statusCode?: number }).code = 'INVALID_AI_JSON';
    (err as Error & { code?: string; statusCode?: number }).statusCode = 502;
    throw err;
  }
}

function normalizeModelOutput(rawJsonText: string): SnakeIdentificationResult {
  const parsed = parseJsonSafely(rawJsonText);

  const isSnakeVisible = Boolean(parsed.is_snake_visible);
  const rawStatus = typeof parsed.result_status === 'string' ? parsed.result_status.trim() : '';

  let resultStatus: SnakeIdentificationStatus = ALLOWED_STATUSES.includes(
    rawStatus as SnakeIdentificationStatus
  )
    ? (rawStatus as SnakeIdentificationStatus)
    : 'UNKNOWN';

  // Resolve contradictory model output without erasing genuine UNCERTAIN/UNKNOWN judgements
  if (!isSnakeVisible && resultStatus === 'POSSIBLE_MATCH') {
    resultStatus = 'NOT_A_SNAKE';
  }

  let possibleSpecies = sanitizeText(parsed.possible_species);
  let scientificName = sanitizeText(parsed.scientific_name);

  if (resultStatus === 'NOT_A_SNAKE') {
    possibleSpecies = possibleSpecies || 'No snake clearly visible in this image';
    scientificName = '';
  } else if (resultStatus === 'UNKNOWN') {
    possibleSpecies = possibleSpecies || 'Cannot identify species from this image';
    scientificName = '';
  } else if (!possibleSpecies) {
    possibleSpecies = 'Unidentified snake (visual features unclear)';
    resultStatus = 'UNCERTAIN';
  }

  const alternativeSpecies =
    resultStatus === 'NOT_A_SNAKE'
      ? []
      : sanitizeStringArray(parsed.alternative_possible_species, 5);

  const visibleFeatures = sanitizeStringArray(parsed.visible_identifying_features, 6);
  const limitations = sanitizeStringArray(parsed.identification_limitations, 6);

  if (limitations.length === 0) {
    limitations.push(
      'Single-image identification cannot verify all anatomical scale patterns and may be inaccurate.'
    );
  }

  return {
    is_snake_visible: isSnakeVisible,
    possible_species: possibleSpecies,
    scientific_name: scientificName,
    alternative_possible_species: alternativeSpecies,
    visible_identifying_features: visibleFeatures,
    identification_limitations: limitations,
    result_status: resultStatus,
    model_used: GEMINI_VISION_MODEL,
    analyzed_at: new Date().toISOString(),
  };
}

/**
 * Sends a real user-uploaded image to the Gemini multimodal API and parses
 * the structured non-diagnostic response. Never returns hardcoded or simulated guesses.
 */
export async function identifySnakeWithGemini(
  imageBase64: string,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp',
  timeoutMs = 55000
): Promise<SnakeIdentificationResult> {
  const ai = createGeminiClient();

  const requestPromise = ai.models.generateContent({
    model: GEMINI_VISION_MODEL,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        {
          text: SNAKE_USER_PROMPT,
        },
      ],
    },
    config: {
      systemInstruction: SNAKE_SYSTEM_INSTRUCTION,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.LOW,
      },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          is_snake_visible: {
            type: Type.BOOLEAN,
            description: 'True only if a snake is clearly visible in the uploaded photograph.',
          },
          possible_species: {
            type: Type.STRING,
            description:
              'Common name of possible Indian snake species, or "Cannot identify from available image", or "No snake clearly visible".',
          },
          scientific_name: {
            type: Type.STRING,
            description:
              'Scientific name only when visual evidence supports a possible species; empty string otherwise.',
          },
          alternative_possible_species: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              'Other Indian snake species with similar appearance that could be confused with the snake in this photo.',
          },
          visible_identifying_features: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              'Concrete visual traits actually observed in the photograph (body pattern, head shape, colouration, scales, etc.).',
          },
          identification_limitations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              'Specific reasons identification may be uncertain (lighting, blur, distance, hidden head/tail, lookalike species).',
          },
          result_status: {
            type: Type.STRING,
            enum: ['POSSIBLE_MATCH', 'UNCERTAIN', 'UNKNOWN', 'NOT_A_SNAKE'],
            description: 'Overall visual analysis status without confidence percentages.',
          },
        },
        required: [
          'is_snake_visible',
          'possible_species',
          'scientific_name',
          'alternative_possible_species',
          'visible_identifying_features',
          'identification_limitations',
          'result_status',
        ],
      },
    },
  });

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      const err = new Error('AI image analysis timed out. Please try again or seek emergency care immediately.');
      (err as Error & { code?: string; statusCode?: number }).code = 'TIMEOUT';
      (err as Error & { code?: string; statusCode?: number }).statusCode = 504;
      reject(err);
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([requestPromise, timeoutPromise]);
    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      const err = new Error('The Gemini API returned an empty response. Please try another clear photograph.');
      (err as Error & { code?: string; statusCode?: number }).code = 'EMPTY_RESPONSE';
      (err as Error & { code?: string; statusCode?: number }).statusCode = 502;
      throw err;
    }

    return normalizeModelOutput(rawText);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
