import Image, { type ImageProps } from "next/image";
import { isOptimizableEditorialImage } from "@/shared/config/editorial-images";

export function EditorialImage({ src, alt, ...props }: Omit<ImageProps, "src" | "unoptimized"> & { src: string }) {
  return <Image {...props} src={src} alt={alt} unoptimized={!isOptimizableEditorialImage(src)} />;
}
