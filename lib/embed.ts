import { embed, embedMany } from 'ai';
import { google } from '@ai-sdk/google';

// The ONE place that decides which embedding model we use. Change it here, then re-embed everything.
export const EMBED_MODEL = 'gemini-embedding-001';
const model = google.embeddingModel(EMBED_MODEL);
const DIMS = 768; // shorter vectors: cheaper to store, and fit a pgvector index later

// Documents (the knowledge base) and queries (new complaints) get slightly different treatment.
export async function embedDocuments(texts: string[]) {
  const { embeddings } = await embedMany({
    model, values: texts,
    providerOptions: { google: { outputDimensionality: DIMS, taskType: 'RETRIEVAL_DOCUMENT' } },
  });
  return embeddings;
}

export async function embedQuery(text: string) {
  const { embedding } = await embed({
    model, value: text,
    providerOptions: { google: { outputDimensionality: DIMS, taskType: 'RETRIEVAL_QUERY' } },
  });
  return embedding;
}
// Step B (themes): compare complaints with EACH OTHER, so both sides get the same task type.
// We embed the AI's ringkasan_baku, never the raw slang.
export async function embedForSimilarity(texts: string[]) {
  const { embeddings } = await embedMany({
    model, values: texts,
    providerOptions: { google: { outputDimensionality: DIMS, taskType: 'SEMANTIC_SIMILARITY' } },
  });
  return embeddings;
}
