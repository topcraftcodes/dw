/**
 * http-error.ts
 *
 * A typed Error carrying an HTTP status code. Client-side data hooks throw
 * this on a non-2xx response so callers (and the React Query retry policy)
 * can branch on `status` with a precise type — never `unknown`.
 */

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}
