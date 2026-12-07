const MAX_CHAT_IMAGE_DIMENSION = 1280;
const CHAT_IMAGE_QUALITY = 0.82;
const MAX_CHAT_IMAGE_DATA_URL_LENGTH = 1_500_000;
const MAX_CHAT_AUDIO_DATA_URL_LENGTH = 4_000_000;

const ALLOWED_AUDIO_MIME_REGEX =
  /^audio\/(mpeg|mp3|ogg|wav|webm|mp4|x-m4a|aac)(;.*)?$/i;

export type ChatMediaErrorCode =
  | "invalid_image"
  | "image_too_large"
  | "invalid_audio"
  | "audio_too_large";

/**
 * Resizes and compresses an image file into a JPEG data URL suitable for chat messages.
 * Preserves GIFs up to the size limit when possible.
 *
 * @param file Selected image file from the user.
 * @returns Compressed `data:image/...;base64,...` string.
 * @throws Error with {@link ChatMediaErrorCode} when format or size is invalid.
 */
export async function compressChatImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("invalid_image" satisfies ChatMediaErrorCode);
  }

  if (file.type === "image/gif") {
    const rawDataUrl = await readFileAsDataUrl(file);
    if (rawDataUrl.length <= MAX_CHAT_IMAGE_DATA_URL_LENGTH) {
      return rawDataUrl;
    }
    throw new Error("image_too_large" satisfies ChatMediaErrorCode);
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImage(objectUrl);
    const { width, height } = fitWithin(
      image.width,
      image.height,
      MAX_CHAT_IMAGE_DIMENSION,
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("invalid_image" satisfies ChatMediaErrorCode);
    }

    context.drawImage(image, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", CHAT_IMAGE_QUALITY);

    if (dataUrl.length > MAX_CHAT_IMAGE_DATA_URL_LENGTH) {
      const lowerQuality = canvas.toDataURL("image/jpeg", 0.65);
      if (lowerQuality.length > MAX_CHAT_IMAGE_DATA_URL_LENGTH) {
        throw new Error("image_too_large" satisfies ChatMediaErrorCode);
      }
      return lowerQuality;
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Validates and converts an audio file into a base64 data URL for chat messages.
 *
 * @param file Selected audio file from the user.
 * @returns `data:audio/...;base64,...` string.
 * @throws Error with {@link ChatMediaErrorCode} when format or size is invalid.
 */
export async function audioFileToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_AUDIO_MIME_REGEX.test(file.type)) {
    throw new Error("invalid_audio" satisfies ChatMediaErrorCode);
  }

  const dataUrl = await readFileAsDataUrl(file);
  if (dataUrl.length > MAX_CHAT_AUDIO_DATA_URL_LENGTH) {
    throw new Error("audio_too_large" satisfies ChatMediaErrorCode);
  }

  return dataUrl;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("invalid_image"));
      }
    };
    reader.onerror = () => reject(new Error("invalid_image"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("invalid_image"));
    image.src = src;
  });
}

function fitWithin(width: number, height: number, max: number) {
  if (width <= max && height <= max) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }

  const ratio = Math.min(max / width, max / height);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

