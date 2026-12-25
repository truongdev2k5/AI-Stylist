import type { MattingTarget } from "./removeBackground";

type Suggestion = { name: string; category: string; color: string; style: string };

export async function analyzeLocal(image: string, target: MattingTarget): Promise<Suggestion> {
  const photo = await (await fetch(image)).blob();
  let response: Response;
  try {
    response = await fetch("http://127.0.0.1:8765/analyze?target=" + target, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: photo,
      signal: AbortSignal.timeout(120000),
    });
  } catch {
    throw Error("Không kết nối được dịch vụ phân tích trên máy. Hãy khởi động lại tools/matting/server.py.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.name || !result?.category)
    throw Error(result?.error ?? "Dịch vụ phân tích chưa sẵn sàng.");
  return result as Suggestion;
}
