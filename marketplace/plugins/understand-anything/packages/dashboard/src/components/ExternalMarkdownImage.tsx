import { useState } from "react";

interface ExternalMarkdownImageProps {
  src?: string;
  alt?: string;
  className?: string;
}

/**
 * External Markdown images are opt-in: loading one contacts its host and can
 * disclose the viewer's IP address. Local relative images remain immediate.
 */
export function ExternalMarkdownImage({
  src,
  alt,
  className,
}: ExternalMarkdownImageProps) {
  const [externalAllowed, setExternalAllowed] = useState(false);
  if (!src) return null;

  const isExternalHttp = /^(?:https?:)?\/\//i.test(src);
  const hasUnsupportedScheme = /^[a-z][a-z0-9+.-]*:/i.test(src) && !isExternalHttp;
  if (hasUnsupportedScheme) return null;

  if (isExternalHttp && !externalAllowed) {
    return (
      <button
        type="button"
        aria-label={`Load external image${alt ? `: ${alt}` : ""}`}
        onClick={() => setExternalAllowed(true)}
        className="inline-flex items-center rounded border border-border-subtle px-2 py-1 text-xs text-text-muted hover:text-text-primary"
      >
        Load external image
      </button>
    );
  }

  return (
    <img
      src={src}
      alt={alt ?? ""}
      className={className}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
    />
  );
}
