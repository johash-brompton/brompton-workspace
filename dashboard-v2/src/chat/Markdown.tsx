import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

/**
 * Model text only reaches the page through react-markdown, which escapes raw HTML (no rehype-raw), the same
 * promise chat-markdown.js made. Links open in a new tab without a referrer.
 */
export const Markdown = memo(function Markdown({ text, live = false, className }: { text: string; live?: boolean; className?: string }) {
  return (
    <div className={cn('chat-md text-[13px] leading-relaxed [&>*:first-child]:mt-0 [&>*:last-child]:mb-0', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent-text underline underline-offset-2">{children}</a>
          ),
          p: ({ children }) => <p className="my-2">{children}</p>,
          h1: ({ children }) => <h3 className="mb-1 mt-3 text-base font-semibold">{children}</h3>,
          h2: ({ children }) => <h3 className="mb-1 mt-3 text-[15px] font-semibold">{children}</h3>,
          h3: ({ children }) => <h4 className="mb-1 mt-3 text-sm font-semibold">{children}</h4>,
          h4: ({ children }) => <h4 className="mb-1 mt-2 text-sm font-semibold">{children}</h4>,
          ul: ({ children }) => <ul className="my-2 list-disc pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 list-decimal pl-5">{children}</ol>,
          li: ({ children }) => <li className="my-0.5">{children}</li>,
          blockquote: ({ children }) => <blockquote className="my-2 border-l-2 border-line-strong pl-3 text-muted">{children}</blockquote>,
          hr: () => <hr className="my-3 border-line" />,
          table: ({ children }) => <div className="my-2 overflow-auto"><table className="w-full border-collapse text-xs">{children}</table></div>,
          th: ({ children }) => <th className="border border-line bg-fill px-2 py-1 text-left font-semibold">{children}</th>,
          td: ({ children }) => <td className="border border-line px-2 py-1">{children}</td>,
          pre: ({ children }) => <pre className="my-2 overflow-auto rounded-md bg-fill px-3 py-2 font-mono text-xs">{children}</pre>,
          code: ({ children, className: c }) => (c
            ? <code className={cn('font-mono text-xs', c)}>{children}</code>
            : <code className="rounded bg-fill px-1 py-0.5 font-mono text-[12px]">{children}</code>),
        }}
      >
        {text}
      </ReactMarkdown>
      {live ? <span className="ml-0.5 inline-block h-3.5 w-[7px] translate-y-0.5 animate-pulse2 bg-accent" aria-hidden="true" /> : null}
    </div>
  );
});
