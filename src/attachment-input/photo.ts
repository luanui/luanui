// The camera of phones and the treatment of images. Separate, so only who asks for it receives it.
import { button } from '../pickers/dom';
import type { PhotoHandling } from './types';

export interface PhotoOptions {
  /** Opens the camera directly on phones. A button still chooses an existing file. */
  camera?: boolean;
  /** Delivers images without the place where they were taken, or any other data about them. */
  removeLocation?: boolean;
  /** Largest width or height, in pixels. A larger image is reduced. */
  maxSide?: number;
}

const PHONE = '(pointer: coarse)';
const IMAGE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tiff?|dng)$/i;

const made = new Map<string, PhotoHandling>();

/** The same options give the same value, so it may be written anew at each drawing. */
export function photo(options: PhotoOptions = {}): PhotoHandling {
  const key = JSON.stringify(options);
  if (!made.has(key)) made.set(key, handling({ ...options }));
  return made.get(key)!;
}

function handling(options: PhotoOptions): PhotoHandling {
  return {
    attach({ field, zone, label, take }) {
      if (!options.camera || !matchMedia(PHONE).matches) return () => {};
      field.setAttribute('capture', 'environment');
      // The same chooser without the camera, for a file that is already on the phone.
      const chooser = document.createElement('input');
      chooser.type = 'file';
      chooser.hidden = true;
      const other = button('lu-attachment-input__existing', label, label);
      other.addEventListener('click', () => {
        chooser.accept = field.accept;
        chooser.multiple = field.multiple;
        chooser.click();
      });
      chooser.addEventListener('change', (event) => {
        event.stopPropagation();
        take(Array.from(chooser.files!));
        chooser.value = '';
      });
      zone.after(other, chooser);
      // The button is disabled and hidden together with the input.
      const follow = () => {
        other.disabled = field.disabled;
        other.hidden = zone.hidden;
      };
      const watch = new MutationObserver(follow);
      for (const node of [field, zone]) watch.observe(node, { attributes: true });
      follow();
      return () => {
        watch.disconnect();
        field.removeAttribute('capture');
        other.remove();
        chooser.remove();
      };
    },
    async prepare(file) {
      const { removeLocation, maxSide } = options;
      const unchanged = { file, reduced: false };
      // A system that does not know an image gives no type, and it may still tell where it was taken.
      const untyped = !file.type || file.type === 'application/octet-stream';
      const picture = file.type.startsWith('image/') || (untyped && IMAGE.test(file.name));
      if (!picture || (!removeLocation && !maxSide)) return unchanged;
      let image: ImageBitmap;
      try {
        image = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch (error) {
        // An image that cannot be drawn again would keep the place where it was taken.
        if (removeLocation) throw error;
        return unchanged;
      }
      const scale = Math.min(1, (maxSide || Infinity) / Math.max(image.width, image.height));
      if (scale === 1 && !removeLocation) {
        image.close();
        return unchanged;
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      // A GIF or an AVIF may be transparent, which JPEG cannot keep. An opaque AVIF is a photo,
      // which as PNG would be much larger.
      const clear =
        file.type === 'image/avif' &&
        context
          .getImageData(0, 0, canvas.width, canvas.height)
          .data.some((value, at) => at % 4 === 3 && value < 255);
      const wanted = file.type === 'image/gif' || clear ? 'image/png' : file.type;
      const type = /^image\/(png|webp)$/.test(wanted) ? wanted : 'image/jpeg';
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
      if (!blob) throw new Error('luanui: the image could not be written');
      // A browser that does not write the type asked for writes PNG.
      const extension = blob.type.split('/')[1].replace('jpeg', 'jpg');
      const name =
        blob.type === file.type ? file.name : `${file.name.replace(/\.[^.]*$/, '')}.${extension}`;
      return {
        file: new File([blob], name, { type: blob.type, lastModified: file.lastModified }),
        reduced: scale < 1,
      };
    },
  };
}
