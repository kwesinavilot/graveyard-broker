import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createGoogle } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createMistral } from "@ai-sdk/mistral";
import { createOpenAI } from "@ai-sdk/openai";
import { createXai } from "@ai-sdk/xai";
import type { LanguageModel } from "ai";
import { PROVIDER_IDS, type ProviderId } from "./provider-ids";

export { PROVIDER_IDS, PROVIDERS, type ProviderId } from "./provider-ids";

const FACTORIES: Record<ProviderId, (apiKey: string) => (modelId: string) => LanguageModel> = {
  openai: (apiKey) => createOpenAI({ apiKey }),
  anthropic: (apiKey) => createAnthropic({ apiKey }),
  google: (apiKey) => createGoogle({ apiKey }),
  deepseek: (apiKey) => createDeepSeek({ apiKey }),
  mistral: (apiKey) => createMistral({ apiKey }),
  xai: (apiKey) => createXai({ apiKey }),
  groq: (apiKey) => createGroq({ apiKey }),
};

export function createModel(provider: ProviderId, apiKey: string, modelId: string): LanguageModel {
  if (!PROVIDER_IDS.includes(provider)) throw new Error(`Unknown provider ${provider}`);
  return FACTORIES[provider](apiKey)(modelId);
}
