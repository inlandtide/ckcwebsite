import type { ImgHTMLAttributes } from "react";
import { preload } from "react-dom";
import manifest from "../lib/generated-images.json";
import dimensionManifest from "../lib/generated-image-dimensions.json";

type Photo = { width: number; height: number; variants: { src: string; width: number; bytes: number }[]; avifSrcSet?: string };
type Dimensions = { width: number; height: number };
const photos: Record<string, Photo> = manifest;
const dimensions: Record<string, Dimensions> = dimensionManifest;
type SiteImageProps = ImgHTMLAttributes<HTMLImageElement> & { original?: boolean };

export default function SiteImage({ src, alt, sizes = "(max-width: 1050px) 100vw, 50vw", loading, original = false, ...props }: SiteImageProps) {
  const photo = typeof src === "string" ? photos[src] : undefined;
  // Original artwork and full-resolution lightbox images keep their source URLs.
  if (!photo || original) {
    const size = typeof src === "string" ? dimensions[src] : undefined;
    return <img width={size?.width} height={size?.height} {...props} src={src} alt={alt} loading={loading} data-original-size="" />;
  }
  const fallback = photo.variants.find((variant) => variant.width >= 960) ?? photo.variants[photo.variants.length - 1];
  const imageLoading = loading ?? "lazy";
  // Lazy photos have a layout by the time they are needed. Let supporting
  // browsers use that width instead of overestimating a narrow card as half
  // the viewport; retain the supplied sizes for older browsers. Eager heroes
  // keep explicit sizes so their high-priority preload matches the image.
  const imageSizes = imageLoading === "lazy" ? `auto, ${sizes}` : sizes;
  const image = <img {...props} src={fallback.src} alt={alt} width={photo.width} height={photo.height}
    srcSet={photo.variants.map((variant) => `${variant.src} ${variant.width}w`).join(", ")}
    sizes={imageSizes} loading={imageLoading} />;
  if (!photo.avifSrcSet) return image;
  if (props.fetchPriority === "high") {
    preload(photo.avifSrcSet.split(" ")[0], { as: "image", type: "image/avif", imageSrcSet: photo.avifSrcSet, imageSizes, fetchPriority: "high" });
  }
  return <picture style={{ display: "contents" }}><source type="image/avif" srcSet={photo.avifSrcSet} sizes={imageSizes} />{image}</picture>;
}
