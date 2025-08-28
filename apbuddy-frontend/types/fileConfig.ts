export interface FileLocation {
  id: number;
  companyId: number;
  vendorId?: number;
  userId?: number;
  category: string;
  status: string;
  originalName?: string;
  mappedName?: string;
  storageKey?: string;
  filePath: string;
  metadata?: {
    fileSize?: number;
    mimeType?: string;
    uploadedBy?: string;
    processedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
  processedAt?: string;
  deletedAt?: string | null;
}

export interface PushMapping {
  id: number;
  companyId: number;
  category: string;
  pattern: string;
  targetPath: string;
  createdAt: string;
  updatedAt: string;
}

export interface PullMapping {
  id: number;
  companyId: number;
  category: string;
  pattern: string;
  sourcePath: string;
  createdAt: string;
  updatedAt: string;
}

export interface FileConfigResponse {
  locations?: Array<{
    category: string;
    filePath: string;
  }>;
  pushMappings?: PushMapping[];
  pullMappings?: PullMapping[];
}
