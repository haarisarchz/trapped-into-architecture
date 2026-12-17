import ImageKit from "imagekit";

let cached: ImageKit | null = null;

export function getImageKit(): ImageKit {
  if (cached) return cached;
  const publicKey = process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY || "";
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY || "";
  const urlEndpoint = process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT || "";

  cached = new ImageKit({
    publicKey,
    privateKey,
    urlEndpoint,
  });
  return cached;
}
