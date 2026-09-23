export type ApiErrorBody = { error: { code: string; message: string } };

const GENERIC = "Something went wrong. Try again.";

export class ApiError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
    this.name = "ApiError";
  }
}

export function route<C>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) {
        return Response.json({ error: { code: e.code, message: e.message } } satisfies ApiErrorBody, { status: e.status });
      }
      console.error(e);
      return Response.json({ error: { code: "internal", message: GENERIC } } satisfies ApiErrorBody, { status: 500 });
    }
  };
}

export async function readApiError(res: Response): Promise<ApiErrorBody["error"]> {
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object" && "error" in body) {
      const err = (body as ApiErrorBody).error;
      if (typeof err?.code === "string" && typeof err?.message === "string") return err;
    }
  } catch {
    // not JSON
  }
  return { code: `http_${res.status}`, message: GENERIC };
}
