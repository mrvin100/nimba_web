import Image from "next/image";

/**
 * A screen capture of Nimba in a help page, with its caption. The captures are
 * produced by the E2E runs at a fixed size: the app at 1440×900, the Windows
 * installer screens (`windows-*`) at 1100×760.
 */
export function Capture({ src, alt, legende }: Readonly<{ src: string; alt: string; legende?: string }>) {
  const [width, height] = src.startsWith("windows-") ? [1100, 760] : [1440, 900];
  return (
    <figure className="my-6">
      <Image
        src={`/aide/captures/${src}`}
        alt={alt}
        width={width}
        height={height}
        className="rounded-lg border shadow-sm"
        sizes="(min-width: 1024px) 768px, 100vw"
        // Served as is: small PNGs on the local network, no image work for the laptop server.
        unoptimized
      />
      {legende ? (
        <figcaption className="mt-2 text-center text-sm text-fd-muted-foreground">{legende}</figcaption>
      ) : null}
    </figure>
  );
}
