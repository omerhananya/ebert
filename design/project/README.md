Ebert is a quiet companion for watching films closely. It is read on an iPhone, often in a dark room, by one person. Every choice should make the film feel nearer and the app feel smaller.

## Voice

- The app says little, in sentence case and plain words: "No pack yet", "Watch it tonight".
- People do the talking. Every note shows who said it and where.
- Never praise, nudge or count. No streaks, totals, exclamation marks or emoji.

## Colour

- Every screen sits on `ground`, the same for every film. Lines and space separate things, not boxes.
- Write in `ink`, with `ink-soft` for sources and dates.
- `accent` is for the main action, the chosen tab and the way onward. Text on it is always `on-accent`.
- Inside a film, `accent`, `second` and `dim` take the three strongest colours of its poster. `src/art.ts` lightens them until they can be read on `ground`.
- `watch-ground` and `watch-red` belong to watch mode alone. There is no light theme.

## Type

- Newsreader is for films and people: titles, pillars, paragraphs and the reader's own notes. Let it be large.
- Figtree is for the app: buttons, labels, dates and source details.
- Nothing is smaller than `caption`. Text styles are in rem so that they follow the iPhone's text size setting.

## Pictures

- Each pillar has one picture, drawn from facts about the film. `docs/RULES.md` says which. Never draw something the facts do not say.
- A picture runs behind the top bar, with a shade that keeps the text readable, and fades out at its lower edge. It should never look cut.
- On a pillar page the picture shrinks to a banner as you read and grows back at the top. The title joins it once the large one has gone.

## Motion

- Slow, smooth and within the same limits for every film. Never harsh, never a flash.
- The Animations switch stops everything. Pictures stay, and ease to a stop. Watch mode never moves.

## Space and shape

- Use `space-4` for the screen gutter.
- Buttons are pills, fields use `radius-card`, and posters use `radius-poster`.
- Every target is at least 44px. The two tabs stay in place.
- Use words instead of icons. Settings is the one exception, beside the title on Tonight.
- Nothing covers a poster. Tonight and every film's page show it across the top, with the text below.
