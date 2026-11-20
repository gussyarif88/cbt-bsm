import katex from 'katex';
import React, { useMemo } from 'react';

interface MathContentProps {
  text: string;
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMixedLatex(input: string): string {
  if (!input) return '';
  // Split into block math ($$...$$), inline math ($...$), and plain text segments
  const tokenRegex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  const parts = input.split(tokenRegex);

  return parts
    .map((part) => {
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
        const expr = part.slice(2, -2).trim();
        try {
          return katex.renderToString(expr, {
            displayMode: true,
            throwOnError: false,
            strict: false,
          });
        } catch {
          return `<code>${escapeHtml(part)}</code>`;
        }
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        const expr = part.slice(1, -1).trim();
        try {
          return katex.renderToString(expr, {
            displayMode: false,
            throwOnError: false,
            strict: false,
          });
        } catch {
          return `<code>${escapeHtml(part)}</code>`;
        }
      }
      return escapeHtml(part).replace(/\n/g, '<br />');
    })
    .join('');
}

export const MathContent: React.FC<MathContentProps> = ({ text, className = '' }) => {
  const html = useMemo(() => renderMixedLatex(text), [text]);

  return (
    <span
      className={`katex-mixed-content leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
