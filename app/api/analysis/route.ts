import { handleAnalysisRequest } from "../../../lib/analysis/endpoint.ts";

export async function POST(request: Request): Promise<Response> {
  return handleAnalysisRequest(request);
}
