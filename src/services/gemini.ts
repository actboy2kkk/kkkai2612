export interface MapsGroundingChunk {
  maps?: {
    uri?: string;
    title?: string;
  };
}

export interface RestaurantSearchResponse {
  text: string;
  groundingChunks: MapsGroundingChunk[];
}

export interface GeoLocation {
  lat: number;
  lng: number;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Ignore JSON parse errors for non-JSON error responses
  }
  return `요청에 실패했습니다. (HTTP ${response.status})`;
}

export async function getRestaurants(
  country: string,
  category: string,
  location?: GeoLocation,
): Promise<RestaurantSearchResponse> {
  const response = await fetch('/api/restaurants', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ country, category, location }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json()) as Partial<RestaurantSearchResponse>;
  return {
    text: typeof data.text === 'string' ? data.text : '',
    groundingChunks: Array.isArray(data.groundingChunks) ? data.groundingChunks : [],
  };
}

export async function getReviewAnalysis(
  restaurantName: string,
  country: string,
): Promise<string> {
  const response = await fetch('/api/reviews/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ restaurantName, country }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json()) as { text?: string };
  return typeof data.text === 'string' && data.text ? data.text : '리뷰를 분석할 수 없습니다.';
}
