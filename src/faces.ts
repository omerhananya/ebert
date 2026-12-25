/** The last posters shown large or on their way to it, by file name, so that a fade can be drawn before the next page has loaded its own copy. */
const faces = new Map<string, HTMLImageElement>();
const nameOf = (path: string) => path.split('/').at(-1)!;
export const faceOf = (path: string) => faces.get(nameOf(path));
export function keepFace(image: HTMLImageElement) {
  const name = nameOf(image.src);
  if ((faces.get(name)?.naturalWidth ?? 0) > image.naturalWidth) return;
  faces.delete(name);
  faces.set(name, image);
  if (faces.size > 8) faces.delete(faces.keys().next().value!);
}
