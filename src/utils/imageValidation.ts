const SUPPORTED_FILE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/bmp',
]);

const MAX_FILE_SIZE_MB = 10;

export interface FileValidationError {
  code: 'INVALID_FILE_TYPE' | 'FILE_TOO_LARGE';
  message: string;
}

export function validateImageFile(
  file: File,
): FileValidationError | null {
  if (!SUPPORTED_FILE_TYPES.has(file.type)) {
    return {
      code: 'INVALID_FILE_TYPE',
      message: 'Unsupported image. Please upload JPG, PNG, WEBP or BMP.',
    };
  }

  const fileSizeMB = file.size / (1024 * 1024);

  if (fileSizeMB > MAX_FILE_SIZE_MB) {
    return {
      code: 'FILE_TOO_LARGE',
      message: `Image is ${fileSizeMB.toFixed(1)}MB. Maximum allowed size is ${MAX_FILE_SIZE_MB}MB.`,
    };
  }

  return null;
}
