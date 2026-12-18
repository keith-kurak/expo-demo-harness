import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useMemo } from 'react';

// Renders GitHub comment Markdown. The comments come from our own workflows,
// but they include agent text, so the HTML is sanitized.
export function Markdown({ source, className = '' }: { source: string; className?: string }) {
  const html = useMemo(() => {
    const raw = marked.parse(source.replace(/<!--[\s\S]*?-->/g, ''), { gfm: true, async: false }) as string;
    const clean = DOMPurify.sanitize(raw, { ADD_ATTR: ['target'] });
    return clean.replace(/<a /g, '<a target="_blank" rel="noreferrer" ');
  }, [source]);
  return <div className={`markdown ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

// Inline `code` and [links](https://…) in plain step text.
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`|\[[^\]]+\]\(https?:[^)]+\))/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
        const link = part.match(/^\[([^\]]+)\]\((https?:[^)]+)\)$/);
        if (link)
          return (
            <a key={i} href={link[2]} target="_blank" rel="noreferrer">
              {link[1]}
            </a>
          );
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}
