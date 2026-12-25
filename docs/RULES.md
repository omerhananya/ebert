# Rules

Every choice the app makes, one sentence each. The app rules are tested in `test/library.test.ts`, `test/art.test.ts`, `test/feed.test.ts` and `test/tmdb.test.ts`.

## Films

- **Matching:** two records are the same film if their Letterboxd film links match, otherwise if their TMDB ids match, otherwise if title and year match and no link or id contradicts it.
- **Film link:** a diary link is reduced to the film's own Letterboxd link before films are compared.
- **Export links:** the export's short links cannot be read as film links, so a film from the export is matched by title and year the first time and by its short link after that.
- **Viewings:** a feed entry and an export diary row are the same viewing if they are for the same film on the same day.
- **Watched:** a film is watched if it has a viewing, is in the export's watched file, or was marked watched here.
- **Rating:** the rating shown is from the latest rated viewing, otherwise from the export's ratings file.
- **TMDB:** a film with no TMDB id takes the first search result with the same title and year, or none.
- **Film details and posters:** they come from TMDB through the Worker, and the phone asks for them again after five months.

## Tonight and Films

- **Tonight:** seven films at most: the film chosen for it, then the suggestions below, then the top of the watchlist. They all stand on the shelf, and one of them is shown large. A film taken off tonight goes last until the app is reopened.
- **The shelf:** it never moves. The film that is shown stays in its place and stands a little taller. A finger can slide along it. A swipe on the large poster goes to the next film on the shelf or the one before, and a tap opens the film's page.
- **Quick touches on the shelf:** the film touched stands up at once. The large poster takes 0.76 seconds to arrive and changes at most once every 0.6 seconds. Of the touches in between, only the last one counts.
- **Left alone:** after 25 seconds the next film on the shelf is shown, and after the last the first again. Any touch starts the 25 seconds over. It stays on one film with the animations off, and while the app is out of sight.
- **Touching the shelf:** a film that is not shown yet is shown. The one that is shown opens its page, once it has arrived.
- **Order of the shelf:** settled when Tonight opens. Coming back to it, the film left on screen is still the one shown, unless another was chosen for tonight since.
- **A double feature:** offered in Lineage for each film a pack says the makers drew on. The older one is first. Its page says who named it, and when each film starts and ends, counted from the next five-minute mark, once both lengths are known. Watching both puts the first on Tonight with the second beside it on the shelf. Once the first is marked as watched, the second takes its place. Choosing another film, or taking the first off tonight, ends the pair.
- **Watchlist order:** unless another order is chosen, films with packs come first, then the rest, each newest added first.
- **Watchlist removal:** a film leaves the list once it has been watched on or after the day it was added.
- **Choosing an order:** a finger can slide over the choices, or straight from the button into them, and lifting it chooses.
- **Other watchlist orders:** newest or oldest added, release year under decades with the newest first, or title.
- **Unlisted packs:** an unwatched film with a pack is shown even if it is not on the watchlist.
- **Watched:** each watched film once, latest viewing first, with undated films last by title, under a heading for each month. It can also be sorted oldest first, or by rating with unrated films last.
- **Leaving a search:** the cross in the box, or touching Films in the bar again.
- **Search:** every film on the phone whose title contains the text, ignoring case, accents and punctuation, in alphabetical order.
- **More films:** under those, TMDB's own results in TMDB's order, without the films already shown; this needs a connection.
- **Opening one of them:** adds the film to the phone, but not to the watchlist.
- **Added here:** a film put on the watchlist in Ebert is marked as added here until an import finds it on Letterboxd.
- **Importing the watchlist:** the export's watchlist replaces the one on the phone, except for films still marked as added here, which stay.
- **Letterboxd link:** the film's own link, otherwise the export's short link, otherwise Letterboxd's page for its TMDB id, otherwise a Letterboxd search.

## Suggestions

Up to three films from the watchlist, picked in this order:

- **Same director:** the first film on the watchlist by the director of the film watched last. If there is none, the first from the same year.
- **Shortest:** the shortest film left, if at least two running times are known.
- **Waiting longest:** the film added longest ago, if at least two are left.
- **The rest:** filled from the top of the watchlist.

## Film page

- **Before and after:** what a pack keeps for after the film opens once the film is watched.
- **Order:** the five pillars, every theme, debate, anecdotes, lineage, reading, then notes. Before the film, debate and anecdotes are left out, and so is notes unless something has been written.
- **Opening:** the same for every film: poster, title, director, year and minutes. After the film it adds the day and the rating.
- **Credits:** under each pillar, from TMDB: the writers, or the director if none are listed; the three billed first, in documentaries too; the production designer, or else the art director or set decorator; the cinematographer; the composer, or else the sound designer, sound editor or sound mixer. A missing one is left out. Lists of names take a comma before the last "and" when there are three or more, and one that needs a second line breaks before that "and".
- **People:** every person credited under a pillar, and the director beside the year, leads to a page of their own when TMDB has one. An editor belongs to no pillar and is named on the page of the Camera pillar. Their page is the same whichever credit led to it: everything they are credited with is on it, and under their name is all of it, the most frequent first. Only the picture follows the credit that was touched. Producing belongs to no pillar and is not shown.
- **Their films:** those TMDB credits them on for any work the app shows, already released, oldest first. If they do more than one kind, each film says what they did on it. The next two limits hold for each kind of work by itself, so films they directed are not crowded out by films they acted in. Films with fewer than one rating for every hundred that their best known film has are left out, which keeps out music videos and odds and ends. Of the rest, the 24 with the most ratings. A film on this phone is always kept. Parts played as themselves, uncredited or in archive footage do not count. The list is looked up again after a month, and dropped after five if their page is not opened. Tested in `test/people.test.ts`.
- **A film from their page:** its bead is full once it has been watched. One that is not on this phone joins it only when it is opened.
- **Lineage:** three kinds of films, in this order. Those the makers named as what they drew on, from the pack, with who said it and where. Then all of the director's, chosen like the films on a person's page, with this one among them. Then those on this phone that the cinematographer, the editor, the production designer or the composer also worked on, two people for each at most. A film named under one person of the crew is not named again under the next. "Also shot" and "also edited" are said only of those two, because TMDB's other jobs are gathered into one kind of work here.
- **Two directors:** their films are in one list. When TMDB credits only one of them as the director of a film, it says "directed by" and the name.
- **When there is a Lineage:** always, until its people have been looked up. After that only if there is another film to show. It is there with or without a pack, before the film and after.
- **Terms:** a craft term the pack explains has a line under it, once in each paragraph, where it comes first: in the pillars, the themes, the answers in Debate and the cues of watch mode. Capitals do not matter, a hyphen counts as a space, and a plural counts too. A term inside a longer one belongs to the longer one. A pack with a term that none of these use does not pass. Tested in `test/pack.test.ts`.
- **Without a pack:** the same page. The pillars do not open, and have no beads.
- **Name at the top:** it comes in beside the poster once the large title has scrolled away.
- **Along the ribbon:** a finger can slide across the beads at the bottom. The name opens under the finger all the way, and the page follows when the finger rests for a tenth of a second or is lifted. A page comes in a little from the side it lies on.
- **How a page opens:** pillars, themes, debate, lineage, reading and notes all open the same way, with a picture, the page's name as wide as the screen and one line under it. They move up with the page and stop at the top, and the rest is read below them. Scrolling never moves a picture, and a page ends where its text does. A theme has no line under its name.
- **Debate:** opens after the film. The line under the name is the question being answered, and the next question pushes it out. Each answer lies on a wave of its own, in the order the pack gives them.
- **Reading:** the line under the name says which kinds there are. Each piece names its kind in the colour of its leaves in the book.
- **Marking a reading:** the bead beside a piece is empty at first. One touch half fills it, for later, the next fills it, for read, and a third empties it. A mark belongs to the piece's link, so it holds wherever that piece is listed. The marks are never added up.
- **A kept line comes back:** on every other film that shares someone or a theme with the film it was kept from. Someone is shared when the same person did the same work on both, looked for in this order: director, writer, cinematographer, composer, production designer, and the three billed first. A theme is shared when it has the same name in both packs, and is looked for only if no one is shared. The label names the film and what is shared. All such lines are shown side by side, the film with the newest line first.
- **A line to keep:** offered once a piece is marked as read. It is saved with the piece's title, author, outlet and link, and without the quotation marks around it. It is shown under its piece, in Notes and in the Notebook, never as the reader's own words from last time, and it is not part of the Notes picture.
- **Anecdotes:** cards. The one being read is always soft black on paper white, and the two behind it take the film's two main colours. A flick left turns to the next story, a flick right to the one before, and a tap turns to the next. With animations off the story simply changes. A long story is set smaller, so every card has one height and the page does not scroll.
- **Other sites:** the film's own page on Letterboxd, Rotten Tomatoes and IMDb, or that site's search when its page is not known.
- **Matching TMDB:** the same title and year. A year either side also counts when ten times as many people have rated that film, because Letterboxd goes by the premiere and TMDB often by the release.
- **Going back:** from a pillar or theme, the film's page is where it was left.
- **Notes from a pack:** a paragraph, cue or reading with no named source and link is not shown.
- **Last time:** once the film is watched, the newest words written right after it are shown under the opening, or otherwise the newest of all. They say Today on the day they were written.
- **Notes:** every note, review draft and Letterboxd review of the film, newest first by the day it was written. A Letterboxd review cannot be changed here.
- **What a note is about:** one pillar, or the whole film when none is chosen. It is set already when the writing starts from a pillar's page or on a cue in watch mode. Reviews and kept lines have none.
- **Writing:** what is written is kept from the first letter on, and becomes a note only with Save. Saving a change keeps the note's first date.
- **A review:** copied to the clipboard as its film opens at Letterboxd. Ebert posts nothing.
- **Notebook by film:** opens on the film written about last. Its words stand under the pillar they are about, in the order of the pillars, then those about the whole film, then the lines kept. The posters to choose from go by the newest words.
- **Notebook by pillar:** opens on the pillar written about last. The films follow by their newest words. The picture at the top is drawn for the first of them.
- **Notebook search:** finds notes with the text in them or in the film's title, ignoring case, accents and punctuation.
- **Notebook as text:** one Markdown file with everything in it, in the same order: a heading for each film, and one with the kind, the pillar and the date for each note.
- **Kept safe:** notes and marks stay on the phone and are in the backup.

## Pictures

Tested in `test/art.test.ts`. The same rules are explained in the app under How to read the pictures.

- **Which poster:** the film's own at TMDB stays unless something is wrong with it: a row of lettering above the fade, almost nothing to see there, or nearly all white where the title begins. Then the same picture without its fault, if TMDB has it among the up to twenty it marks as having no lettering. Two posters are the same picture when their light and dark parts match closely. Otherwise the first of up to eight of those, in TMDB's order, with none of these faults. If there is none, the film's own stays. A few chosen by hand, listed in `src/pick.ts`, come before this rule. Lettering is found by its shape, four or more alike in a row, so some titles are missed, and then the poster stays. Tested in `test/pick.test.ts`.
- **Fade:** a poster that is dark in its lower part fades straight into the page. A light one sinks through one colour, taken from the most common colour of that part: the film's own colour if the two are within 30 degrees of hue, and otherwise a deeper shade of the paper.
- **Colours:** the three strongest colours in the poster, lightened until they can be read on the background. A poster with fewer is filled up with its palest tone, and one with none that are strong uses its faint ones. Until a poster has been read, and for a film without one, everything of the film's is grey, and colours found while the page is open come up out of the grey. The colours of films on a list are read ahead, one after another.
- **Below the weave:** Tonight, Watchlist and Watched sit on a ribbon in the colour of the outermost one above. Without a pack each of them has a ribbon of its own, which comes in under the title, runs past the pillars and ends at its bead. When one ends, the next moves over into its place. If a film has only two of them, the third ribbon fades away.
- **Wear:** everything drawn is worn like old print, all equally, and the wear lies still. So are the ribbons and beads on controls: the main buttons, the bar at the bottom and the way back. Text, icons, posters and paper are never worn.
- **Under the name:** who, when and how long take one line, set smaller when the names are long.
- **Weave:** one ribbon for each theme, wider when more people raise it. A bead means someone ties the theme to that pillar, and an open bead waits for the film.
- **Theme:** one thread for each person who raises it, from 3 to 9. The film's title and the theme's name are the seed for how they run: a rope, a plait, a warp or two sheaves, with its own turn, direction and lean. The same theme always gets the same weave, and themes next to each other never get the same kind. Genres shape the turn, as in Story. The far threads pass behind the theme's name and the near ones in front.
- **Around the name:** in story, acting and sound, each heavy line is either behind the page's name or in front of it for its whole length. Story has one of each; in acting and sound they take turns. Above the name, the lines of story and sound pass over and under each other. A line swells and brightens as it turns towards you. The threads of a theme wind: behind the letters on one side of each turn, in front on the other.
- **Story:** one full turn for every 20 minutes of the film.
- **Acting:** the film's genres shape the line, averaged when there are several. With none known, it flows.
- **Staging:** five layers traced from the light and dark parts of the poster, darkened where the name stands. Two of them come back in front of the letters' feet.
- **Camera:** the published frame shape, or 1.85 to 1 when none is known. The strip moves on at the published average shot length. With none, it glides. The name stands in a frame of its own, and the nearest layer of that shot is in front of it.
- **Sound:** a word shapes the lines when at least two quoted people use it or one close to it. With none, the genre does. If the minutes of music are known, that share of the lines moves.
- **Debate, the picture:** one wave for each answer, in the colour it has further down. The first is in front of the name.
- **Lineage, the picture:** one line for each film on the page, oldest from the left, in the strongest colour of its poster and grey until that has been read. With more than twelve, the twelve in a row with this film among them. This film's line is in front of the name, about twice as wide as the others and in full colour. All others are behind it and darker. In the list this film lies on a band in its own colour, with a larger poster and name.
- **Reading, the picture:** an open book. It has one leaf for every minute there is to read, and one block of leaves for each piece, coloured by kind. The leaves sway a little, and none turns. In front of the name lies the near edge of the same blocks.
- **Beside the reading list:** a ribbon in the film's first colour, ending at the last bead. Each bead has the colour of its kind of piece.
- **Notes, the picture:** written lines, one slab for each word and as long as the word, up to 300 words from each note. The notes take turns, line by line, and repeat until the picture is full. With no notes the lines are bare rules. One line is in front of the name's feet.
- **People, the picture:** that of the pillar they work in: rings, a set, frames, waves or folds. An editor has strips of cut film and a director has arches, broken into words if they also wrote the film. Its parts take the strongest colour of eight of their films in a row, with the one the reader came from among them. If there are fewer, the colours repeat. A part is grey until its poster has been read.
- **The photo:** from TMDB, in the same soft grey for everyone, and cut to the shapes of the picture. It leaves along those shapes over the first 240 pixels of scrolling. The small copy is shown first and the sharp one takes its place. It never fades in: its place is kept for it, and it is there as soon as it can be drawn. With animations off it follows the finger exactly. Without a photo the picture is whole.
- **Swipes:** a swipe from the left edge goes up one level. The page goes with the finger and the one above already lies under it, as it was left. Let go past two fifths of the screen, or with speed, it leaves; otherwise it returns. With animations off, and while watching or writing, the phone's own swipe is used. Swiping forward is turned off on iPhone: after going back, a touch that starts at the very right edge does nothing.
- **Long press:** does nothing, except in a text field, where words can still be selected, copied and pasted.
- **Zoom:** the page only scrolls. Pinch, double tap and stretching past an edge are off, and touching a text box does not zoom in.
- **Made ready:** once a page that names people has settled, their details and small photos are fetched, one person after another, so their pages open at once. This does not happen when the phone is set to save data.
- **Between pages:** posters and names travel to their new place. The page itself moves, never a picture of it, and a touch always gets through. Turning animations off stops this too.
- **Behind the clock:** posters and pictures run up to the top of the screen, where an iPhone adds a blur of its own. Pages with words at the top keep that strip plain. On a film's own page only words are hidden there, by a strip in each part's own colour under everything drawn.
- **Animations:** on unless the phone is set to reduce motion, until the switch in Settings is used. Off keeps every picture, still. Watch mode never moves.

## Contacting others

- **Packs:** checked when the app opens or comes back to the front.
- **Rotten Tomatoes and IMDb:** never contacted. TMDB gives the IMDb page, and Wikidata gives the Rotten Tomatoes page. The Worker asks both and sends Wikidata only the film's number there.
- **Letterboxd:** the app does not contact it. Films come in only from an export the person chooses.
- **New version:** the app reloads itself into a new version only within ten seconds of opening, and never in watch mode, on the two questions after it, or while typing.
