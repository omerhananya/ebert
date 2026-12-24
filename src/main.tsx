import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import './tokens.css';
import '../design/project/components/bundle.css';
import './app.css';
import type { Feed } from './feed.ts';

const SYNC_PAGE = 'https://github.com/omerhananya/ebert/actions/workflows/sync.yml';

const day = (date: string) =>
  new Date(date.length === 10 ? `${date}T12:00` : date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

function Home() {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const load = () =>
      fetch(`${import.meta.env.BASE_URL}data/feed.json`, { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((f: Feed) => { setFeed(f); setFailed(false); })
        .catch(() => setFailed(true));
    const onShow = () => { if (document.visibilityState === 'visible') load(); };
    load();
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, []);

  return (
    <main class="screen">
      <h1 class="title">Ebert</h1>
      <section class="stack">
        <h2 class="heading">Recently watched</h2>
        {failed && !feed && <p class="body soft">The feed could not be loaded.</p>}
        {feed && (
          <div>
            {feed.entries.map((e) => (
              <a class="film" key={e.id} href={e.link} target="_blank" rel="noopener">
                <div class="poster" />
                <div>
                  <span class="body">{e.title}</span>
                  <span class="caption soft">{[e.year, e.watchedDate && `watched ${day(e.watchedDate)}`].filter(Boolean).join(', ')}</span>
                </div>
                {e.rating !== null && <span class="caption soft" aria-label={`Rated ${e.rating} out of 5`}>{e.rating}</span>}
              </a>
            ))}
          </div>
        )}
      </section>
      <footer class="stack">
        <a class="btn label wide" href={SYNC_PAGE} target="_blank" rel="noopener">Sync from Letterboxd</a>
        {feed && <p class="caption soft">Last new activity synced {day(feed.changedAt)}</p>}
      </footer>
    </main>
  );
}

render(<Home />, document.getElementById('app')!);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}
