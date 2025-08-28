import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatVertexAI } from '@langchain/google-vertexai';
import { StructuredOutputParser } from '@langchain/core/output_parsers';
import { PromptTemplate } from '@langchain/core/prompts';

export interface LlmMatchResponse {
  matchIndex: number;
  score: number;
  explanation?: string;
}

// ────────────────────────── Types ────────────────────────────────
type InvoiceLine = {
  description: string;
  quantity: number;
  unitPrice: number;
  productCode?: string;
};

@Injectable()
export class LlmClient {
  constructor(
    private readonly config: ConfigService,
    private readonly endpointOverride?: string,
  ) {}

  // ────────────────────────── Public API ────────────────────────────

  /**
   * Matches an invoice line against candidate PO/receiving lines using
   * Vertex AI via the LangChain `@langchain/google-vertexai` wrapper.
   */
  async matchInvoiceLine(
    invoice: InvoiceLine,
    candidateLines: InvoiceLine[],
  ): Promise<LlmMatchResponse> {
    return this.invokeViaLangChain(invoice, candidateLines);
  }

  // ────────────────────────── LangChain impl ────────────────────────

  private async invokeViaLangChain(
    invoice: InvoiceLine,
    candidateLines: InvoiceLine[],
  ): Promise<LlmMatchResponse> {
    const endpoint = this.endpoint;
    if (!endpoint) {
      throw new Error('LLM_MATCHING_ENDPOINT not configured');
    }

    // Build structured parser so JSON is guaranteed
    const parser = StructuredOutputParser.fromNamesAndDescriptions({
      matchIndex: 'integer, -1 if no match',
      score: 'number between 0 and 1',
      explanation: 'brief reason',
    });

    const prompt = new PromptTemplate({
      template: `You are an AP matching assistant. Given an invoice line item and a list of candidate lines, select the best match.
Respond ONLY with the JSON specified. If nothing fits, set matchIndex to -1 and score to 0.

Invoice: {invoice}
Candidates: {candidates}
{format_instructions}`,
      inputVariables: ['invoice', 'candidates'],
      partialVariables: { format_instructions: parser.getFormatInstructions() },
    });

    const chat = new ChatVertexAI({
      temperature: 0,
      endpoint,
    });

    const chain = prompt.pipe(chat).pipe(parser);
    const output = await chain.invoke({
      invoice: invoice.description,
      candidates: JSON.stringify(candidateLines),
    });

    return {
      matchIndex: Number(output.matchIndex),
      score: Number(output.score),
      explanation: output.explanation,
    };
  }

  // ────────────────────────── Helpers ───────────────────────────────

  private get endpoint(): string | undefined {
    return (
      this.endpointOverride ?? this.config.get<string>('LLM_MATCHING_ENDPOINT')
    );
  }
}
