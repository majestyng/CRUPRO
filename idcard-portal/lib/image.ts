export const PASSPORT_WIDTH = 600;
export const PASSPORT_HEIGHT = 800;
export const MIN_PHOTO_WIDTH = 300;

export function cropRect(
  width: number,
  height: number,
  zoom: number,
  offsetX: number,
  offsetY: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const targetRatio = PASSPORT_WIDTH / PASSPORT_HEIGHT;
  const sw = Math.min(width, height * targetRatio) / zoom;
  const sh = sw / targetRatio;
  const maxX = width - sw;
  const maxY = height - sh;
  return {
    sx: maxX / 2 + (offsetX / 100) * (maxX / 2),
    sy: maxY / 2 + (offsetY / 100) * (maxY / 2),
    sw,
    sh,
  };
}

export function removeLightBackground(imageData: ImageData): void {
  const pixels = imageData.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const luminance = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
    if (luminance >= 215) {
      pixels[i + 3] = 0;
    } else if (luminance > 150) {
      pixels[i + 3] = Math.round(((215 - luminance) / 65) * pixels[i + 3]);
    }
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read this image file"));
    image.src = src;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read this file"));
    reader.readAsDataURL(file);
  });
}
