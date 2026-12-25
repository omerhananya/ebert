Ebert is a quiet companion for watching films closely. It is read on an iPhone, often in a dark room, by one person. Every choice should make the film feel nearer and the app feel smaller.

## Four words

- **Alive:** pictures move like breath, and are drawn from the film itself, so no two films look the same.
- **Continuous:** nothing is cut off or jumps. Ribbons run from one part of a page into the next, and what two pages share travels between them.
- **Intuitive:** a control looks like what it does, and going back returns to the same place.
- **Striking:** one large thing on each screen. Every film gets the full treatment, with or without a pack, before the film and after.

## Voice

- The app says little, in sentence case and plain words: "No pack yet", "Watch it tonight".
- People do the talking. The text names those who made the film. Critics and scholars are "one critic" or "a scholar" there, and are credited underneath.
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
- A pillar's picture runs behind the top bar, with a shade that keeps the text readable, and fades out at its lower edge. It should never look cut.
- On a pillar page the picture, the name and the line under it scroll up with the page and stop at the top. Scrolling never moves the lines of a picture. A page ends where its text does.

## Motion

- Slow, smooth and within the same limits for every film. Never harsh, never a flash.
- The Animations switch stops everything. Pictures stay, and ease to a stop. Watch mode never moves.

## Space and shape

- Use `space-4` for the screen gutter.
- A button is a word in the reading face with a ribbon running to a bead: filled for the main action, open for the other. Small ones are underlined by a ribbon. Fields use `radius-card`, and posters use `radius-poster`.
- Every target is at least 44px. The two tabs stay in place.
- Use words instead of icons, except for Settings beside the title on Films, the sites a film links to, and the tab that is not open.
- The bar at the bottom is always `accent-soft`, whatever film is on screen. On a pillar, a theme or another page of a film it becomes a ribbon with a bead for each page beside that one.
- Back goes up one level: from a page to its film, from a film to the tab it was opened from. Moving sideways never adds a step. The way back is a ribbon from the left edge, an arrow, and the film's poster once the large one is out of sight.
- A film's name takes about two lines at most: a longer one is set smaller, so the poster stays in view. A dark poster fades into the page; a pale one sinks through a colour that is already in it: the film's own where the paper has that hue, and otherwise a deeper shade of the paper. Never dye a poster with a colour it does not have there.
- Words slide under the top bar at a clean edge. They are never faded or fogged. On a film's page the ribbons run on over that edge, behind the way back, to the top of the screen.
- A poster never comes up alone. Its fade and the film's name arrive with it, and move with it from page to page.
- Nothing covers a poster but the end of its own fade. Tonight and every film's page show it across the top, with the text below.
- On Tonight the other films stand on the line of the bottom bar as whole posters, edge to edge and flat. The one picked grows out of its place, and the large one takes that place, so no poster is seen twice and no place is ever empty.
