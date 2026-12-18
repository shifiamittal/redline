import { handleAnalysisRequest } from "../../../lib/analysis/endpoint.ts";

/** In seconds, and the most Vercel's free plan allows. The model is given up on before this. */
export const maxDuration = 300;

export async function POST(request: Request): Promise<Response> {
  return handleAnalysisRequest(request);
}
