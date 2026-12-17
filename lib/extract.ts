import { tmpdir } from "node:os";
import { join } from "node:path";
import { draft } from "./workflow";

async function load() {
  const { pipeline } = await import("@huggingface/transformers");
  return pipeline("text2text-generation", "Xenova/flan-t5-base", {
    revision: "c6a1b98a4a35e1063d88edaceef4dc52cf3b2784",
    dtype: "q8",
    cache_dir: join(tmpdir(), "relay-models"),
    session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 },
  });
}
let inference: ReturnType<typeof load> | undefined;
export async function extract(notes: string) {
  const generate = await (inference ??= load().catch((err) => {
    inference = undefined;
    throw err;
  }));
  async function suggest(prompt: string) {
    const output = await generate(prompt + notes.slice(0, 900), {
      max_new_tokens: 32,
      do_sample: false,
    });
    const first = output[0];
    return (Array.isArray(first) ? first[0] : first).generated_text
      .trim()
      .replace(/^[\s"'*-]+|[.?!\s"']+$/g, "");
  }
  const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const source = new Set([
    ...words(notes),
    "a",
    "an",
    "the",
    "for",
    "of",
    "and",
    "to",
    "request",
    "on",
    "in",
  ]);
  const valid = (candidate: string) => {
    const tokens = words(candidate);
    return (
      tokens.length >= 2 &&
      candidate.length <= 120 &&
      tokens.every((t) => source.has(t)) &&
      new Set(tokens).size >= tokens.length * 0.7
    );
  };
  let candidate = await suggest("Write a short title for this request: ");
  if (!valid(candidate))
    candidate = await suggest("Give this sentence a title: ");
  const grounded = valid(candidate);
  const original =
    notes
      .split(/[.!?\n]/)
      .find((value) => value.trim())
      ?.trim() || notes;
  const title = grounded ? candidate : original.slice(0, 120);
  return {
    model: "FLAN-T5 Base",
    review: !grounded,
    ...draft.parse({
      title: title.charAt(0).toUpperCase() + title.slice(1),
      description: notes.slice(0, 2000),
    }),
  };
}
