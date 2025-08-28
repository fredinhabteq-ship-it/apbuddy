import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  Body,
  BadRequestException,
  Get,
  Query,
  Param,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { parse } from 'csv-parse/sync';
import { FileType } from '@/core/file-type';
import { FileMappingService } from './file-mapping.service';
import { CANONICAL_FIELDS } from '@/core/canonical-fields';
import { ColumnMappingEngine } from './column-mapping.engine';

@Controller('file-ingest')
export class FileMappingController {
  constructor(
    private readonly columnMappingEngine: ColumnMappingEngine,
    private readonly svc: FileMappingService,
  ) {}

  /**
   * Upload a CSV and get headers/sample rows (and an AI-based proposed mapping).
   * Expects: file (multipart/form-data), category (body or query)
   */
  @Post('mapping/sample')
  @UseInterceptors(FileInterceptor('file'))
  async uploadSample(
    @UploadedFile() file: Express.Multer.File,
    @Body('category') category?: string,
    @Query('category') categoryQ?: string,
  ) {
    let cat: FileType;
    if (category || categoryQ) {
      cat = (category || categoryQ)! as FileType;
    } else {
      throw new BadRequestException('Unknown or missing file type/category.');
    }
    if (!file || !file.buffer)
      throw new BadRequestException('No file uploaded.');
    if (!cat)
      throw new BadRequestException('Unknown or missing file type/category.');
    let rows: any[];
    try {
      rows = parse(file.buffer.toString('utf-8'), {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
    } catch (e) {
      throw new BadRequestException('CSV parse failed.');
    }
    if (!rows.length) throw new BadRequestException('No data rows found.');
    const headers = Object.keys(rows[0]);
    /**
     * Provider-agnostic handling:
     * - Use the column mapping engine to suggest mappings based on the headers.
     */
    const aiCandidates = await this.columnMappingEngine.suggestMapping(
      headers,
      cat,
    );

    const aiMapping: Record<string, string> = Object.fromEntries(
      aiCandidates.map((c) => [c.header, c.bestField]),
    );
    const canonicalFields = CANONICAL_FIELDS[cat] || [];
    return {
      headers,
      sampleRows: rows.slice(0, 5),
      aiMapping,
      mappingCandidates: aiCandidates,
      canonicalFields,
    };
  }

  /**
   * List all canonical fields for a given file type.
   */
  @Get('fields/:category')
  getFields(@Param('category') category: string) {
    const f = CANONICAL_FIELDS[category];
    if (!f) throw new BadRequestException('Unknown category/type');
    return { fields: f };
  }

  /**
   * Get the mapping for a given company and file type.
   *
   * @param companyId
   * @param fileType
   * @returns
   */
  @Get('mapping/:companyId/:fileType')
  get(
    @Param('companyId') companyId: number,
    @Param('fileType') fileType: string,
  ) {
    return this.svc.get(+companyId, fileType as FileType);
  }

  /**
   * Upsert the mapping for a given company and file type.
   *
   * @param companyId
   * @param fileType
   * @param mapping
   * @returns
   */

  @Post('mapping/:companyId/:fileType')
  upsert(
    @Param('companyId') companyId: number,
    @Param('fileType') fileType: string,
    @Body() mapping: Record<string, string>,
  ) {
    return this.svc.upsert(+companyId, fileType as FileType, mapping);
  }
}
