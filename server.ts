import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { GoogleGenAI, type GroundingChunk } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const MODEL_NAME = 'gemini-3-flash-preview';

interface SafeMapsGroundingChunk {
  maps?: {
    uri?: string;
    title?: string;
  };
}

class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new HttpError(
      500,
      '서버에 Gemini API 키가 설정되지 않았습니다. Settings > Secrets 패널에서 키를 확인해주세요.',
    );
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

function parseNonEmptyString(value: unknown, fieldLabel: string, maxLength: number): string {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${fieldLabel} 값이 올바르지 않습니다.`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new HttpError(400, `${fieldLabel} 값을 입력해주세요.`);
  }
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${fieldLabel} 값은 ${maxLength}자 이하로 입력해주세요.`);
  }
  return trimmed;
}

function parseOptionalLocation(value: unknown): { lat: number; lng: number } | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'object') {
    throw new HttpError(400, '위치 정보가 올바르지 않습니다.');
  }
  const { lat, lng } = value as { lat?: unknown; lng?: unknown };
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    throw new HttpError(400, '위치 좌표가 올바르지 않습니다.');
  }
  return { lat, lng };
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeGroundingChunks(chunks: GroundingChunk[] | undefined): SafeMapsGroundingChunk[] {
  if (!Array.isArray(chunks)) {
    return [];
  }

  const result: SafeMapsGroundingChunk[] = [];
  for (const chunk of chunks) {
    const uri = typeof chunk?.maps?.uri === 'string' && isSafeHttpUrl(chunk.maps.uri)
      ? chunk.maps.uri
      : undefined;
    const title = typeof chunk?.maps?.title === 'string' ? chunk.maps.title : undefined;
    if (uri || title) {
      result.push({ maps: { uri, title } });
    }
  }
  return result;
}

function formatErrorResponse(error: unknown): { status: number; message: string } {
  if (error instanceof HttpError) {
    return { status: error.status, message: error.message };
  }

  const errObj = error as { status?: number; message?: string; code?: number } | null;
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : '';
  const statusCode =
    typeof errObj?.status === 'number'
      ? errObj.status
      : typeof errObj?.code === 'number'
        ? errObj.code
        : 500;

  if (statusCode === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: statusCode === 403 ? 403 : 400,
      message: 'API 키를 확인해주세요. Settings > Secrets 패널에서 설정된 키를 점검할 수 있습니다.',
    };
  }

  if (statusCode === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: '요청 한도를 초과했습니다. 잠시 후 다시 시도하거나 Settings > Secrets 패널에서 결제 계정이 연결된 키를 확인해주세요.',
    };
  }

  if (statusCode === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: '요청한 AI 모델을 찾을 수 없습니다.',
    };
  }

  return {
    status: 500,
    message: '요청을 처리하는 중 서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
  };
}

function handleApiError(res: Response, error: unknown, context: string): void {
  const { status, message } = formatErrorResponse(error);
  console.error(`[${context}] error (${status}):`, error instanceof Error ? error.message : 'Unknown error');
  res.status(status).json({ error: message });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/restaurants', async (req: Request, res: Response) => {
    try {
      const country = parseNonEmptyString(req.body?.country, '국가', 100);
      const category = parseNonEmptyString(req.body?.category, '카테고리', 100);
      const location = parseOptionalLocation(req.body?.location);

      const ai = getAiClient();
      const prompt = `${country}에 있는 최고의 ${category} 맛집 5곳을 추천해줘. 각 맛집의 이름, 주소, 평점, 그리고 간단한 특징을 포함해서 한국어로 설명해줘.`;

      const config: {
        tools: Array<{ googleMaps: Record<string, never> }>;
        toolConfig?: {
          retrievalConfig: {
            latLng: {
              latitude: number;
              longitude: number;
            };
          };
        };
      } = {
        tools: [{ googleMaps: {} }],
      };

      if (location) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: location.lat,
              longitude: location.lng,
            },
          },
        };
      }

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config,
      });

      const groundingChunks = sanitizeGroundingChunks(
        response.candidates?.[0]?.groundingMetadata?.groundingChunks,
      );

      res.json({
        text: response.text || '',
        groundingChunks,
      });
    } catch (error) {
      handleApiError(res, error, 'POST /api/restaurants');
    }
  });

  app.post('/api/reviews/analyze', async (req: Request, res: Response) => {
    try {
      const restaurantName = parseNonEmptyString(req.body?.restaurantName, '식당 이름', 150);
      const country = parseNonEmptyString(req.body?.country, '국가', 100);

      const ai = getAiClient();
      const prompt = `${country}에 위치한 '${restaurantName}' 식당의 사용자 리뷰들을 분석해서 요약해줘. 장점과 단점을 명확히 구분하고, 종합적인 별점(5점 만점)을 한국어로 알려줘.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      res.json({
        text: response.text || '리뷰를 분석할 수 없습니다.',
      });
    } catch (error) {
      handleApiError(res, error, 'POST /api/reviews/analyze');
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: '요청한 API 경로를 찾을 수 없습니다.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
