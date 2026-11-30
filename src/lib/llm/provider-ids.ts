// Shared by server and client code: no secrets, no SDK imports.

export const PROVIDER_IDS = ["openai", "anthropic", "google", "deepseek", "mistral", "xai", "groq"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const PROVIDERS: Record<ProviderId, { label: string; keyUrl: string; modelHint: string }> = {
  openai: { label: "OpenAI", keyUrl: "https://platform.openai.com/api-keys", modelHint: "e.g. gpt-5-mini" },
  anthropic: { label: "Anthropic", keyUrl: "https://console.anthropic.com/settings/keys", modelHint: "e.g. claude-sonnet-4-5" },
  google: { label: "Google (Gemini)", keyUrl: "https://aistudio.google.com/apikey", modelHint: "e.g. gemini-2.5-flash" },
  deepseek: { label: "DeepSeek", keyUrl: "https://platform.deepseek.com/api_keys", modelHint: "e.g. deepseek-chat" },
  mistral: { label: "Mistral", keyUrl: "https://console.mistral.ai/api-keys", modelHint: "e.g. mistral-medium-latest" },
  xai: { label: "xAI (Grok)", keyUrl: "https://console.x.ai", modelHint: "e.g. grok-4" },
  groq: { label: "Groq", keyUrl: "https://console.groq.com/keys", modelHint: "e.g. llama-3.3-70b-versatile" },
};

export function isProviderId(v: unknown): v is ProviderId {
  return typeof v === "string" && (PROVIDER_IDS as readonly string[]).includes(v);
}
