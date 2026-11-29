import { Children, isValidElement, useState, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { copyText } from './clip';

function textOf(node: ReactNode): string {
  let out = '';
  Children.forEach(node, (c) => {
    if (typeof c === 'string' || typeof c === 'number') out += String(c);
    else if (isValidElement(c)) out += textOf((c.props as { children?: ReactNode }).children);
  });
  return out;
}

function CodeBlock({ children }: { children: ReactNode }) {
  const [done, setDone] = useState(false);
  const code = textOf(children).replace(/\n$/, '');
  const isMermaid = isValidElement(children) && /language-mermaid/.test(String((children.props as { className?: string }).className || ''));
  return (
    <div className="group relative my-3">
      {isMermaid && <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-faint">Mermaid diagram source</div>}
      <pre className="glass-inset overflow-x-auto rounded-[10px] border border-line p-3 font-mono text-[12.5px] leading-relaxed">{children}</pre>
      <button
        type="button"
        aria-label="Copy code"
        className="absolute right-2 top-2 hidden rounded-md bg-fill p-1 text-muted hover:text-fg group-hover:block"
        onClick={async () => {
          await copyText(code);
          setDone(true);
          window.setTimeout(() => setDone(false), 1200);
        }}
      >
        {done ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}

/** Renders the ticket documents (brief.md, po-questions.md, tech specs, handover). Mermaid fences show as source. */
export function Markdown({ children, className }: { children: string; className?: string }) {
  const navigate = useNavigate();
  const components: Components = {
    h1: (p) => <h2 className="mb-2 mt-5 text-[18px] font-semibold tracking-tight" {...p} />,
    h2: (p) => <h3 className="mb-2 mt-5 text-[15px] font-semibold tracking-tight" {...p} />,
    h3: (p) => <h4 className="mb-1.5 mt-4 text-[13.5px] font-semibold" {...p} />,
    h4: (p) => <h5 className="mb-1 mt-3 text-[13px] font-semibold text-muted" {...p} />,
    p: (p) => <p className="my-2 leading-[1.6]" {...p} />,
    ul: (p) => <ul className="my-2 list-disc space-y-1 pl-5" {...p} />,
    ol: (p) => <ol className="my-2 list-decimal space-y-1 pl-5" {...p} />,
    blockquote: (p) => <blockquote className="my-3 border-l-2 border-line-strong pl-3 text-muted" {...p} />,
    hr: () => <hr className="my-4 border-line" />,
    table: (p) => (
      <div className="my-3 overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px]" {...p} />
      </div>
    ),
    th: (p) => <th className="border-b border-line-strong px-2 py-1.5 text-left font-semibold text-muted" {...p} />,
    td: (p) => <td className="border-b border-line px-2 py-1.5 align-top" {...p} />,
    pre: ({ children: c }) => <CodeBlock>{c}</CodeBlock>,
    code: ({ className: cn2, children: c, ...rest }) =>
      cn2 ? (
        <code className={cn2} {...rest}>
          {c}
        </code>
      ) : (
        <code className="rounded bg-fill px-1 py-px font-mono text-[.92em]" {...rest}>
          {c}
        </code>
      ),
    a: ({ href = '', children: c }) => {
      if (/^https?:\/\//i.test(href)) {
        return (
          <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent-text hover:underline">
            {c}
          </a>
        );
      }
      if (/\.md(#.*)?$/.test(href) || href.includes('.wiki/')) {
        return (
          <button type="button" className="text-accent-text hover:underline" title="Open the knowledge base" onClick={() => navigate('/wiki')}>
            {c}
          </button>
        );
      }
      return <span className="text-accent-text">{c}</span>;
    },
  };
  return (
    <div className={cn('text-[13.5px]', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
