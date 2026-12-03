import Image, { type ImageProps } from "next/image";

/** Admin-approved HTTPS images load directly; local assets retain optimization. */
export default function ProductImage({ src, unoptimized, alt, ...props }: ImageProps) {
  return <Image {...props} src={src} alt={alt}
    unoptimized={unoptimized || (typeof src === "string" && /^https:\/\//i.test(src))} />;
}
