#!/usr/bin/env ts-node
/* CLI tool to test column mapping */

import * as fs from 'fs';
import * as path from 'path';
import { Logger } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { ColumnMappingEngine, OVERALL_MIN_CONFIDENCE_FOR_MATCH } from './src/common/file-ingest/column-mapping.engine';
import { FileType } from './src/core/file-type';
import { CachedEmbeddingsProvider } from './src/common/embeddings/cached-embeddings.provider';
import { GeminiEmbeddingsProvider } from './src/common/embeddings/gemini-embeddings.provider';
import { VertexEmbeddingsProvider } from './src/common/embeddings/vertex-embeddings.provider';
import { OpenAIEmbeddingsProvider } from './src/common/embeddings/openai-embeddings.provider';
import { CohereEmbeddingsProvider } from './src/common/embeddings/cohere-embeddings.provider';
import { NoopEmbeddingsProvider } from './src/common/embeddings/noop-embeddings.provider';

// Argument parsing
const args = process.argv.slice(2);
let csvFilePath: string | undefined = undefined;
let fileTypeArg: string | undefined = undefined;
let providerName = 'gemini';
let singleHeader: string | undefined = undefined;
const logger = new Logger('TestMapping');

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--csv' && args[i + 1]) {
    csvFilePath = args[i + 1];
    i++;
  } else if (args[i] === '--type' && args[i + 1]) {
    fileTypeArg = args[i + 1];
    i++;
  } else if (args[i] === '--provider' && args[i + 1]) {
    providerName = args[i + 1];
    i++;
  } else if (!args[i].startsWith('--') && singleHeader === undefined && csvFilePath === undefined) {
    // If it's not a flag and we haven't set a header or CSV path yet, assume it's a single header
    singleHeader = args[i];
  }
}

if (!fileTypeArg) {
   logger.error('Error: --type <fileType> is required.');
  printUsage();
  process.exit(1);
}

if (!csvFilePath && !singleHeader) {
   logger.error('Error: Either --csv <filePath> or a single header string must be provided.');
  printUsage();
  process.exit(1);
}

if (csvFilePath && singleHeader) {
   logger.warn('Warning: Both --csv and a single header were provided. Using --csv and ignoring the single header.');
  singleHeader = undefined;
}

function printUsage() {
   logger.log('\nUsage for CSV input:');
   logger.log('  test-mapping.ts --type <fileType> --csv <filePath> [--provider gemini|vertex|openai|cohere|noop]');
   logger.log('\nUsage for single header input:');
   logger.log('  test-mapping.ts --type <fileType> "<header>" [--provider gemini|vertex|openai|cohere|noop]');
}

function toFileType(str: string): FileType {
  const norm = str.replace(/[-\s]/g, '_').toLowerCase();
  const ft = (FileType as any)[norm];
  if (!ft) {
     logger.error(`Unknown category '${str}'.`);
    process.exit(1);
  }
  return ft as FileType;
}

function makeProvider(name: string) {
  switch (name) {
    case 'vertex': return new CachedEmbeddingsProvider(new VertexEmbeddingsProvider(), 'vertex');
    case 'openai': return new CachedEmbeddingsProvider(new OpenAIEmbeddingsProvider(), 'openai');
    case 'cohere': return new CachedEmbeddingsProvider(new CohereEmbeddingsProvider(), 'cohere');
    case 'noop':   return new NoopEmbeddingsProvider();
    case 'gemini':
    default:       return new CachedEmbeddingsProvider(new GeminiEmbeddingsProvider(), 'gemini');
  }
}

// ANSI Color Codes
const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const BLUE = "\x1b[34m";
const MAGENTA = "\x1b[35m";
const CYAN = "\x1b[36m";
const GRAY = "\x1b[90m";

function formatCsvOutput(
  originalHeaders: string[],
  suggestedMappings: string[],
  confidenceAndMethod: string[], // Added
  dataRows: string[][],
  columnWidths: number[]
) {
  const pad = (str: string, width: number) => str.padEnd(width);

  // Row 1: Suggested Mappings
   logger.log(suggestedMappings.map((m, i) => `${GREEN}${pad(m, columnWidths[i])}${RESET}`).join(' | '));
  // Row 2: Confidence and Method (New)
   logger.log(confidenceAndMethod.map((cm, i) => `${YELLOW}${pad(cm, columnWidths[i])}${RESET}`).join(' | '));
  // Row 3: Original Headers
   logger.log(originalHeaders.map((h, i) => `${CYAN}${pad(h, columnWidths[i])}${RESET}`).join(' | '));
  // Separator
   logger.log(columnWidths.map(w => '-'.repeat(w)).join('-+-'));
  // Data Rows
  dataRows.forEach(row => {
     logger.log(row.map((cell, i) => pad(cell, columnWidths[i])).join(' | '));
  });
}

(async () => {
  const fileType = toFileType(fileTypeArg!);
  const embeddings = makeProvider(providerName.toLowerCase());
  const engine = new ColumnMappingEngine(embeddings);

  if (csvFilePath) {
     logger.log(`\n${BOLD}${BLUE}🔍 Testing Header Mapping from CSV${RESET}`);
     logger.log('------------------------------------');
     logger.log(`${CYAN}CSV File:${RESET}      ${csvFilePath}`);
     logger.log(`${CYAN}File Type:${RESET}     ${fileType}`);
     logger.log(`${CYAN}Embed. Provider:${RESET} ${providerName}`);
     logger.log('------------------------------------\n');

    let fileContent: string;
    try {
      fileContent = fs.readFileSync(path.resolve(csvFilePath), 'utf-8');
    } catch (error) {
       logger.error(`${RED}Error reading CSV file: ${(error as Error).message}${RESET}`);
      process.exit(1);
    }

    const records: string[][] = parse(fileContent, {
      columns: false,
      skip_empty_lines: true,
      trim: true,
    });

    if (records.length === 0) {
       logger.error(`${RED}CSV file is empty or contains no valid rows.${RESET}`);
      process.exit(1);
    }

    const originalHeaders = records[0];
    const dataRows = records.slice(1, 4); // First 3 data rows

    const mappingCandidates = await engine.suggestMapping(originalHeaders, fileType);
    const suggestedMappings = mappingCandidates.map(c => c.bestField || '(none)');
    const confidenceAndMethod = mappingCandidates.map(c => {
      const confidenceStr = c.confidence.toFixed(2);
      return `${confidenceStr} (${c.method})`;
    });

    // Calculate column widths for formatting
    const columnWidths: number[] = originalHeaders.map((h, i) => {
      let maxWidth = Math.max(
        h.length, 
        (suggestedMappings[i] || '(none)').length,
        (confidenceAndMethod[i] || '').length // Consider new row
      );
      dataRows.forEach(row => {
        if (row[i]) {
          maxWidth = Math.max(maxWidth, row[i].length);
        }
      });
      return maxWidth;
    });
    
    formatCsvOutput(originalHeaders, suggestedMappings, confidenceAndMethod, dataRows, columnWidths);

  } else if (singleHeader) {
    // Existing single header processing logic
    const [candidate] = await engine.suggestMapping([singleHeader], fileType);

     logger.log(`\n${BOLD}${BLUE}🔍 Testing Header Mapping${RESET}`);
     logger.log('------------------------------------');
     logger.log(`${CYAN}Input Header:${RESET}  "${singleHeader}"`);
     logger.log(`${CYAN}File Type:${RESET} ${fileType}`);
     logger.log(`${CYAN}Embed. Provider:${RESET} ${providerName}`);

    let stagesAttemptedStr = "Unknown";
    if (candidate.embeddingAttempted) {
      stagesAttemptedStr = "Exact, Fuzzy, Embeddings";
    } else if (candidate.method === 'exact' && !candidate.fuzzyMatchDetails && !candidate.embeddingAttempted) {
      stagesAttemptedStr = "Exact";
    } else { 
      stagesAttemptedStr = "Exact, Fuzzy";
    }
     logger.log(`${CYAN}Stages Run:${RESET}      ${stagesAttemptedStr}`);
     logger.log('------------------------------------');
     logger.log(`${MAGENTA}✨ Stage-by-Stage Breakdown${RESET}`);

    if (candidate.exactMatchDetails) {
       logger.log(`  ${GREEN}🎯 Exact Match:${RESET}     ${candidate.exactMatchDetails.field} (Confidence: ${candidate.exactMatchDetails.confidence.toFixed(3)})`);
    } else {
       logger.log(`  ${YELLOW}🎯 Exact Match:${RESET}     (none)`);
    }

    if (candidate.fuzzyMatchDetails) {
       logger.log(`  ${GREEN}🤔 Fuzzy Match:${RESET}     ${candidate.fuzzyMatchDetails.field} (Confidence: ${candidate.fuzzyMatchDetails.confidence.toFixed(3)})`);
    } else {
       logger.log(`  ${YELLOW}🤔 Fuzzy Match:${RESET}     (no better/valid match found or not applicable)`);
    }

    if (candidate.embeddingAttempted) {
      if (candidate.embeddingMatchDetails) {
         logger.log(`  ${GREEN}💡 Embedding Match:${RESET} ${candidate.embeddingMatchDetails.field} (Confidence: ${candidate.embeddingMatchDetails.confidence.toFixed(3)})`);
      } else {
         logger.log(`  ${YELLOW}💡 Embedding Match:${RESET} (no better/valid match found)`);
      }
    } else {
       logger.log(`  ${CYAN}💡 Embedding Match:${RESET} (not attempted)`);
    }
    
     logger.log('------------------------------------');
     logger.log(`${MAGENTA}🏆 Final Mapping Result${RESET}`);

    let resultColor = RED;
    let resultEmoji = '❌'; // Default for no match or failure

    if (candidate.method !== 'none' && candidate.confidence >= OVERALL_MIN_CONFIDENCE_FOR_MATCH) {
      if (candidate.confidence >= 0.95) { // Very High confidence
        resultColor = GREEN;
        resultEmoji = '🎯'; // Target - very confident
      } else if (candidate.confidence >= 0.80) { // High confidence
        resultColor = GREEN;
        resultEmoji = '✅'; // Checkmark - good
      } else if (candidate.confidence >= 0.65) { // Medium confidence
        resultColor = YELLOW; // Still good, but maybe review
        resultEmoji = '👍'; // Thumbs up - acceptable
      } else { // Low-medium confidence (but still passing)
        resultColor = YELLOW;
        resultEmoji = '💡'; // Lightbulb - suggestive
      }
    } else if (candidate.method === 'none' || candidate.confidence < OVERALL_MIN_CONFIDENCE_FOR_MATCH) { // Explicit no match or below overall threshold
      resultColor = RED;
      resultEmoji = '🚫'; // No entry / Stop sign
    }
    
    const mappedTo = candidate.bestField || '(no match)';
    const confidenceText = candidate.confidence.toFixed(3);
    const viaMethod = candidate.method;

     logger.log(`${BOLD}${resultColor}"${singleHeader}" ${RESET}${resultColor}──► "${mappedTo}"${RESET} (Confidence: ${confidenceText} via ${viaMethod}) ${resultEmoji}`);
    
     logger.log('------------------------------------');

    if (candidate.allScores?.length && candidate.method !== 'exact' && candidate.method !== 'none') {
       logger.log(`\n${BLUE}📊 Top 5 Candidates (from ${viaMethod} method):${RESET}`);
      candidate.allScores.slice(0, 5).forEach((s,i)=> logger.log(`${i+1}. ${s.field.padEnd(30)} ${s.confidence.toFixed(3)}`));
    } else if (candidate.method === 'exact') {
       logger.log(`\n${GREEN}✨ Perfect exact match found! No other candidates needed.${RESET}`);
    } else if (candidate.method === 'none') {
       logger.log(`\n${RED}⚠️ No confident mapping found.${RESET}`);
       if (candidate.allScores?.length) {
           logger.log(`${YELLOW}Highest scores considered (but below threshold):${RESET}`);
          candidate.allScores.slice(0,3).forEach((s,i) =>  logger.log(`${i+1}. ${s.field.padEnd(30)} ${s.confidence.toFixed(3)}`));
       }
    }
  }
   logger.log(''); // Extra newline for spacing
})();
