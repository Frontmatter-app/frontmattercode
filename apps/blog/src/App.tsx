import { Moon, Server, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ARTICLES } from './articles';
import './blog.css';

export function App() {
  const [activeSlug, setActiveSlug] = useState<string>(() => {
    const param = new URLSearchParams(window.location.search).get('post');
    return ARTICLES.some((a) => a.slug === param)
      ? (param as string)
      : ARTICLES[0].slug;
  });
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [serverOrigin, setServerOrigin] = useState('http://localhost:5173');

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('post', activeSlug);
    window.history.replaceState(null, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSlug]);

  const article =
    ARTICLES.find((a) => a.slug === activeSlug) ?? ARTICLES[0];

  return (
    <div className="blog-root" data-theme={theme}>
      <header className="blog-nav">
        <div className="blog-nav-inner">
          <div className="blog-logo">
            <span className="blog-logo-dot" />
            <span>fieldnotes.dev</span>
          </div>

          <nav className="blog-post-tabs" aria-label="Articles">
            {ARTICLES.map((entry) => (
              <button
                key={entry.slug}
                type="button"
                className="post-tab"
                data-active={entry.slug === article.slug}
                onClick={() => setActiveSlug(entry.slug)}
              >
                {entry.title.split(':')[0].replace('Understanding ', '').replace('Designing ', '').replace(' in CSS', '')}
              </button>
            ))}
          </nav>

          <div className="blog-tools">
            <label className="server-pill" title="Codeframe Embed Server Origin">
              <Server size={12} />
              <input
                type="text"
                value={serverOrigin}
                onChange={(e) => setServerOrigin(e.target.value)}
                aria-label="Codeframe server URL"
              />
            </label>

            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle theme"
              title="Toggle light / dark theme (syncs to all Codeframe embeds)"
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          </div>
        </div>
      </header>

      <header className="article-hero">
        <div className="article-hero-inner">
          <div className="article-eyebrow">
            <span>{article.category}</span>
            <span>·</span>
            <span>{article.readTime}</span>
          </div>
          <h1>{article.title}</h1>
        </div>
      </header>

      <main className="article-body">
        {article.render({ serverOrigin, theme })}
      </main>

      <footer className="article-footer">
        <div className="footer-nav">
          {ARTICLES.filter((a) => a.slug !== article.slug).map((next) => (
            <button
              key={next.slug}
              type="button"
              className="next-card"
              onClick={() => setActiveSlug(next.slug)}
            >
              <span className="next-cat">{next.category}</span>
              <strong>{next.title}</strong>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
