Ebert is a quiet companion for watching films closely. It is read on an iPhone, often in a dark room, by one person. Every choice should make the film feel nearer and the app feel smaller.

## Four words

- **Alive:** pictures move like breath, and are drawn from the film itself, so no two films look the same.
- **Continuous:** nothing is cut off or jumps. Ribbons run from one part of a page into the next, and what two pages share travels between them.
- **Intuitive:** a control looks like what it does, and going back returns to the same place.
- **Striking:** one large thing on each screen. Every film gets the full treatment, with or without a pack, before the film and after.

## What it is not

- Not a critic. It gathers what people said and shows where they agree and differ. The reader decides what matters.
- Not a game. No streaks, scores, totals or praise.
- Not a website. See Behaves like an app.
- Not a showroom. No gloss, no 3D, no tilted cases, no boxes around things.

## Voice

- The app says little, in sentence case and plain words: "No pack yet", "Watch it tonight".
- A page has a one-word name: Story, Debate, Reading.
- Three or more in a list take a comma before the "and". When a list of names needs a second line, it breaks before the "and", never inside the last name.
- People do the talking. The text names those who made the film. Critics and scholars are credited underneath, and the text never mentions them: no "says one critic", no "a scholar finds" (decided on 28 December 2026). Where two of them disagree, the text does too: "Or it is…", or a question.
- A sentence about the film says the thing itself.
- Never praise, nudge or count. No exclamation marks or emoji.

## Colour

- Every screen sits on `ground`, the same for every film. Lines and space separate things, not boxes.
- Write in `ink`, with `ink-soft` for sources and dates.
- `accent` is for the main action, the way onward and what is chosen in a list.
- `bar-colour` is for the bar at the bottom and nothing else. It is neutral, and the same for every film.
- Inside a film, `accent`, `second` and `dim` take the three strongest colours of its poster, softened as below. Shades of grey are used only when the poster has no colour.
- **Every colour that is drawn is a soft pastel, and still vivid and clear** (decided on 28 December 2026, board 298 of the navigation canvas, and tuned after Omer's note “but still sharp”). It is like the pigment of a chalk pastel: never neon, never dull or greyish. A red stays a red and does not turn pink. A white is the white of paper. The three colours of a film stay clearly apart. The Guide, Settings, the tour, the glossary, the empty Notebook, the layer for a turned phone, and the icon have colours of the same kind, so that the app looks the same everywhere. Only the colours are soft: the wear stays exactly as it is, edges are sharp, and posters are never changed. `pastels` in `src/art.ts` does it, and a new colour in `tokens.json` has to be of this kind. Turned down: the full colours of the poster (297), and a wear with the grain of chalk.
- A theme's page is the one page with a ground of its own: a deep shade of that theme's colour. It is as deep as it must be for `ink` on it to have a contrast of 12, so a pale colour gives a darker ground than a strong one. Where the lines pass the page's name, pale ones are darker too, so that every letter stands out. The band of the theme on the film's page is lighter, because only one large word stands on it: always 34% of its ribbon's colour over the ground, so that two bands never look alike where their ribbons do not (Omer's note, 27 December 2026).
- The card being read in Anecdotes is `print` on `paper`, for every film. The cards behind it take the film's colours.
- On a wave in Debate the words are `on-light` or `on-deep`, whichever reads best.
- What someone writes, they write in `print` on `paper`. Once saved it is `ink` on `ground`, like everyone else's words.
- `watch-ground` and `watch-red` belong to watch mode alone. There is no light theme.
- `guide-orange`, `guide-sand` and `guide-blue` belong to the Guide, which belongs to no film. Settings and an empty Notebook belong to no film either, and use them too. The way back from it to a film keeps that film's colours.

## Type

- Newsreader is for films and people: titles, pillars, paragraphs and the reader's own notes. Let it be large.
- Figtree is for the app: buttons, labels, dates and source details.
- Nothing is smaller than `caption`. Text styles are in rem so that they follow the iPhone's text size setting.
- **With very large text** a large word grows only until it is as wide as the page, so it is never cut or broken. What is read, paragraphs and sources, goes on growing. The names on the ribbon at the bottom stay inside it. At the usual sizes none of these limits is reached (26 December 2026).
- Small words in a film's colour are made light enough to read: at least 4.5 to 1 on what they lie on.
- Lines of sources stand at least 24px apart, so a finger can tell one from the next.
- **For a screen reader** every page says its name and its film, and whatever is done with a swipe can also be done with a button it can find.

## How a film's page is built

The same for every film, with or without a pack, before it and after. **The whole page is about two screens of a phone** (decided on 26 December 2026, board 212): the poster and the name take the first, and everything else the second. **Its credits are there to be read and touched** (Omer's note, 26 December 2026): 15px, never smaller, and every name whole on one line with a place of its own to touch. Each pillar takes the room its credits need, the space before the next one is always the same, and the ribbons and beads follow. **Camera always has two credits,** “Shot by” and under it “Edited by”, because cutting is part of that pillar. Many animated films have nobody credited with the camera, and then the editor stands there alone. The credits stop there: Ebert is no list of everyone who worked on a film (Omer's note, 28 December 2026: no animators beside the actors). When something is added, something else gives way. Turned down: three screens, other kinds of weave (204 to 210), upright words (205), and a wider weave with thicker ribbons (213).

1. The poster, running up behind the clock and fading into the page.
2. The film's name, then two lines that never wrap, in one size: who, when, and how long, and under it every kind of film it is (Omer's idea, 28 December 2026). A kind is a link to its chapter in the Guide, or grey when it has none.
3. The main action. What the reader wrote is not shown here (Omer's note, 27 December 2026): the icon of Notes at the foot leads to it.
4. The five pillars, Story, Acting, Staging, Camera and Sound, each a large word with its makers under it. The ribbons come in under the name and run past them.
5. The themes, each a band in its colour, where its ribbon ends.
6. Debate, Anecdotes, Lineage, Reading, and Notes, as five icons down the left side, without words. Each says its name to a screen reader.
7. Beside the icons, Tonight, Watchlist, and Watched, where the ribbons end. A touch on Tonight fills Watchlist too, and a second one takes both back, with no question asked (28 December 2026). Each ribbon runs on past its theme, turns at the foot, and ends in a bead beside one word (decided on 26 December 2026, board 188). The day and the rating stand under the film's name and are not said again here. Turned down: one ribbon for all three (186), and a band for each page (187).
8. The same film on other sites, as marks: Letterboxd, Rotten Tomatoes, and IMDb, then its trailer on YouTube and TMDB's page on where to watch it. Each has its own mark. They stand close above the bar.

What a film does not have is left out. It is never shown as empty.

## How a page inside it is built

Every page inside a film is built the same way, so that a new one can be drawn from this list. Settle these before adding a page, and look at it in Claude Design before building it.

- **A picture at the top.** It is as wide as the screen, runs up behind the clock, and is drawn from facts about this film. It moves slowly from the moment the page opens.
- **The name inside the picture.** One word where possible, as wide as the screen. Part of the picture is behind it and part is in front, so it stands in the picture and not on it. What is in front covers the feet of the letters or crosses them as a line. A line is in front for its whole length or behind for its whole length, never both. Shapes that pass close to each other either clearly overlap or do not touch: no torn ends, ticks or stray pieces. Every letter must still be readable.
- **A name of several words** is set in two lines at most, as large as the longer line allows. It grows upward from its foot, so it is never cut and never pushes the line under it.
- **One line under the name.** It says what this film's page is about. On Debate it is the question being answered, and it stands in the picture (31 December 2026, Omer's note): on the front wave, which is a deep shade of the first voice's colour, 34% of it over the ground, like the band of a theme. That wave ends in a wavy, worn edge, never in a straight dark strip or a blur, and the answers go away under it. The next question comes up on a wave of the same shade and takes its place there, while the one before goes softly before it reaches the name.
- **Both stay.** Picture, name and line move up with the page and stop at the top, at the size they had. The text slides under them. Scrolling never moves, shrinks or speeds up a picture. On a person's page it only fills the place their photo had.
- **The picture goes on in the text.** What the top shows returns beside or behind the words: a theme's ribbon with its beads, a wave under each voice, a bead beside each piece to read in the colour of its leaves.
- **It ends where the text does.** No empty space to scroll into. At the end is the way on to the next page.
- **Nothing else moves the reader.** One way back at the top left, and beside each other's pages along the ribbon at the bottom.

Each page has a picture of its own kind: folds, rings, a set, frames, waves of sound, threads, voices, lines of films, a book, written lines. A new page never borrows one, except a person's, which takes its pillar's.

Someone who does several things has one page. Under their name is all of it, and each film says what they did there. Its picture is that of the credit the reader touched.

Two more pages are exceptions. Anecdotes is a deck of cards that fits the screen and never scrolls, because its cards are the picture. Tonight never scrolls either: one large poster, and a shelf that holds still. Each visit brings other films, and the one chosen for tonight stays. **Their posters are chosen to be many-coloured together** (Omer's idea, 29 December 2026): after the films that are there for a reason, each place goes to the poster that adds the most colour to the others. The most colourful one is shown large when Tonight opens, unless a film was chosen or the last evening led to one. A row of dark or grey posters looks tired, however good the films are.

## Motifs and pictures

Everything drawn is one of two kinds.

**A motif** comes back all over the app and means the same thing each time.

- **The ribbon with beads** is a way along something: the pages of a film, the pieces to read, what is true of a film. A bead is one stop, and a full bead is where you are or what is so. A button is a short ribbon that ends in its bead.
- **The written line**, a slab for each word, marks words that someone wrote down or kept.
- **Paper** holds one thing at a time, to read or to write: an anecdote, a note.
- **Posters in a row** are films to choose from. They stand still.

**A picture** belongs to one subject: folds for Story, rings for Acting, a set, frames, waves of sound, voices, a book. The page of someone who made films uses the picture of the pillar they work in. A picture says what the page is about, and a motif says what you can do or whose words these are.

How they go together:

- One picture on a page, at the top. Below it, one motif carries on in the picture's colours. A page has no second picture, and no more than two motifs in view at once. The Notebook is the one exception: the pillars' pictures meet there, a part of each, because it gathers what was written on their pages.
- The picture is what moves most. A motif only sways.
- A motif becomes a picture only where the page is about the thing it stands for: written lines on Notes, ribbons on a theme.
- A new page first looks for a motif that already says it. A new picture is drawn only for a new kind of subject.
- The same wear lies on both, at the same strength. That is what makes them one hand, whether the shape is new or known.
- If a motif makes a page busy, it goes. Tonight has none but its posters.
- Pages that belong together are joined by what they share: the same picture, the same colour, the same bead. Never by a line that runs or drips down the page from one thing to the next. The film's own page is the exception, because its ribbons are its themes and end at what can be changed. A ribbon in a list is short and lies across its own row.

## Lineage

The films before and after a film. Chosen on 25 December 2026 from board 54.

- **One line for each film,** in its poster's colour, oldest from the left. They come in from all over, pass the name together and leave as one. This film's line is the only one in front of the name, about twice as wide as the others and in full colour. The others are darker and stand back. It crosses the foot of the L, where there is room, so every letter stays whole.
- **The list is the one a person's page has:** a poster, a name, and a short ribbon to a bead that is full once the film has been seen and half full while it is on the watchlist. The board had one long ribbon down the page. That was turned down later for every page, so it is not here. Beads on a weave or a ribbon that goes on from the picture were tried again on boards 284 to 286, and turned down (28 December 2026).
- **This film stands out in the list too:** a band in its own deep colour from side to side, like the themes on a film's page, with a larger poster and name.
- **A series has its own section,** "The series", after "Influences" and before the director's films. It is the same list, with this film's band in it. A film alone has none (asked for on 26 December 2026).
- **The names lead on.** The director and the crew in the headings open their own pages.
- **Lines come in once.** Until it is known how many films there are, none are drawn, so that no line has to jump aside.

## The Guide

For learning how films work, and what that does to someone watching. Chosen on 25 December 2026 from boards 134 to 137 and 140 to 142 of "Ebert guide", and drawn on 153 to 162. The opening is board 163, the chapters are boards 171 to 173, and the way through it is board 175.

- **It stands by itself,** in the middle of the bar, and looks like the rest of the app: dark, with a picture and a large name at the top that stay while the text scrolls under them.
- **Its pictures play by themselves.** Nothing on them answers a touch, and nothing makes a sound. Choices, sliders and a music box were all tried, and turned down as distracting (25 December 2026).
- **Each picture goes from one way of showing a thing to the other,** and rests at both: a weight that drops unseen, then one that hangs in full view; soup, then a coffin, in an eye that never changes; every light sharp, then only one string; the room from far, then from close; small quick notes, then heavy slow ones; a cut before the words are over, then one after a pause.
- **It is abstract:** lines and simple shapes, without people, and without letters or words (Omer's note, 27 December 2026). Never a stick figure, nor a stroke with a dot for a head: they looked out of place (Omer's note, 27 December 2026). A thing stands where someone would: a house, a boat, a ball, a car, a chair, a cat, or only an eye, a mouth, or a hand. The outline of a head is left only where a chapter is about one person, or what they wear. Every chapter has a picture of its own, and none may look like that of a pillar, a theme, a person, or another page.
- **Its colours are its own:** `guide-orange`, `guide-sand` and `guide-blue`.
- **It opens on its parts.** Each has a picture of its own, its large name, and the names of its chapters. A part opens a page with its chapters. The way back goes to where the reader came from: chapter, part, Guide. From a film opened in a chapter it goes back to that chapter, where it was left.
- **You move through it as through a film** (decided on 26 December 2026, board 175). The first page has pictures, as Films has posters. A part has its chapters as large names on three ribbons that weave down past a bead for each, as a film's page has its pillars. In a chapter the bar at the bottom becomes the ribbon of beads, one for each chapter of the part, and a finger slides along it. The bead of the open chapter is full, and its name is not repeated there, since it already stands large at the top. The names come up only while a finger slides. A long chapter name goes on two lines, so that it never makes the others small. Only the last chapter of a part ends with a link, `Next: Joining`. After the parts comes the Glossary, which opens like one of them: a picture, its large name, and its first and last term. It was only the words `All terms` before, and nobody could tell that they were a button (Omer's note, 27 December 2026). Turned down: only the bar changed (176), and parts without a page of their own (177). No page ends on a ribbon button that leads to another page, and none of a film's pages ends on a `Next:` (removed on 27 December 2026): the bar and the way back are enough.
- **Everything there is to see explains something.** A chapter has one picture at the top, one drawing beside its main idea, and posters wherever films are listed. A list of films is never only text. Nothing is there for decoration.
- **A chapter is there to be read.** Calm text on the ground, in short paragraphs. Only `What it does to you` lies on a wave, the orange one. The picture at the top goes at half its speed while the text is read, and never stops. The book is named once, at the end, as a plain credit: its title and the pages, with no sentence around them. Once a chapter draws on more than one book, they stand there as a list, like a bibliography (decided on 26 December 2026).
- **The order of a chapter:** the question, what it is, what it does to you, more about it, what to look for in which films, then what is said in one or two of the reader's own films. A term is a link in the text, with a line under the words that describe it, and its card gives its name and meaning (decided on 26 December 2026). There is no list of terms at the end. What does not exist is left out.
- **A film in the Guide always opens its own page,** never one of the pages under it (26 December 2026).
- **Words in a drawing stand close under what they name,** and far from whatever comes next, so nobody has to ask which of the two is meant.
- **Its movement can be seen without waiting for it.** Each picture has its own pace, and those with little in them move further and faster. They were slower at first, and could hardly be noticed (25 December 2026).
- **With animations off** each picture stands at a moment that still explains what it is for.
- **Films to look for** have their poster, their year, and one thing to look for. The first film is always large, in every chapter, and fades into the page as on its own page (26 December 2026). A poster with a border of its own does not come first, because its edge would show, and neither does one whose title would lie behind the film's name. A touch opens a film. The large poster is always the one of the film's own page, and an empty sky at its top goes up out of its place there too (28 December 2026: Moonrise Kingdom).
- **What scrolls up in the Guide goes under one soft shade,** as on a film's page. The first chapter of a part stands close under the bend of the ribbons (28 December 2026).
- **The way back from a term** goes to the page the term was on, the Glossary or a chapter, where it was left (28 December 2026).
- **A chapter on a whole film waits for the film** (28 December 2026). Until it has been seen, there is its picture, its question, “This has spoilers.”, the film itself, and “Read it anyway” with its ribbon and bead, beside the warning and never under the film.
- **A single passage that gives a film away waits too** (28 December 2026). It keeps its place in the chapter and its name, with “This has spoilers.” and “Read it anyway”, until that film has been seen. The rest of the chapter is open.
- **Eighty-five chapters,** in ten parts: Telling, Looking, Showing, Joining, Kinds of film, Beyond genres, Movements, Meaning, Whole films, and Making. Every genre the book says enough about has one (28 December 2026). Adventure, family, superheroes, and history have none, since it does not. The name of a chapter has the word that leads to it: Crime and thrillers, Drama and romance. **A film can be several kinds,** so its page names all of them, in a line of their own under who, when, and how long. The kind whose chapter in the Guide shows the film comes first, so the two never contradict each other. A part has at most as many chapters as its bar can hold with room between the beads. Each opens with a question. Names are plain words, and no chapter has the name of a pillar: Score, not Sound.
- **Turned down for the Guide:** a ribbon for each part with every chapter on it (board 164), as crowded; chapters with too much happening (166 and 167), as style over substance; and chapters with too little (168 to 170), as empty.
- **Its words come from one book,** *Film Art*, 12th edition: the chapters from its pages and its appendices, the terms from its glossary and its text. They are told in short, plain words. What the book does not say is not shown.
- **The way in from a film:** the card of a term leads on to the chapter about it. **The way back:** the film's poster beside the arrow, in the film's colours. It goes to the page the reader came from, also after going on to other chapters.
- **What it takes from the book** was settled on 28 December 2026, after the whole of it had been read. In: everything that helps someone watch, talk, or write about a film, down to its appendices on writing and on adaptation. Left out: how films are paid for, sold, and shown; job titles; how projectors and sensors work; how long an essay should be; games, songs, and series made from films; lists of books and discs; and examples that show nothing new.

- **The Glossary** is board 273 (decided on 27 December 2026), and has that name wherever it is named. On the Guide's first page its picture is a drawer of cards with plain coloured tabs. One after another comes up with its word, its picture, and its lines, and goes back into its place. On its own page the picture is a stage on which every term is acted out, one after another, about four seconds each. **Each has a drawing of its own, and each grows out of the one before:** lines bend into the next ones, and nothing is cut. They come in no order, since going down the list felt like a machine (Omer's note, 27 December 2026): each is followed by one that it turns into easily, chosen by chance from the nearest few. The term on the stage is orange in the list. It is also on **a slip of paper** at the foot of the page, right over the tabs (Omer's note, 28 December 2026: at the top it was there twice when its card was open). The slip lies on a pile, with the orange and the blue sheet of the term cards behind it (board 279, decided on 27 December 2026, because it is a small version of the card that it opens). When the stage goes on, the slip is taken away to the left and the next one lies under it, while the list above never moves. A finger can swipe it too: to the left for another term, to the right to bring back the one before. A touch on it, or on a word in the list, unfolds the slip upwards into the card of its term. The lower edge stays where it was, and closing folds it back. There is never a second card, and a term is never there twice: the list goes dark as the card rises and comes back as it folds, in one movement, and the stage above stays bright, so that a term is read while it is acted out. Turned down: a line under the name, a broad orange banner, the bare name (277), the ribbon that parts (278), and a brush stroke (280). While a card is open the stage stays with its term. **What the terms are about** is chosen from a menu in the corner, across from the way back, the same one that sorts Films (board 281, decided on 27 December 2026). It can be reached from anywhere in the list. The chosen word stands beside its icon, both in orange, and `All` brings the rest back. Turned down: beads under the name, beads at the foot in the place of the tabs, which looked like a way to other pages, words in a row (282), and tabs on the cards (283). Further down the stage grows smaller, and both it and the slip stay, so that it is always clear what is acted out (Omer's note, 28 December 2026). The list goes by between the two and fades out behind them, and the stage shows only terms that can be seen in the list. A touch puts a term on the stage and brings up its card.
- **A ribbon with eight beads chooses what the terms are about:** Story, Light, Frame, Moving, Cutting, Sound, Making, and Ideas. One is chosen at a time, and a second touch lets all of them back in. With animations off the stage stands still.

## A term

A craft term is explained where it is used. Chosen on 25 December 2026 from boards 62 and 75.

- The word has a line under it in the film's first colour, worn like any other. On a wave in Debate the line has the colour of the words.
- **Few lines, each worth a touch** (Omer's note, 27 December 2026): a term has its line once on a page, two in a paragraph and four on a page at most. A word that also means something else has none, unless the pack says it is meant.
- In the Guide and in a pack the words with a line need not be the term itself: `the whole room first` leads to Establishing shot. A long link breaks over lines like any other words.
- A touch brings up a paper card from below, over the page it belongs to. The two cards behind it take the film's two main colours, as in Anecdotes. A touch anywhere, or a flick down, sends it away.
- When a chapter of the Guide is about the term, the card leads on to it: `Read more`.

## People

Every name in a credit leads to that person's page: who they are on this film, and their films in order.

- **The person chooses the picture, never the credit that was touched.** Everyone has one, that of the work they are known for according to TMDB, so Paul Thomas Anderson has a director's arches even when reached as a writer. It is the picture their pillar has, so a composer stays among Sound's waves. An editor stands with Camera, but has a picture of their own.

| Who | Picture |
|---|---|
| Actor | Acting's rings, around the face |
| Cinematographer | Camera's frames, with the person in the largest |
| Composer | Sound's waves, behind and in front |
| Writer | Story's folds, wound around the person |
| Production designer | Staging's set, with the person behind it |
| Editor | Strips of cut film, with the photo as one slanted piece among them. No cut lines cross the face |
| Director | Arches, one inside another. Broken into words when they also wrote at least half of the films they directed |

- **The films bring the colour.** Each part of the picture has the colour of one of their films, from its poster.
- **The person is soft grey.** A photo is printed on `bar-colour`, the same wherever the reader came from. It never takes a film's colour, because one person has many films. Only its tone and its outline change, never the face.
- **The photo is part of the picture.** It is cut to the picture's own shapes: a ring, an arch, the steps of a set, the slant of a cut. It never lies on top as a plain box or circle that the picture knows nothing of.
- **Scrolling gives the photo back to the picture.** By the time the name has stopped at the top, only the picture is above it. The photo leaves the way the picture runs: rings and arches close inwards, waves and folds take it from below along their curve, frames one at a time, strips from both sides, and a set is raised in front of it. It is soft and slow, follows the finger with a slight glide, never passes through black, and comes back the same way. What is already drawn stays where it is.
- **Beside each film is a ribbon that ends in a bead,** in that film's colour. Full means seen, half full, from the left, means on the watchlist, and open means neither. The ribbon is the thicker the fuller its bead (Omer's note, 27 December 2026).
- Without a photo, the picture is whole from the start. A photo that is still coming has its place kept, and never fades in.
- **Grey means not known yet.** A film whose poster has not been read is grey, never in some other film's colours or the app's own.

## Pictures

- Each pillar has one picture, drawn from facts about the film. `docs/RULES.md` says which. Never draw something the facts do not say.
- **Sound and Acting follow what people say of the film** (decided on 28 December 2026, boards 288 and 290). The lines of Sound and the rings of Acting move and lie the way at least two people describe them: plucked strings, voices over each other, no score, deadpan, still, wild. Before, they came from the genre, and looked alike in most films. Genre is left for a film nobody agrees about. Turned down: a band each for music, voices, and noises (289), and a set of rings for each actor (291).
- **Ebert is used upright only** (decided on 28 December 2026). A phone on its side gets one dark layer in the colours of the Guide: ribbons run in from the left into the outline of a phone, which turns until it stands, the way the reader has to turn it, and lies back softly. Beside it, on one line: “Turn your phone upright”. The page waits under it and is where it was.
- A picture fades out at its lower edge. It should never look cut.
- Everything drawn is flat colour, worn like old print, all to the same degree. The wear lies still. It is on every ribbon, bead and written line, those of buttons and of the bar at the bottom too. A very short ribbon, like the way back, lies on the most worn part of the pattern, so that it does not look new beside the others. It is never on text, icons, posters or paper: those are always sharp.
- Paper is a soft, warm off-white, never a bright one, and has a very fine grain. The grain lies still under the text, and is felt more than seen. It is the same on the cards in Anecdotes, the card of a term, and the paper to write on.
- A ribbon ends at something: a name, a bead or the next page. One that has nowhere to go fades out, and never stops short.
- A bead shows a state that can be changed by touching it: empty, half full or full. Where it has more than two, a word beside it says which.

## Posters

- A poster is never boxed, tilted or covered. Only its own fade lies over it. On the Films page a band shows part of it, and the rule there decides which part.
- **An empty sky goes up behind the edge of the screen.** Where the top of a large poster holds nothing, often because its title stood there, the poster moves up on Tonight and on a film's page, so that what it is of stands in the light and not in the dark behind the name (Omer's note, 26 December 2026: Moonrise Kingdom). All other posters begin at the top of the screen.
- **No weave has the same colour twice.** A film's three colours are always clearly apart. Where its poster has fewer strong ones, a weaker one from the poster or a clearly darker or lighter tone of it takes the place, never a second shade that looks the same (Omer's note, 26 December 2026).
- A dark poster fades into the page. A pale one sinks through a colour that is already in it: the film's own where the paper has that hue, and otherwise a deeper shade of the paper. Never dye a poster with a colour it does not have there.
- **Which poster:** the film's own picture, in the copy without its title when there is one, because the page sets the name itself. Otherwise the best of the others, never simply the first: the one most like the film's own in colours and in what it shows, without words where the name stands and without a printed frame. Words that belong to the picture, like those on a banner, are not a title (Omer's note, 28 December 2026: the films of Wes Anderson and Phil Lord). The rule is in `docs/RULES.md`.
- **When there is no poster to show,** offline or because the film has none, the film's name takes its place, like a title card: as large as the room and the longest word allow, in `ink` on `ground` (decided on 26 December 2026, board 199). It is so on Tonight, on a film's page, and in the Notebook. On the shelf such a film is only its name, at the top of its place, clear of the dark over the feet. The place is plain `ground` while the poster may still come, for four seconds at most, and a poster that comes later dissolves in as the name goes back to its usual size. Turned down: the closed curtain in grey (198), and a grey block that fades (200). **It is the same on the Films page** (28 December 2026): the name fills the film's band, as large as its longest word and the band allow, and nothing is drawn there. Turned down by Omer: ribbons across the band, and the curtain hanging on into it. A picture that stands in for every film only repeats itself.
- **Its colours** always come from the film's own poster, title and all, even when the clean copy is shown: Drive keeps the pink of its lettering. Only when another picture takes its place do they come from that picture. Board 110, version C.
- **One poster for each film,** the same on every page and every phone (Omer's note, 28 December 2026). Those of all films in the Guide and the packs come with the app. The others are chosen by the phone before they are opened. One never changes while it is looked at.
- **A film's name is never on its page twice.** Where a poster keeps its title low down, the fade ends above it, and on the film's page the app's own name comes up after it with everything below, so that no dark gap is left (Omer's note, 28 December 2026: Little Women and Rocky). On Tonight the words and the button never move, so there the poster itself gets larger until its title lies in the dark behind them (Omer's note, 29 December 2026: Chinatown).
- **Nothing by hand:** no poster is chosen or placed by a person, and there is no choosing in the app. The list that comes with it is made by the rule. When one looks wrong, the rule is what gets better.
- A poster never comes up alone. From page to page it flies to its new place, and its fade and the film's name come up over it on the way, so no part of the page is ever left empty.

## Motion

- Slow, smooth and within the same limits for every film. Never harsh, never a flash. A picture sways or drifts, and nothing in it performs: no turning pages, nothing flying in.
- Nothing else moves when one thing does. Choosing a film leaves the other posters on the shelf alone.
- **The picture leads, and the words follow in the order they are read** (board 308, decided on 28 December 2026). What changes together begins and ends together. What comes one after another does so on purpose: every step is as long as the last, on the same curve, and sets off the same small moment later, down the page. Nothing stops at a time of its own. The curve and the times are kept in one place, `src/motion.ts`, and `app.css` has the same.
- **The numbers are not ours** (decided on 28 December 2026). The curves are those of IBM's Carbon design system for expressive motion, and the times are steps of Carbon's or of Material Design's scale, within Nielsen Norman Group's advice: 0.1 to 0.4 seconds, sooner gone than come, slowing down on arrival. Everything that comes with a page, a card, or a menu is one movement and lands together. Only a film becoming another takes longer. A new movement uses these and never brings its own.
- **Standards for how it behaves, a hand for how it looks** (Omer's note, 28 December 2026). Published practice settles what is quick, consistent, and where a finger expects it. It never settles the worn ribbons, the paper, the drawings, the colours, or the voice: those are made by hand and stay a little uneven. Where a standard would make a page feel like any other app, the page wins.
- **One film becomes another in a dissolve.** The two posters are seen together for a moment, each whole and with its own fade. Never a wipe, a hard edge, or a change from one frame to the next. Under a finger it goes as far as the finger does, and back with it.
- **Words clear before others come.** Old ones are gone before new ones appear in the same place, so no two are read at once. Nothing on a page vanishes in one frame.
- A touch is answered at once, softly. Touching quickly never makes a screen flicker.
- The Animations switch stops everything. Pictures stay, and ease to a stop. Watch mode never moves.

## Space and shape

- Use `space-4` for the screen gutter.
- Every edge at the side lines up: the words, the marks of other sites and the ends of lines.
- A button is a word in the reading face with a ribbon running to a bead: filled for the main action, open for the other. Small ones are underlined by a ribbon. Posters use `radius-poster`. **A line to type on is a ribbon, never a box** (decided on 26 December 2026): the words are in the reading face, large, right on the ground, with a ribbon under them that is thicker while it is typed in. Where something is sent, the ribbon runs to a bead, as a button's does, and touching the bead sends it: open while the line is empty, and filled once there is something to send. A search has no bead, because it answers while it is typed. Longer words are written on paper.
- **Every touch counts** (Omer's note, 27 December 2026). Nothing on the way in or out makes the app deaf: a second touch opens a film at once, a touch while a card or a sheet turns counts when it has landed, and a finger may stray a little and still have touched. Words that belong to something that opens, open it too. Only a question that asks to be sure waits a moment.
- **What stays at the top leads to the top** (Omer's notes, 28 December 2026). On a page that has been moved, a touch on the picture, the name, or the film's title up there goes back to its beginning, and never through it to what has gone behind. In the Glossary only the slip of paper opens its card, and the space around it belongs to the list.
- Every target is at least 44px. A link among words has that room around it without moving them. Only sources that follow each other in one text share the lines between them. The five tabs, Tonight, Films, Guide, Notebook, and Settings, stay in place.
- **The app's icon** (`icon.png`) is the letter E in Newsreader, in `ink`, on `ground`. One ribbon goes wholly behind it, in `guide-blue`, and one wholly in front, in `guide-orange`. It has the colours of the Guide, because the app belongs to no film, and it is worn like everything drawn. The front ribbon crosses the stem only, so the letter can still be read at 16 pixels. Chosen on 26 December 2026 from board 174.
- **An evening with one film** (decided on 26 December 2026). The app is something to do with a film, and not only something to read about it.
  - Before it, a short primer: what the pack says of each pillar that spoils nothing, one pillar at a time, swiped sideways. The same three ribbons bend from one pillar's own form into the next, and follow the finger while they do. This is the one place where the reader's hand moves a picture. Nobody is asked to choose what to watch for: whoever has read the primer watches for all of it. A film without a pack has the same primer with whom the reader knows from films they have seen: one sentence for each pillar, beside the poster of that film (board 256, decided on 26 December 2026). Turned down: the same on one page (257), and any news that a pack has come (225, 258). It simply arrives.
  - While it runs, the reader only taps and logs (board 244): one ribbon and one ring. A touch on the ring keeps the moment, as a bead on the ribbon, with a line for a word that nobody has to fill. **Nothing from outside comes in while a film is running:** no cue, no question, no quote, nothing to look out for. What is said at the start is what a touch is for and what holding does, and it goes once the first moment is kept. It is the same for every film, with a pack or without.
  - **Holding the ring pauses the film** (decided on 29 December 2026). The ring opens above and below under the finger, and with its two halves it looks like the sign for a pause. Lifted too soon, it closes again, and the touch keeps a moment as always. While it stays open the page says "Paused at 0:52" and "Hold to go on.", and moments can still be kept. Holding again closes it. Nothing else on the page changes. Turned down: a word in the corner, too small to find in the dark, and a swipe along the ribbon, too easy to do by accident.
  - A pause nobody told the app of is put right afterwards, on the ribbon of "What was it?": an open bead, "Forgot to pause?", then one in each place where it can have been, and the minutes typed on a ribbon. The page of a moment, which has its time as its name, leads there as well.
  - After it, the reader's own moments come first. Only then comes Others noticed, with who said it (board 243). That page is the primer's twin: the same poster, ribbons, and swipe.
  - Then comes Where next (board 245): one chapter of the Guide that names the film, and one film that is tied to it, with the tie in words. One ribbon runs from the reader's moment to both, and takes the colour of each thing it comes to. The Guide's own orange stands for a chapter. When there is neither, the page is left out. Its button says Done for tonight.
  - On the page of a pillar, once the film has been seen, one ribbon runs down under what the makers said: the reader's moments and notes about it, then `Write a note`, and the Guide's chapter on it last (board 249; Omer's note, 27 December 2026: writing is a bead on that ribbon, never a button of its own). What is written there is there on coming back. A full bead is something the reader has done. An open one is somewhere to go.
- **The line on Tonight:** under the name of a film with a pack stand words of someone who made it, with their name (board 255). The pack has several, chosen like excerpts, and shows another each time the film comes round (28 December 2026). It is never about how the film ties in with others.
- **The app is one whole** (decided on 26 December 2026). Evenings are its backbone: each one can lead to the next. The five pillars are where its parts cross. Of every page it can be asked where it came from and where it leads. The answer is one good way on, never a pile of links, and a link is never made up: a chapter names the film, people share a credit, or two packs share a theme.
  - The Guide is a thing of its own. Other pages refer to it, and it may refer to them: beside a film it names, a bead leads to a moment the reader kept there. The reader's words stay on their own pages (board 251).
  - The Notebook opens by `Date`, evening after evening: one worn ribbon down the page, each evening in its film's colour, and between two of them whatever led from one to the other. A chapter that names both is an open bead in the Guide's orange, and leads there. A person or a theme they share is a small full one. Where they have nothing in common, nothing is said. The other two ways, film and pillar, are in the menu of the sort icon, the same one as in Films, right before the magnifying glass. The page's name stands where the three words were, and the menu closes once a way is chosen (board 248, changed on 26 December 2026).
  - A theme's ribbon goes on past its last pillar and ends at up to three other films whose packs share the theme, each hanging from a bead (boards 266 to 269, 27 December 2026). `Also in` stands large, and the ribbon passes behind it, darker there, turns at the edge of the page, and comes back over the beads. One film has a large poster on the right and its name large beside it, two stand side by side, and three are smaller, in a row. With none the ribbon fades after the last pillar, and nothing is said. Only the posters and the names are there, and nothing of what is said about them (first drawn as 253 and 254). A film opens its own page, as a poster does everywhere in the app (28 December 2026; until then it opened the theme). They come from the packs alone. A theme's name is one word, and films meet only on the same word: truth and honesty are two themes. First comes the film in which most people raise the theme.
- **Settings** has a picture and few words (decided on 26 December 2026, board 178). Its picture is the icon of the tab, grown large, and the page has the colours of the Guide, since neither belongs to a film. So have all the examples under Pictures: their shapes come from a film, their colours do not. What is on or off is a word with a ribbon and a bead. The rest are large words, each with its state in one short line, and each opens a page of its own: Pictures, Letterboxd, and Backup. Text there is kept to the least: nothing that the control or the name already says. **Settings, Letterboxd, and Backup fit the screen and never scroll** (Omer's note, 27 December 2026): the state stands beside its word, and on a short screen the picture stands higher, equally high on Settings and on every page under it, so that only the words change between them (Omer's note, 28 December 2026). The line under Backup says “Changes since” a day when something was written or scored after the last backup, and “Last done” otherwise; the app reminds nobody anywhere else (27 December 2026). Under Backup, `New posters` chooses every poster again (Omer's wish, 28 December 2026). One line under it says what it does, then how far it is, and then that it is done, so nothing moves. The Letterboxd page follows a diary by its username (decided on 26 December 2026).
- **A button is never only underlined words.** It has the ribbon and the bead (Omer's rule, repeated on 28 December 2026). Only the way out of something, such as Cancel or Skip, is plain words.
- **A touch on the picture or the name at the top of a page goes to its top.** Only a thing that looks like a card or a poster opens something.
- Never explain a button that says what it does. A film without a pack has only `Request a pack`.
- **A button that asks for something answers in its own line** (decided on 26 December 2026). `Request a pack` ends in an open bead, its ribbon fills while it is sent, and it then says `Pack requested` with a full bead. Nothing appears under it and nothing moves. Only a failure has words of its own. Before a film is out there is no button, only the day it comes out (Omer's note, 28 December 2026).
- A style name in `app.css` belongs to one thing and is defined once. A test checks it.
- Use words instead of icons, except for the sites a film links to and where to watch it, the way back, and the tabs.
- No name is cut short to fit a small place. Set it smaller, or leave it out.
- The bar at the bottom is always `bar-colour`, a neutral grey, whatever film is on screen, so it never competes with a film's colours. The tabs are always icons. The open one is in `ink` and the others are dimmer. Nothing is filled in, made bolder or added to it (decided on 26 December 2026, board 181). On a pillar, a theme or another page of a film it becomes a ribbon with a bead for each page beside that one. In a chapter of the Guide it does the same with the chapters of that part. Where there are many, the beads stand closer together, and if the longest name still does not fit, all the names there get a little smaller. Under a sliding finger the name opens and closes without steps, and the page follows when the finger rests or lifts.
- **A link to a film that is not on this phone** opens Films with the film's name already in the search (decided on 26 December 2026, board 193). Without a name in the link, the curtain is closed in grey over "Not here", with a way to the search (board 192).
- **A picture in the Guide reaches down to its name.** When a long name is set smaller, the picture moves down to it, so there is no empty dark band between them. Nothing solid touches the letters.
- **Things in the Guide have depth where the idea is about depth or movement**, by perspective, overlap, and line, never by gloss: the weights of Cause and effect run away from you, and The moving camera goes along rails.
- **A line only goes between two things.** There is none under the last one in a list.
- **The links to other sites** at the foot of a film's page stand across the whole page, over the tabs.
- **When something cannot be saved**, a small slip of paper says so above the tabs, on every page, and the words stay where they were written. It goes away by itself once something can be saved again.
- **A second tap that comes at once never deletes.** It was meant for the first button.
- **The tour** never scrolls. It is like the opening titles of a film (decided on 26 December 2026, board 182): six pages, Ebert, Tonight, Films, A film, Guide, and Notebook, each with one picture, one large name, and one line. The bar is the ribbon of beads. It opens by itself on the first visit only, `Skip` is always there, and it can be found in Settings. **Every page of it has the app's own colours,** orange, sand, and blue, never those of a film, whatever is on the phone (Omer's note, 28 December 2026): Tonight is a moon, Films a curtain, and A film a weave. Nothing is explained at length.
- **Every touch goes on a stack, and back takes it off** (Omer's rule, 28 December 2026): back shows the very page the reader came from, as it was left, whether that was the Notebook, a chapter, a pillar, or another film. One of the five pages in the bar begins anew. Moving sideways within a film never adds a step. The way back is a ribbon from the left edge, an arrow, and the film's poster once the large one is out of sight.
- A film's name takes about two lines at most: a longer one is set smaller, so the poster stays in view.
- **Everything goes softly under the film's name at the top of its page,** words, ribbons, beads, and bands alike, under one shade that grows darker towards the top (Omer's note, 28 December 2026). It looked odd when the ribbons ran on and only the words went. Nothing is blurred.
- **On Tonight the shelf is as wide as the screen,** six posters with small gaps, soft corners at the top, and their feet going down into the dark over the bar, as the large poster does over its words (board 306, chosen on 28 December 2026). One gradient lies over all of them. **A film is never on the page twice:** the one shown large is not on the shelf. A touch on another makes it the large one, and the one that was large goes down into that very place. Both dissolve where they are, in 0.8 seconds, and nothing hops or flies (board 308). Nothing else moves, there is never an empty place, and going back leaves the shelf as it was. It is the same after a swipe on the large poster, and when the next film comes by itself after 25 seconds. Two quick touches in one place open the film's page. Turned down: whole posters with hard edges on the line of the bar, where the shown film stood taller and was there twice; one strip in which they melt together (305); whole ones over the bar (307). **What is the same for both films stays:** the button is never drawn again, and only its colour moves on, along the ribbon and then into the bead (decided on 26 December 2026).

## Their own words

- They are as large as anyone's, in the same face, and dated. On the film's page they come first.
- Their picture is made of written lines: one slab for each word, as long as the word is. On a film's page of Notes, bare ruled lines mean nothing has been written yet. The lines never spell anything out.
- **Before anything is written,** the Notebook is written lines, its name, and one sentence (board 189, changed on 26 December 2026). It belongs to no film yet, so it has the colours of the Guide. Its page of the tour has the same picture. Turned down: ruled lines, in grey or in the colours of the film seen last.
- **A title is one line, and so is the line under it** (Omer's note, 27 December 2026). They are short terms of at most 30 characters, which the schemas hold packs and the Guide to: Impressions, not What stayed with you. The names of films and people are never shortened, and neither is a question quoted from a book, which stands over a note.
- **Impressions, not review:** what the reader writes of the whole film, right after it or later. A note is of a pillar or a moment.
- **The score is five beads on a ribbon in the film's colour, from edge to edge, with halves** (boards 262, 264, and 265, chosen on 27 December 2026). It stands under the day on a film's page, over the paper of Impressions, and first on the film's Notes, only once the film has been seen. A half is filled from the left. No number stands beside it, and nothing is said about it.
- **Watching a film again goes through Tonight, like the first time** (decided on 28 December 2026). There is no page for adding a day, and nothing to learn: boards 292, 293, and 294 are turned down. The film's page then says the new day. The time before keeps its own score, which stands with its day under the beads on Notes.
- **After a film:** the moments, then Impressions, then Others noticed, then Where next. On the Notes page the impressions come first and have no button of their own: without any, a quiet line opens the paper.
- **A line under a page's name has to earn its place** (Omer's note, 27 December 2026). It stays where it says something nothing else on the page says: what a pack says of a pillar, the question a chapter asks, a question of a debate, what a backup holds. It goes where it only explains the name: Notes, Reading, Lineage, a person, the Guide's first page, Pictures, a review, and what stayed.
- Each film has its page of Notes, with everything written about it, the moments without a word too. The Notebook gathers them all, evening after evening, and two more ways round: one film with its poster and a part of each pillar's picture over the notes on it, or one pillar with its films. The colours are always those of the film the words are about.
- **The question is on the paper** (board 272, chosen on 27 December 2026, instead of `Skip` and `Another`). The page is named "Your note", in one line. The question stands at the top of the sheet in ink, with *Film Art* and the page under it, and he writes below it. The next question is the sheet that looks out behind, in the film's second colour, which turns to paper as the one in front is swiped away. A small cross in the corner gives a blank sheet at once (Omer's note), and a question mark there brings the question back. Once something is written the sheet behind goes and nothing turns. The beads under the paper decide what it is about. Turned down: a bead for each question (270), and a button for another question (271). It never changes over words already written. The answer is kept under its question, in small type. Before the film nothing is asked. A note can be about several pillars (Omer's note, 27 December 2026): every bead touched is full, a second touch opens it again, and with none full the note is about the whole film. In the Notebook it stands under each of its pillars, with the others named in small type.
- A line kept from one film comes back on another that shares someone or a theme with it, and says which. Several lie side by side under one written line. They stand under the film's name.
- A line kept from something they read is someone else's. It stands in quotation marks with its writer, and is never shown as their own.
- **The last evening is large** (board 259, decided on 26 December 2026). Its poster fills the top of the Notebook, and its day, its name, and what was written stand under it in larger type. The ribbon begins at its name and goes down to the evenings before, each with a poster beside its words. Turned down: a picture for every evening (260), and the words as the largest thing with the ribbon winding between posters (261).
- They stay on the phone, and are in the backup that Settings saves. The Notebook has no button to save it as text (removed on 26 December 2026). Nothing is sent to Letterboxd, and nothing is offered for copying there (27 December 2026): Ebert is the main place for the watchlist, scores, notes, and impressions.
- Never count them, rate them or ask for more.

## The Films page

Boards 104 and 107 to 110, chosen on 25 December 2026. The drawing is under Bands in the components, and the exact rules are in `docs/RULES.md`.

- **Under a curtain.** Its folds take the colours of the films on the page, never a grey while any film there has a colour (28 December 2026), and it is drawn up while the reader searches. The name of the page and the row under it stay at the top. The search there is the same magnifying glass as in the Notebook, not a word (decided on 26 December 2026): the words beside it are lists, and it is not one. Sorting is an icon right before it, so the films begin directly under that row. Its menu says which order is chosen and which way it runs, in words and with an arrow. It stays open, because a second touch turns the order around and a third leaves the list its own. That own order, each film leading to the next, is not in the menu: nobody would pick it by name. While another order is chosen, the icon has the bar's colour.
- **Every film is a band as wide as the screen.** There are no lines and no hard edges between them: each poster runs softly into the next along a slow curve. **Only the first begins in a straight line,** since nothing is above it. In the search, the thin worn line under what is typed lies right on that edge, from one side of the screen to the other, and is drawn from the left as the search opens (Omer's note, 28 December 2026).
- **The poster is the art, so the poster decides.** It is the same poster as everywhere else in the app, by the rules under Posters. They are shown with real posters on board 109.
  - **Where it starts:** at the top of the poster, just under its lettering, or where there is only background. Never through a head or a word.
  - **How tall it is:** until nothing that stands out in the picture is lost below the cut, or until its lettering begins, with room below for the name. It never stops in the middle of something. In the same way, only plain background may be left out above.
  - **Empty space above** what a poster is of, a sky or a wall, is mostly left out, so the band is no taller than its picture needs. A little stays, so that no head touches the band above. If something faint stands there, like the cloud of Nope, it stays (Omer's note, 26 December 2026: Into the Wild and Training Day).
  - **A title that cannot be found** on a film's own poster is taken to be there all the same, low down, and the band stays above it.
  - **Its own lettering** is left out where it can be. Where it cannot, it is shown whole, and the picture has faded before any that lies under our name.
  - **A printed frame** or strip at the sides is trimmed away.
- **The order before anyone sorts:** each film leads to the next through someone who worked on both. Chosen from board 107.
  - A small line under the name says who, in plain words: "2015, also starring Josh Brolin". **Two neighbours who share someone always say so,** in every order and on Watched, even when it is the same person again. An actor is always "starring", never "with". All other work is a verb: directed, written, shot, scored, designed, or edited by, never "music by". The same words are used on a film's pages and in the Notebook. The words take turns ("also starring", "starring … too", "starring … again"), so no word repeats all the way down.
  - **Every film has a line** (Omer's note, 31 December 2026). One that shares nobody with its neighbour says something of its own: what the Guide shows it for, "essential French New Wave" or "essential western", or else who is in it, "starring Tom Cruise". A film the Guide shows only beside a movement, from another time, is never said to belong to it.
  - It opens on the newest film with a pack, and avoids being led by one person twice in a row, so no one fills the list.
  - Colour decides between equal links, and picks the next film when nobody is shared.
  - The order changes only when the list does. Every other order stays a tap away, and Watched opens on the latest.
- **A long name** gets smaller, then more lines, and the band grows with it. It is never cut short.
- **A film without a poster** gets a low, plain band with its name.
- **Finding a film:** by its title, its director, or an actor, even with a letter wrong. A person lies on a ribbon above the films, and touching one brings all of their films. Each film says why it is there: "With Ryan Gosling".
- **Until a poster is known,** its band is plain grey, like everything that is not known yet. What the reader is looking at never moves when others are filled in.

## Behaves like an app

What a touch does is part of the design, and is written down like a colour or a size (Omer's note, 28 December 2026). In short:

| A touch on | does |
| --- | --- |
| What stays at the top: a picture, a banner, a large name, the word Films or Notebook | goes back up to the beginning of the page. What has gone behind it cannot be touched |
| A button, a list, or the search that stands up there | only its own work |
| The way back | the page before, as it was left |
| The open tab in the bar | the top of that page, and leaves a search |
| A film's name or poster | the film's own page. A long press brings up what can be done with it |
| A person's name or photo | their page |
| Words the reader wrote | those words. A long press: edit, copy, or delete them |
| Words with a line under them | the card of that term, over the page |
| A genre under a film's name | its chapter in the Guide. One without a chapter is grey, and does nothing |
| A ribbon with a bead | what its words say. No button is only underlined words, and only Cancel and Skip are plain |
| A moving picture | nothing, except as the top of its page |

And a finger that slides: along the beads of a bar, or across the page itself, from one pillar or chapter to the next; over the slip in the Glossary, to another term; from the left edge of a page without beads, back.

- **A long press on a film lifts its poster off the page** (board 300, chosen on 28 December 2026), wherever its name or poster stands: in a list, on the shelf, in the search, in the Guide. The page behind goes dark and out of focus, its pictures stand still, and under the poster are the few things to do: a word, a ribbon, and a bead, full when it is true. One touch, and the reader is back where they were. Tonight is one word, on or off, never two. **It offers the same for every film,** whether or not the film is on this phone yet, a pack among them (Omer's note, 28 December 2026). It opens just below the finger, and higher only where there is no room (Omer's note, 28 December 2026). **A finger that rests changes nothing on the page:** the menu is always that of the film it came down on, and on Tonight's row the films change places only when the finger is lifted or slides. **It can be swiped away in any direction** (Omer's idea, 28 December 2026): it goes with the finger while the page behind grows lighter, flies on when it is let go, and comes back after a small pull. **A ribbon that is touched fills along its length into its bead,** and empties the same way, in this menu as on a film's page. It never jumps from open to full. While something is being sent it fills slowly as far as the bead, and the bead fills with the answer (Omer's note, 28 December 2026).
  - A film that was seen shows its score there too. A note is lifted as paper, with Edit, Copy, and Delete.
  - **Its ribbons have the film's own colour everywhere,** the strongest one of its poster, also for a film that is not on the phone yet. In the Guide they were the Guide's orange (Omer's note, 29 December 2026).
  - It holds only what is done often, in a few lines. Whatever a touch already does has no menu.
  - Turned down: a row that opens in its place (299), and a sheet from below (301). Anywhere else a long press does nothing. No selected words, and never the phone's own menu.
- The page only scrolls. No pinch, no double-tap zoom, no stretching past an edge, no scroll bar.
- **A film's name or poster opens the film's own page**, wherever it stands, and words the reader wrote open those words (28 December 2026). A touch never leads to a page beside the one it names.
- Swiping back goes the same way as the way back at the top. Swiping forward does nothing.
- **A page with beads at its foot is swiped to the one beside it** (Omer's note, 29 December 2026), from anywhere on it. The page goes with the finger and pales, and on the bar the next name opens as far as the finger has gone, so that it is known what comes. A swipe from the left edge does the same (Omer's note, 29 December 2026): it goes back one page, not out of all of them. From the first bead the swipe goes back to the page it was opened from. After the last one nothing moves. What is swiped itself, such as the cards of Anecdotes or the score, keeps its own swipe.
- The swipe back is the app's own. The page goes with the finger, and the one it came from is already there under it, a little darker and moving more slowly. No picture jumps when it lands.
- A list of choices is the app's own, and a finger can slide along it. Never the phone's own menu.
- **Under a watched film the score comes first,** then the day in its short form: 4.5/5, 27 Dec. The year is there only when it is not this one, and never an hour (Omer's note, 28 December 2026).
- **A search is calm** (Omer's note, 28 December 2026). What is on this phone answers with every letter, and what comes later from elsewhere goes below it, so nothing moves away from a finger. No list of names or suggestions drops down over the films. The curtain is drawn up and gives its place away, so the first film stands right under the line that is typed on and above the keyboard, which leaves as soon as the results are scrolled.
- **Someone found in the search has a band of their own** above their films (28 December 2026): their photo in the soft grey of all photos, as wide as the screen, the name as large as a film's, what they are called, and a ribbon to a bead. It leads to their page. The face stays in the light, and only the name lies in the dark. **Every film in the search has its bead too** (board 295): a ribbon in the poster's colour from the end of the name to a bead, full once it has been seen, half full on the watchlist, and open otherwise, as on a person's page. A name that leaves no room for the ribbon keeps the bead. The lists Watchlist and Watched have none, because there every bead would be the same.
- A large poster never loses its fade on the way from one page to another. The fade is drawn into the poster itself, never blended over it by the page. It keeps it between two large posters, and going back to a small one the fade goes along and clears. A fade begins softly at its upper end, so that two of them over each other never show a line (29 December 2026).
- No large word is left standing half hidden behind the film's name at the top. The shade takes it, and gives it back the same way: its strength follows from where it is, never from a clock, so nothing appears all at once on the way back up (Omer's note, 27 December 2026). A word that comes to rest below the name, at the foot of the page, stays whole. A moving picture goes on for 320px beyond the screen, for the same reason.
- Everything already seen works without a connection, and nothing waits on the network to appear.

## Staying in step

The app and this design system change together, in the same pull request.

- A new part, page or picture gets its preview here. Every picture the app draws has to be in one, which a test checks.
- What a page changes about these principles is written here. A rule the app no longer follows is corrected or removed.
- The copy in Claude Design is brought up to date from this folder each time.
- **A decision is written here as soon as it is final,** before it is built, with the date and the board that shows it. Until it is built it says so. What was turned down is written too when it would be easy to try again.

## Decided, not built yet

Nothing at the moment.

When something is decided from a board in Claude Design, it is written down here the same day, and moves to its own place above once it is built.

Turned down: a line on Tonight, one thread running down through pages, arches for everyone, photos in a film's colour, a page that turns, the word "company" for the people who make a film, a page for a critic or a scholar, and following a person. For the Guide: a dictionary sorted by pillar, a dark stage with one idea on each screen, light paper pages, people cut from paper, a film's colours, choices, sliders, and sound.

## Before a page is done

Look at it, not only at its code.

- At 393, 375 and 320 pixels wide, in Safari's engine and in Chrome.
- With a film that has a pack and one that has none, with a dark poster, a pale one and none.
- Before the film and after it.
- With animations off, and scrolled to the very end.
- For a while: letters stay readable at every moment, no line is torn, and it keeps up on a slow phone.

The previews under Components are drawn by the app's own code and styles, so they show what the app does now.
