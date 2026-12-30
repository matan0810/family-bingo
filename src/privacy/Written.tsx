import type { ReactNode } from 'react';

/** The section a link within the page leads to. */
const partOf = (id: string) => `privacy-${id}`;

/** What may be taken over from the page: all else is its text alone. */
const TAGS = { P: 'p', H2: 'h3', UL: 'ul', LI: 'li', STRONG: 'strong', SPAN: 'span' } as const;
const tagOf = (name: string) => Object.entries(TAGS).find(([one]) => one === name)?.[1];

function Link({ href, children }: { href: string; children: ReactNode }) {
  // The site's own addresses are in the hash, so a link within the page only scrolls.
  if (href.startsWith('#'))
    return (
      <a
        href={window.location.hash}
        onClick={(e) => {
          e.preventDefault();
          document.getElementById(partOf(href.slice(1)))?.scrollIntoView();
        }}
      >
        {children}
      </a>
    );
  if (href.startsWith('mailto:')) return <a href={href}>{children}</a>;
  if (href.startsWith('https://'))
    return (
      <a href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  return children;
}

/** A piece of a page, drawn again by React: its words, and no more than these few elements. */
export function Written({ nodes }: { nodes: Iterable<Node> }) {
  return [...nodes].map((node, k) => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE || !(node instanceof Element)) return null;
    const inside = <Written nodes={node.childNodes} />;
    const lang = node.getAttribute('lang') ?? undefined;
    const dir = node.getAttribute('dir') ?? undefined;
    if (node.tagName === 'A')
      return (
        <span key={k} lang={lang} dir={dir}>
          <Link href={node.getAttribute('href') ?? ''}>{inside}</Link>
        </span>
      );
    const Tag = tagOf(node.tagName);
    if (!Tag) return <span key={k}>{inside}</span>;
    return (
      <Tag key={k} id={node.id ? partOf(node.id) : undefined} lang={lang} dir={dir}>
        {inside}
      </Tag>
    );
  });
}
