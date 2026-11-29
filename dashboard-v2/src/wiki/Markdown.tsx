import * as React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import { slug } from './frontmatter';

function text(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(text).join('');
  if (React.isValidElement(node)) return text((node.props as { children?: React.ReactNode }).children);
  return '';
}

function CodeBlock({ children }: { children: React.ReactNode }) {
  const [done, setDone] = React.useState(false);
  const raw = text(children).replace(/\n$/, '');
  return (
    <div className="glass-inset group relative my-3 rounded-[10px]">
      <button
        type="button"
        title="Copy"
        className="absolute right-2 top-2 rounded-md bg-fill p-1 text-muted opacity-0 transition hover:text-fg group-hover:opacity-100"
        onClick={() => {
          void navigator.clipboard?.writeText(raw);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        }}
      >
        {done ? <Check className="size-3.5 text-green" /> : <Copy className="size-3.5" />}
      </button>
      <pre className="overflow-auto px-3.5 py-3 font-mono text-[12px] leading-relaxed">{children}</pre>
    </div>
  );
}

export function Markdown({ source, onInternalLink }: { source: string; onInternalLink: (href: string) => void }) {
  const components = React.useMemo<Components>(() => {
    const heading = (Tag: 'h1' | 'h2' | 'h3' | 'h4', cls: string) =>
      function H({ children }: { children?: React.ReactNode }) {
        return (
          <Tag id={slug(text(children))} data-heading className={cls}>
            {children}
          </Tag>
        );
      };
    return {
      h1: heading('h1', 'mb-3 mt-1 text-[22px] font-semibold tracking-[-.02em]'),
      h2: heading('h2', 'mb-2 mt-6 border-b border-line pb-1 text-[17px] font-semibold tracking-[-.015em]'),
      h3: heading('h3', 'mb-1.5 mt-5 text-[14.5px] font-semibold'),
      h4: heading('h4', 'mb-1 mt-4 text-[13px] font-semibold text-muted'),
      p: ({ children }) => <p className="my-2.5 text-[13.5px] leading-[1.65]">{children}</p>,
      ul: ({ children }) => <ul className="my-2.5 list-disc space-y-1 pl-5 text-[13.5px] leading-[1.6]">{children}</ul>,
      ol: ({ children }) => <ol className="my-2.5 list-decimal space-y-1 pl-5 text-[13.5px] leading-[1.6]">{children}</ol>,
      blockquote: ({ children }) => (
        <blockquote className="my-3 border-l-[3px] border-line-strong pl-3.5 text-muted">{children}</blockquote>
      ),
      hr: () => <hr className="my-5 border-line" />,
      a: ({ href = '', children }) => {
        if (/^(https?:|mailto:)/.test(href)) {
          return (
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent-text hover:underline">
              {children}
            </a>
          );
        }
        if (href.startsWith('#')) {
          return (
            <a
              href={href}
              className="text-accent-text hover:underline"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              {children}
            </a>
          );
        }
        return (
          <a
            href="#"
            className="text-accent-text hover:underline"
            onClick={(e) => {
              e.preventDefault();
              onInternalLink(href);
            }}
          >
            {children}
          </a>
        );
      },
      pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
      code: ({ className, children }) =>
        className || String(children).includes('\n') ? (
          <code className={className}>{children}</code>
        ) : (
          <code className="rounded bg-fill px-1.5 py-px font-mono text-[12px]">{children}</code>
        ),
      table: ({ children }) => (
        <div className="my-3 overflow-auto rounded-[10px] border border-line">
          <table className="w-full border-collapse text-[12.5px]">{children}</table>
        </div>
      ),
      th: ({ children }) => (
        <th className="border-b border-line bg-fill px-3 py-1.5 text-left text-xs font-semibold">{children}</th>
      ),
      td: ({ children }) => <td className="border-b border-line px-3 py-1.5 align-top">{children}</td>,
      img: ({ src, alt }) => <img src={src} alt={alt} className="my-2 max-w-full rounded-lg" />,
    };
  }, [onInternalLink]);

  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {source || '_No content available._'}
    </ReactMarkdown>
  );
}
