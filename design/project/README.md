Ebert is a quiet companion for watching films closely. It is read on an iPhone, often in a dark room, by one person. Every choice should make the film feel nearer and the app feel smaller.

## Four words

- **Alive:** pictures move like breath, and are drawn from the film itself, so no two films look the same.
- **Continuous:** nothing is cut off or jumps. Ribbons run from one part of a page into the next, and what two pages share travels between them.
- **Intuitive:** a control looks like what it does, and going back returns to the same place.
- **Striking:** one large thing on each screen. Every film gets the full treatment, with or without a pack, before the film and after.

## Voice

- The app says little, in sentence case and plain words: "No pack yet", "Watch it tonight".
- A page has a one-word name: Story, Debate, Reading.
- Three or more in a list take a comma before the "and". When a list of names needs a second line, it breaks before the "and", never inside the last name.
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

## How a page is built

Every page inside a film is built the same way, so that a new one can be drawn from this list. Settle these before adding a page.

- **A picture at the top.** It is as wide as the screen, runs up behind the clock, and is drawn from facts about this film. It moves slowly from the moment the page opens.
- **The name inside the picture.** One word where possible, as wide as the screen. Part of the picture is behind it and part is in front, so it stands in the picture and not on it. What is in front covers the feet of the letters or crosses them as a line. Shapes that pass close to each other either clearly overlap or do not touch: no torn ends, ticks or stray pieces. Every letter must still be readable.
- **One line under the name.** It says what this film's page is about. On Debate it is the question being answered.
- **Both stay.** Picture, name and line move up with the page and stop at the top, at the size they had. The text slides under them. Scrolling never moves, shrinks or speeds up a picture.
- **The picture goes on in the text.** What the top shows returns beside or behind the words: a theme's ribbon with its beads, a wave under each voice, a kind of reading named in the colour of its leaves.
- **It ends where the text does.** No empty space to scroll into. At the end is the way on to the next page.
- **Nothing else moves the reader.** One way back at the top left, and beside each other's pages along the ribbon at the bottom.

Two pages are exceptions. Anecdotes is a deck of cards that fits the screen and never scrolls, because its cards are the picture. Tonight never scrolls either: one large poster, and a shelf that holds still.

## Pictures

- Each pillar has one picture, drawn from facts about the film. `docs/RULES.md` says which. Never draw something the facts do not say.
- A picture fades out at its lower edge. It should never look cut.
- Everything drawn is flat colour, worn like old print, all to the same degree. The wear lies still. Controls are clean: the bar at the bottom, buttons and the way back.
- A ribbon ends at something: a name, a bead or the next page. One that has nowhere to go fades out, and never stops short.

## Motion

- Slow, smooth and within the same limits for every film. Never harsh, never a flash.
- A touch is answered at once by something small, and the large change follows calmly. Touching quickly never makes a screen flicker.
- The Animations switch stops everything. Pictures stay, and ease to a stop. Watch mode never moves.

## Space and shape

- Use `space-4` for the screen gutter.
- A button is a word in the reading face with a ribbon running to a bead: filled for the main action, open for the other. Small ones are underlined by a ribbon. Fields use `radius-card`, and posters use `radius-poster`.
- Every target is at least 44px. The two tabs stay in place.
- Use words instead of icons, except for Settings beside the title on Films, the sites a film links to, and the tab that is not open.
- The bar at the bottom is always `bar-colour`, a neutral grey, whatever film is on screen, so it never competes with a film's colours. The open tab's name is in `ink`. On a pillar, a theme or another page of a film it becomes a ribbon with a bead for each page beside that one.
- Back goes up one level: from a page to its film, from a film to the tab it was opened from. Moving sideways never adds a step. The way back is a ribbon from the left edge, an arrow, and the film's poster once the large one is out of sight.
- A film's name takes about two lines at most: a longer one is set smaller, so the poster stays in view. A dark poster fades into the page; a pale one sinks through a colour that is already in it: the film's own where the paper has that hue, and otherwise a deeper shade of the paper. Never dye a poster with a colour it does not have there.
- Words slide under the top bar at a clean edge. They are never faded or fogged. On a film's page the ribbons run on over that edge, behind the way back, to the top of the screen.
- A poster never comes up alone. Its fade and the film's name arrive with it, and move with it from page to page.
- Nothing covers a poster but the end of its own fade. Tonight and every film's page show it across the top, with the text below.
- On Tonight every film stands on the line of the bottom bar as a whole poster, edge to edge and flat. The shelf never moves. The film that is shown stays in its place and stands a little taller, and its poster grows from there to fill the screen.
