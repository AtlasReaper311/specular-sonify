/**
 * cors.js :: worker-meta-kit v2.1.0 :: the CORS convention.
 *
 * One allowlist, one behaviour:
 *
 *   - The request Origin is reflected only when it is on the allowlist.
 *     There is no wildcard mode, and an empty allowlist allows nothing.
 *   - Vary: Origin is always present, so a cache never replays one
 *     origin's response to another.
 *   - Allow-Methods, Allow-Headers, Expose-Headers and Max-Age are
 *     emitted only when you ask for them, so adopting this module in a
 *     Worker that already sets CORS does not change its headers unless
 *     you want it to.
 *
 * Usage:
 *
 *   import { corsHeaders, preflight, parseOrigins } from "./cors.js";
 *
 *   const cors = { allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS) };
 *   if (request.method === "OPTIONS") return preflight(request, cors);
 *   return Response.json(body, { headers: corsHeaders(request, cors) });
 */

/**
 * Turn a comma-separated string (typically env.ALLOWED_ORIGINS) into a
 * clean list. Blank entries, "*" and "null" are dropped on purpose: a
 * wildcard defeats the allowlist, and the literal "null" origin is sent
 * by sandboxed iframes and local files, so it is never a safe default.
 *
 * @param {string|undefined} value
 * @returns {string[]}
 */
export function parseOrigins(value) {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "" && s !== "*" && s !== "null");
}

/**
 * @typedef {object} CorsOptions
 * @property {string[]|string} [allowedOrigins] - list, or a comma string
 * @property {string} [methods] - Access-Control-Allow-Methods
 * @property {string} [allowHeaders] - Access-Control-Allow-Headers
 * @property {string} [exposeHeaders] - Access-Control-Expose-Headers
 * @property {number} [maxAge] - Access-Control-Max-Age, seconds
 * @property {boolean} [onlyWhenAllowed] - when true, methods, allowHeaders,
 *   exposeHeaders and maxAge are emitted only for an allowlisted origin.
 *   Default false: they are emitted for every caller. Use true to keep a
 *   Worker whose existing responses grant nothing to unlisted origins
 *   byte-identical after it adopts this module.
 */

/**
 * Headers to merge into a response.
 *
 * @param {Request} request
 * @param {CorsOptions} [options]
 * @returns {Record<string,string>}
 */
export function corsHeaders(request, options = {}) {
  const allowed = Array.isArray(options.allowedOrigins)
    ? options.allowedOrigins
    : parseOrigins(options.allowedOrigins);
  const origin = request.headers.get("Origin");
  const headers = { Vary: "Origin" };
  const isAllowed = Boolean(origin && origin !== "null" && allowed.includes(origin));
  if (isAllowed || !options.onlyWhenAllowed) {
    addOptional(headers, options);
  }
  if (isAllowed) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function addOptional(headers, options) {
  if (options.methods) headers["Access-Control-Allow-Methods"] = options.methods;
  if (options.allowHeaders) {
    headers["Access-Control-Allow-Headers"] = options.allowHeaders;
  }
  if (options.exposeHeaders) {
    headers["Access-Control-Expose-Headers"] = options.exposeHeaders;
  }
  if (Number.isFinite(options.maxAge)) {
    headers["Access-Control-Max-Age"] = String(options.maxAge);
  }
}

/**
 * Answer an OPTIONS preflight: 204 with the CORS headers and no body.
 * An origin that is not on the allowlist gets the same 204 without
 * Access-Control-Allow-Origin, so the browser refuses the real request.
 *
 * @param {Request} request
 * @param {CorsOptions} [options]
 * @returns {Response}
 */
export function preflight(request, options = {}) {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request, {
      methods: "GET, POST, OPTIONS",
      allowHeaders: "Authorization, Content-Type",
      maxAge: 86400,
      ...options,
    }),
  });
}
