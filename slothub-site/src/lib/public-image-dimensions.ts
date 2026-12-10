import { isAbsolute, relative, resolve, sep } from 'node:path';
import sharp from 'sharp';

type ImageDimensions = { width: number; height: number };

const publicDirectory = resolve('public');
const buildDimensions = new Map<string, Promise<ImageDimensions>>();

export function publicImageDimensions(src: string): Promise<ImageDimensions> {
  const pathname = decodeURIComponent(src.split(/[?#]/, 1)[0]);
  const filename = resolve(publicDirectory, `.${pathname}`);
  const publicPath = relative(publicDirectory, filename);
  if (!pathname.startsWith('/') || pathname.startsWith('//') || !publicPath ||
      isAbsolute(publicPath) || publicPath === '..' || publicPath.startsWith(`..${sep}`)) {
    throw new Error(`Expected a local public image: ${src}`);
  }

  const cached = buildDimensions.get(filename);
  if (cached) return cached;

  // Respect the orientation used by browsers without decoding or rewriting the image.
  const dimensions = sharp(filename).metadata().then(({ autoOrient }) => autoOrient);
  if (import.meta.env.PROD) buildDimensions.set(filename, dimensions);
  return dimensions;
}
