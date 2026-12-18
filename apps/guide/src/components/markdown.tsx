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

// Inline `code` in plain step text.
export function Inline({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('`') && part.endsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : <span key={i}>{part}</span>,
      )}
    </>
  );
}
