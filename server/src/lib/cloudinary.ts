import {
  v2 as cloudinary,
  UploadApiErrorResponse,
  UploadApiResponse,
} from 'cloudinary';

export type UploadFolderKey = 'products' | 'categories' | 'brands' | 'variants';
export type AllowedImageFormat = 'jpeg' | 'png' | 'webp' | 'gif';

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  provider: 'cloudinary';
  width: number;
  height: number;
  format: string;
  bytes: number;
}

export interface CloudinaryDeleteResult {
  deleted: boolean;
  notFound: boolean;
  rawResult: string;
}

const ALLOWED_FOLDERS = new Set<string>([
  'products',
  'categories',
  'brands',
  'variants',
]);

const SAFE_PUBLIC_ID_REGEX = /^[a-zA-Z0-9/_-]+$/;

function getCredentials() {
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY?.trim() ?? '',
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim() ?? '',
  };
}

export function isCloudinaryConfigured(): boolean {
  const { cloudName, apiKey, apiSecret } = getCredentials();
  return Boolean(cloudName && apiKey && apiSecret);
}

function ensureCloudinaryConfigured(): void {
  const { cloudName, apiKey, apiSecret } = getCredentials();
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Cloudinary কনফিগার করা হয়নি। server/.env ফাইলে CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY এবং CLOUDINARY_API_SECRET সেট করুন।'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

export function getCloudinaryBaseFolder(): string {
  const raw = process.env.CLOUDINARY_FOLDER?.trim() ?? 'amar-bazar';
  const cleaned = raw
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/+/g, '/');

  if (!cleaned || cleaned.includes('..') || !SAFE_PUBLIC_ID_REGEX.test(cleaned)) {
    return 'amar-bazar';
  }

  return cleaned;
}

export function resolveUploadFolderKey(input: unknown): UploadFolderKey {
  if (typeof input === 'string') {
    const normalized = input.trim().toLowerCase();
    if (ALLOWED_FOLDERS.has(normalized)) {
      return normalized as UploadFolderKey;
    }
  }
  return 'products';
}

export function isAllowedPublicId(publicId: string): boolean {
  const trimmed = publicId.trim();
  if (!trimmed || trimmed.length > 255) {
    return false;
  }

  if (trimmed.includes('..') || trimmed.includes('//') || trimmed.includes('\\')) {
    return false;
  }

  if (!SAFE_PUBLIC_ID_REGEX.test(trimmed)) {
    return false;
  }

  const baseFolder = getCloudinaryBaseFolder();
  return trimmed.startsWith(`${baseFolder}/`);
}

// শুধু MIME হেডারের ওপর নির্ভর না করে ফাইলের আসল বাইট সিগনেচার যাচাই
export function detectImageFormatFromBuffer(
  buffer: Buffer
): AllowedImageFormat | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpeg';
  }

  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') {
      return 'gif';
    }
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

export function uploadImageBufferToCloudinary(
  buffer: Buffer,
  folderKey: UploadFolderKey
): Promise<CloudinaryUploadResult> {
  ensureCloudinaryConfigured();

  const fullFolder = `${getCloudinaryBaseFolder()}/${folderKey}`;

  return new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: fullFolder,
        resource_type: 'image',
        transformation: [
          { width: 1600, height: 1600, crop: 'limit' },
          { quality: 'auto:good' },
        ],
      },
      (
        error: UploadApiErrorResponse | undefined,
        result: UploadApiResponse | undefined
      ) => {
        if (error || !result) {
          reject(
            new Error(
              error?.message || 'Cloudinary-তে ছবি আপলোড করা যায়নি।'
            )
          );
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          provider: 'cloudinary',
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

export async function deleteImageFromCloudinary(
  publicId: string
): Promise<CloudinaryDeleteResult> {
  ensureCloudinaryConfigured();

  const response = (await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  })) as { result?: string };

  const rawResult =
    typeof response?.result === 'string' ? response.result : 'unknown';

  return {
    deleted: rawResult === 'ok',
    notFound: rawResult === 'not found',
    rawResult,
  };
}
