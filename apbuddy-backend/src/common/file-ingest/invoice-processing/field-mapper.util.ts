import { FIELD_SYNONYMS } from '../field-synonyms';

/**
 * Utility to map various source field aliases (Document AI, client-specific) to
 * AP Buddy canonical field names using the same synonym registry used for CSV
 * column mapping.
 */
export class FieldMapper {
  private static readonly reverse: Map<string, string> =
    FieldMapper.buildReverseMap();

  private static buildReverseMap(): Map<string, string> {
    const map = new Map<string, string>();
    for (const [canonical, synonyms] of Object.entries(FIELD_SYNONYMS)) {
      map.set(canonical.toLowerCase(), canonical);
      synonyms.forEach((s) => map.set(s.toLowerCase(), canonical));
    }
    return map;
  }

  /**
   * Returns canonical field name if found, else undefined.
   */
  static toCanonical(name: string): string | undefined {
    return FieldMapper.reverse.get(name.toLowerCase());
  }
}
