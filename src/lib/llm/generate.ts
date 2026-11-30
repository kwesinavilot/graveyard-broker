import "server-only";
import { generateText, Output, type LanguageModel } from "ai";
import type { ScanReport } from "@/lib/scanner/types";
import type { ValueRange, VerdictResult } from "@/lib/verdict";
import {
  buildPrompt,
  mergeWithTemplate,
  modelOutputSchema,
  SYSTEM_PROMPT,
  templateDraft,
  validateOutput,
  type ListingDraft,
} from "./draft";
import { createModel } from "./providers";
import { getActiveModel, getProviderKey } from "./settings";

// The one interface the app uses to call a model (spec section 10 boundary).

const MAX_OUTPUT_TOKENS = 2000;
const TIMEOUT_MS = 45_000;

export async function resolveListingModel(): Promise<{ model: LanguageModel; label: string } | null> {
  const active = await getActiveModel();
  if (!active) return null;
  const key = await getProviderKey(active.provider);
  if (!key) return null;
  return { model: createModel(active.provider, key, active.modelId), label: `${active.provider}/${active.modelId}` };
}

export interface DraftResult {
  draft: ListingDraft;
  /** Why the template was used, when it was. Never contains provider error bodies. */
  fallbackReason: string | null;
}

export async function generateListingDraft(
  report: ScanReport,
  verdict: VerdictResult,
  range: ValueRange,
  modelOverride?: LanguageModel,
): Promise<DraftResult> {
  const tpl = templateDraft(report, verdict);
  let model = modelOverride;
  if (!model) {
    try {
      model = (await resolveListingModel())?.model;
    } catch {
      return { draft: tpl, fallbackReason: "The AI model settings could not be read." };
    }
  }
  if (!model) return { draft: tpl, fallbackReason: "No AI model is configured yet, so this draft uses a template." };

  try {
    const { output } = await generateText({
      model,
      system: SYSTEM_PROMPT,
      prompt: buildPrompt(report, verdict),
      output: Output.object({ schema: modelOutputSchema }),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      temperature: 0.3,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const { draft } = validateOutput(output, report);
    return { draft: mergeWithTemplate(draft, tpl, report), fallbackReason: null };
  } catch (err) {
    // Log the error class only: provider messages can echo request content.
    console.error("[listing-draft] model call failed:", err instanceof Error ? err.name : "unknown");
    return { draft: tpl, fallbackReason: "The AI model did not respond, so this draft uses a template." };
  }
}

/** Admin "test model" button: a tiny call that proves the key and model id work. */
export async function testModel(model: LanguageModel): Promise<{ ok: boolean; message: string }> {
  try {
    const { text } = await generateText({
      model,
      prompt: "Reply with the single word: ready",
      maxOutputTokens: 20,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(20_000),
    });
    return { ok: true, message: `Model replied: ${text.trim().slice(0, 40)}` };
  } catch (err) {
    const name = err instanceof Error ? err.name : "Error";
    const status = (err as { statusCode?: number }).statusCode;
    return { ok: false, message: `Call failed (${name}${status ? `, HTTP ${status}` : ""}). Check the key and model id.` };
  }
}
