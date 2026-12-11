export * as ProviderPackages from "./provider-packages.js"

import { AISDKNative } from "./aisdk-native.js"
import {
  GENERATED_PROVIDER_PACKAGES,
  type AuthKind,
  type GeneratedProviderPackage,
  type ModelKind,
  type UrlBehavior,
} from "./provider-packages.generated.js"

export type { AuthKind, GeneratedProviderPackage, ModelKind, UrlBehavior }
export type Spec = GeneratedProviderPackage

/**
 * Legacy `@opencode/ai/providers/*` paths removed from `@opencode/ai` that existing user configs,
 * Copilot routes, and catalogs may still name. Each maps to its replacement generated entrypoint.
 */
export const aliases: Readonly<Record<string, string>> = {
  "@opencode/ai/providers/openai-compatible-responses": "@opencode/ai/providers/openai-compatible/responses",
}

/** Native `@opencode/ai/providers/*` entrypoints bundled with Core and loadable by name from config. */
export const all: ReadonlySet<string> = new Set([
  ...Object.keys(GENERATED_PROVIDER_PACKAGES),
  ...Object.keys(aliases),
])

function resolveExact(specifier: string | undefined): string | undefined {
  if (specifier === undefined) return undefined
  return Object.hasOwn(aliases, specifier) ? aliases[specifier] : specifier
}

/** Generated metadata for an exact bundled `@opencode/ai/providers/*` specifier (plus legacy aliases). */
export function get(specifier: string | undefined): GeneratedProviderPackage | undefined {
  const key = resolveExact(specifier)
  if (key === undefined || !Object.hasOwn(GENERATED_PROVIDER_PACKAGES, key)) return undefined
  return GENERATED_PROVIDER_PACKAGES[key]
}

export function has(specifier: string | undefined): boolean {
  return get(specifier) !== undefined
}

/** Lazy module loader for a bundled `@opencode/ai/providers/*` specifier (accepts old `@opencode-ai/ai/` scope). */
export function load(specifier: string): (() => Promise<unknown>) | undefined {
  return get(AISDKNative.packageName(specifier))?.load
}

// Explicit keyless allowlist matching pre-refactor `model-resolver.ts` behavior exactly so enabling a provider
// without a key never newly suppresses auth on media or other subpaths (e.g. `google/images`, `google/speech`).
// Every entry is still gated by derived `auth` (`api-key` | `auth-token`), so Bedrock/Vertex can never be keyless.
const KEYLESS_ALLOWLIST: ReadonlySet<string> = new Set([
  "@opencode/ai/providers/anthropic",
  "@opencode/ai/providers/anthropic-compatible",
  "@opencode/ai/providers/baseten",
  "@opencode/ai/providers/cerebras",
  "@opencode/ai/providers/cloudflare-ai-gateway",
  "@opencode/ai/providers/cloudflare-workers-ai",
  "@opencode/ai/providers/deepinfra",
  "@opencode/ai/providers/deepseek",
  "@opencode/ai/providers/fireworks",
  "@opencode/ai/providers/google",
  "@opencode/ai/providers/google/interactions",
  "@opencode/ai/providers/groq",
  "@opencode/ai/providers/mistral",
  "@opencode/ai/providers/openai-compatible",
  "@opencode/ai/providers/openai-compatible/decisions",
  "@opencode/ai/providers/openai-compatible/transcriptions",
  "@opencode/ai/providers/openrouter",
  "@opencode/ai/providers/togetherai",
  "@opencode/ai/providers/vercel-ai-gateway",
  "@opencode/ai/providers/xai",
])

/**
 * Whether an enabled provider without credentials gets `apiKey: false` (keyless host).
 * Derived `auth` guarantees only API-key/auth-token packages qualify; `openai`/`azure` allow all subpaths,
 * while other providers stay scoped to `KEYLESS_ALLOWLIST` for exact parity with pre-refactor behavior.
 */
export function usesAPIKeyAuth(specifier: string | undefined): boolean {
  const name = AISDKNative.packageName(specifier)
  if (name === undefined) return false
  const spec = get(name)
  if (!spec || (spec.auth !== "api-key" && spec.auth !== "auth-token")) return false
  if (spec.provider === "openai" || spec.provider === "azure") return true
  return KEYLESS_ALLOWLIST.has(name)
}

/** Which credential setting key receives an OAuth token for a normalized `@opencode/ai` specifier. */
export function oauthTokenKey(specifier: string): "authToken" | "accessToken" | "apiKey" {
  // Preserve pre-refactor behavior for the legacy hyphenated path until a separate fix updates it.
  if (specifier === "@opencode/ai/providers/google-vertex-messages") return "apiKey"
  const auth = get(specifier)?.auth
  if (auth === "auth-token") return "authToken"
  if (auth === "access-token") return "accessToken"
  return "apiKey"
}

/** Whether a bundled `@opencode/ai` package serves the given catalog model type (`chat`, `image`, `decision`, ...). */
export function serves(specifier: string | undefined, type: string): boolean {
  return get(AISDKNative.packageName(specifier))?.kind === type
}

// Core-only URL policy overrides for packages whose `@opencode/ai` factory builds a URL from settings,
// yet models.dev supplies per-model or concrete endpoint URLs that Core intentionally passes through:
// - `alibaba` (all entrypoints): models.dev publishes concrete plan/region hosts (`dashscope-intl`, `coding.dashscope`...).
// - `amazon-bedrock/mantle*`: Mantle models differ per model between `/v1` and `/openai/v1` (expanded via `${AWS_REGION}`).
// - `google-vertex/{chat,responses,mistral}`: Meta Llama uses `/publishers/meta/v1` vs `/endpoints/openapi` (expanded by Vertex plugin).
// - Legacy byte-identity list: kept as catalog-URL for now so this refactor preserves exact snapshot output;
//   follow-up fixes can drop them from this list one by one.
const CATALOG_URL_OVERRIDES: ReadonlySet<string> = new Set([
  "@opencode/ai/providers/azure",
  "@opencode/ai/providers/azure/embeddings",
  "@opencode/ai/providers/google-vertex",
  "@opencode/ai/providers/google-vertex-messages",
  "@opencode/ai/providers/google-vertex/chat",
  "@opencode/ai/providers/google-vertex/embeddings",
  "@opencode/ai/providers/google-vertex/interactions",
  "@opencode/ai/providers/google-vertex/mistral",
  "@opencode/ai/providers/google-vertex/responses",
  "@opencode/ai/providers/google-vertex/speech",
  "@opencode/ai/providers/google-vertex/transcriptions",
])

/**
 * Whether an exact bundled `@opencode/ai` package builds its own URL from provider settings (region, resource,
 * account, project...) and therefore must NOT receive models.dev's template `base_url`.
 */
export function buildsOwnURL(specifier: string): boolean {
  const key = resolveExact(specifier)
  if (key === undefined) return false
  const spec = GENERATED_PROVIDER_PACKAGES[key]
  if (!spec || spec.url !== "builds-own-url") return false
  if (spec.provider === "alibaba") return false
  if (key.startsWith("@opencode/ai/providers/amazon-bedrock/mantle")) return false
  return !CATALOG_URL_OVERRIDES.has(key)
}

/**
 * Whether models.dev should pass `{ provider: providerID }` into model settings so generic compatible
 * packages report the real host ID. `@opencode/ai` reports `idFromSettings: true` on all compatible
 * subpaths; the root-only guard preserves byte-identical snapshots until the subpath follow-up lands.
 */
export function injectsProviderID(specifier: string | undefined): boolean {
  const key = resolveExact(specifier)
  if (key === undefined) return false
  const spec = GENERATED_PROVIDER_PACKAGES[key]
  return Boolean(spec?.idFromSettings && !key.startsWith("@opencode/ai/providers/openai-compatible/"))
}