# Rules

Every choice the app makes, one sentence each. The app rules are tested in `test/library.test.ts`, `test/diary.test.ts`, `test/order.test.ts`, `test/art.test.ts`, `test/store.test.ts`, `test/guide.test.ts`, `test/ask.test.ts` and `test/tmdb.test.ts`.

## Films

- **Matching:** two records are the same film if their Letterboxd film links match, otherwise if their TMDB ids match, otherwise if title and year match and no link or id contradicts it.
- **One film entered twice:** when Letterboxd and a pack differ on a film's year or spelling, there are two entries until TMDB gives both the same number. They are joined when the app is next opened: the one from Letterboxd stays, with every note, viewing, rating, and unsaved text of both. Two that each have a Letterboxd link of their own always stay two.
- **Film link:** a diary link is reduced to the film's own Letterboxd link before films are compared.
- **Export links:** the export's short links cannot be read as film links, so a film from the export is matched by title and year the first time and by its short link after that.
- **Importing again:** the short links in the export say which film and which diary entry a row is, so a film given a new title or year there stays the same film, and a corrected date, rating, rewatch, or review is corrected here. Two films with one title and one year stay two. Nothing is taken away because it is missing from the export.
- **Saving:** every change is made to what is on the phone at that moment, so two open tabs never undo each other. A change that cannot be saved is tried once more, then taken back, and every page says so until something can be saved. Words being typed stay.
- **New packs:** each is fetched by itself, so one that cannot be read holds up no other, and the version already on the phone stays until it can.
- **Restoring:** a backup is checked whole first. If anything in it is wrong, nothing is restored.
- **Watched:** a film is watched if it has a viewing, is in the export's watched file, or was marked watched here.
- **Rating:** the rating shown is from the latest rated viewing, otherwise from the export's ratings file.
- **TMDB:** a film with no TMDB id takes the first search result with the same title and year, or none.
- **Film details and posters:** they come from TMDB through the Worker, and the phone asks for them again after five months. While Films is open, what is missing for the other films on the phone is gathered one film at a time, so that they can be ordered and found by the people who made them. Not when the phone is set to save data.

## Tonight and Films

- **Tonight:** seven films at most: the film chosen for it, then the suggestions below, then the top of the watchlist. They all stand on the shelf, and one of them is shown large. A film taken off tonight goes last until the app is reopened.
- **The shelf:** it never moves. The film that is shown stays in its place and stands a little taller. A finger can slide along it. A swipe on the large poster goes to the next film on the shelf or the one before, and a tap opens the film's page. The other film dissolves in as far as the finger has gone, and fully after 70% of the screen's width. Let go after 30 pixels it stays, and moved back again it goes.
- **The line under a film with a pack:** the pack's own `line`: words of someone who made the film, with their name. `docs/PACK_AUTHOR.md` says how it is chosen. A film without a pack has none.
- **Quick touches on the shelf:** the film touched stands up at once. The large poster takes 0.7 seconds to dissolve into the next and changes at most once every 0.6 seconds. Of the touches in between, only the last one counts.
- **Left alone:** after 25 seconds the next film on the shelf is shown, and after the last the first again. Any touch starts the 25 seconds over. It stays on one film with the animations off, and while the app is out of sight.
- **Touching the shelf:** a film that is not shown yet is shown. The one that is shown opens its page, once it has arrived.
- **Order of the shelf:** settled when Tonight opens. Coming back to it, the film left on screen is still the one shown, unless another was chosen for tonight since.
- **Watchlist order:** unless another order is chosen, each film leads to the next through someone who worked on both: one of the first twelve billed, the director, a writer, the cinematographer, the composer, the production designer or the editor. Those among the three billed first in both films count for more than other actors.
- **The small line on Films:** whenever a film shares one of these people with the one above it, the line says so, in every order and on Watched too, and as soon as it is known. When they share several, it names the three billed first, then the director and the others who made it, then smaller parts. The person named on the film above gives way to someone else if it can, and is otherwise named again. An actor is "starring". The words take turns down the list: "also starring", "starring … too", and "starring" alone, and the same for the other kinds of work. Someone named again right after is there "again", and the time after that "once more".
- **How it leads:** it opens on the newest film with a pack, or else on the newest. It avoids being led by the same person twice in a row, and someone who has led before counts for less. A film with few other links goes first, so it is not left over. Posters closer in colour win between equal links. When nobody is shared, the film with the closest colours follows. Films with no details yet come last, newest first.
- **When it changes:** only when the list does, or when the page is opened at its top and more is known than last time. The same films with the same details always give the same order. Tested in `test/order.test.ts`.
- **Watchlist removal:** a film leaves the list once it has been watched on or after the day it was added.
- **Choosing an order:** a finger can slide over the choices, or straight from the button into them, and lifting it chooses.
- **Other watchlist orders:** packs first and then the newest added, newest or oldest added, release year with the newest first, or title.
- **Unlisted packs:** a person's own films come first. Only while they have fewer than seven unwatched ones, films with a pack fill the watchlist and Tonight up to seven, after their own. A film whose pack was asked for from this phone counts as their own. Every pack is found by searching for its film.
- **Watched:** each watched film once, latest viewing first, with undated films last by title. It can also be sorted oldest first, or by rating with unrated films last. Under each name are the day and the rating.
- **Leaving a search:** the cross beside the text, or touching Films in the bar again.
- **Search:** every film on the phone whose title, director or cast (the first twelve billed) has words that begin with what was typed, ignoring case, accents and punctuation. Films found by name come first, then the others, each with the reason. One wrong, missing, extra or swapped letter is forgiven in a word of four letters or more, and two from eight on, but only when nothing was typed right.
- **People in a search:** up to four names above the films, those on this phone first and then TMDB's. Touching one looks for the whole name, and that brings all of their films.
- **More films:** under those, TMDB's own results in TMDB's order, or all the films of the person whose whole name was typed, without the films already shown. This needs a connection.
- **Opening one of them:** adds the film to the phone, but not to the watchlist.
- **A link to a film that is not on this phone:** Films opens with the name from the link already in its search. If the link has no name in it, the page says the film is not here, and leads to the search.
- **Added here:** a film put on the watchlist in Ebert is marked as added here until an import finds it on Letterboxd.
- **Importing the watchlist:** the export's watchlist replaces the one on the phone, except for films still marked as added here, which stay.
- **Letterboxd link:** the film's own link, otherwise the export's short link, otherwise Letterboxd's page for its TMDB id, otherwise a Letterboxd search.

## Suggestions

Up to three films from the watchlist, picked in this order:

- **Where the last evening led:** the film named on Where next after the film watched last, if that viewing was marked in the app. It comes before the three.
- **Same director:** the first film on the watchlist by the director of the film watched last. If there is none, the first from the same year.
- **Shortest:** the shortest film left, if at least two running times are known.
- **Waiting longest:** the film added longest ago, if at least two are left.
- **The rest:** filled from the top of the watchlist.

## An evening with one film

Tested in `test/library.test.ts`, `test/next.test.ts`, `test/pack.test.ts` and `screens/screens.ts`.

- **Start watching:** on Tonight, for the film chosen for it. A film with a pack opens on the primer, any other on the ring. While a film is running, the same button is called Back to the film.
- **The primer:** one page for each pillar, in their order. Each has the shortest of the pack's notes on that pillar that spoil nothing, with who said it and where. A pillar without such a note is left out. Nothing asks what to watch for.
- **Its picture:** three ribbons in the film's colours bend from one pillar's own form into the next, as far as the finger has gone. The land under Staging is read from the poster, and the frames under Camera have the film's shape. Under Sound the ribbons hold still for longer when people call the film quiet, or when less than a quarter of it has music.
- **While it runs:** one ring, the same for every film. Nothing from a pack or from anyone else is shown.
- **When a film begins:** when the ring is first opened. Opened again within six hours, it goes on. After that it begins again.
- **A moment:** a touch on the ring keeps it at once, with how far into the film it is. A pause in the film is not known, and counts as film.
- **A word with it:** waited for during five seconds, or for as long as it is being typed. Undo takes the moment away again. One that was begun is kept when the page is left.
- **The film is over:** a film whose length is known, and of which at least 85 percent has passed, is marked as watched at once. Otherwise the app asks first. The day it was seen before is kept as a viewing.
- **Afterwards:** the moments of that evening, in the order of the film, to say what each was. If none were kept, one question: what stayed with you. The moments of the latest evening are found again on the film's Notes page.
- **What others noticed:** the page after the reader's own words, once the film has been seen: every cue of the pack, in the pack's order, with who said it and where. It is laid out like the primer.
- **Where next:** the page after that. It names at most one chapter of the Guide and one film, and is left out when there is neither.
- **Its chapter:** one that names this film. Of several, the first whose pillar the reader said a moment of this evening is about, or else the first in the Guide. A chapter's pillar follows from the chapter of *Film Art* that its pages are in. Whole kinds of film and movements have none.
- **Its film:** first one on the reader's watchlist that the same chapter names. Then the one on the watchlist with the closest tie: the same person did the same work on both, looked for in the order given under "A kept line comes back", or else both packs have a theme of the same name. Of equal ties, the film higher on the watchlist. Only when none on the watchlist is tied to it, a film with a pack that has not been seen, found the same way. The page says what the tie is.
- **How it begins:** with the moment, when the chapter is about the pillar the reader gave it. Otherwise with the film's title.
- **On the page of a pillar:** once the film has been seen, the moments of the last evening that are about that pillar, and then the Guide's chapters on it that name the film.
- **A moment without a word** is not among the notes, in the Notebook or under a film's title. It is in the backup.

## Film page

- **Before and after:** what a pack keeps for after the film opens once the film is watched.
- **Order:** the five pillars, every theme, debate, anecdotes, lineage, reading, then notes. Before the film, debate and anecdotes are left out, and so is notes unless something has been written. Debate, anecdotes, lineage, reading, and notes are icons there, each with its name for a screen reader.
- **Opening:** the same for every film: poster, title, director, year and minutes. After the film it adds the day and the rating.
- **Credits:** under each pillar, from TMDB: the writers, or the director if none are listed; the three billed first, in documentaries too; the production designer, or else the art director or set decorator; the cinematographer; the composer, or else the sound designer, sound editor or sound mixer. A missing one is left out. Lists of names take a comma before the last "and" when there are three or more, and one that needs a second line breaks before that "and".
- **People:** every person credited under a pillar, and the director beside the year, leads to a page of their own when TMDB has one. An editor belongs to no pillar and is named on the page of the Camera pillar. Their page is the same whichever credit led to it: everything they are credited with is on it, and under their name is all of it, the most frequent first. So is the picture. Producing belongs to no pillar and is not shown.
- **Their films:** those TMDB credits them on for any work the app shows, already released, oldest first. If they do more than one kind, each film says what they did on it. The next two limits hold for each kind of work by itself, so films they directed are not crowded out by films they acted in. Films with fewer than one rating for every hundred that their best known film has are left out, which keeps out music videos and odds and ends. Of the rest, the 24 with the most ratings. A film on this phone is always kept. Parts played as themselves, uncredited or in archive footage do not count. The list is looked up again after a month, and dropped after five if their page is not opened. Tested in `test/people.test.ts`.
- **A film from their page:** its bead is full once it has been watched. One that is not on this phone joins it only when it is opened.
- **Lineage:** three kinds of films, in this order. Those the makers named as what they drew on, from the pack, with who said it and where. Then all of the director's, chosen like the films on a person's page, with this one among them. Then those on this phone that the cinematographer, the editor, the production designer or the composer also worked on, two people for each at most. A film named under one person of the crew is not named again under the next. "Also shot" and "also edited" are said only of those two, because TMDB's other jobs are gathered into one kind of work here.
- **Two directors:** their films are in one list. When TMDB credits only one of them as the director of a film, it says "directed by" and the name.
- **When there is a Lineage:** always, until its people have been looked up. After that only if there is another film to show. It is there with or without a pack, before the film and after.
- **Terms:** a craft term the pack explains has a line under it, once in each paragraph, where it comes first: in the pillars, the themes, the answers in Debate, the primer and what others noticed. Capitals do not matter, a hyphen counts as a space, and a plural counts too. A term inside a longer one belongs to the longer one. A pack with a term that none of these use does not pass. Tested in `test/pack.test.ts`.
- **Without a pack:** the same page. The pillars do not open, and have no beads.
- **Name at the top:** it comes in beside the poster once the large title has scrolled away.
- **Along the ribbon:** a finger can slide across the beads at the bottom. The name opens under the finger all the way, and the page follows when the finger rests for a tenth of a second or is lifted. A page comes in a little from the side it lies on.
- **How a page opens:** pillars, themes, debate, lineage, reading and notes all open the same way, with a picture, the page's name as wide as the screen and one line under it. They move up with the page and stop at the top, and the rest is read below them. Scrolling never moves a picture, and a page ends where its text does. A theme has no line under its name.
- **The end of a theme:** its ribbon goes on to the other films whose packs have a theme of the same name, three at most. Those in which the most people raise it come first, then by title. Each opens its own page of that theme. With no other film, the ribbon ends as before.
- **Debate:** opens after the film. The line under the name is the question being answered, and the next question pushes it out. Each answer lies on a wave of its own, in the order the pack gives them.
- **Reading:** the line under the name says which kinds there are. Each piece names its kind in the colour of its leaves in the book.
- **Marking a reading:** the bead beside a piece is empty at first. One touch half fills it, for later, the next fills it, for read, and a third empties it. A mark belongs to the piece's link, so it holds wherever that piece is listed. The marks are never added up.
- **A kept line comes back:** on every other film that shares someone or a theme with the film it was kept from. Someone is shared when the same person did the same work on both, looked for in this order: director, writer, cinematographer, composer, production designer, and the three billed first. A theme is shared when it has the same name in both packs, and is looked for only if no one is shared. The label names the film and what is shared. All such lines are shown side by side, the film with the newest line first.
- **A line to keep:** offered once a piece is marked as read. It is saved with the piece's title, author, outlet and link, and without the quotation marks around it. It is shown under its piece, in Notes and in the Notebook, never as the reader's own words from last time, and it is not part of the Notes picture.
- **Anecdotes:** cards. The one being read is always soft black on paper white, and the two behind it take the film's two main colours. A flick left turns to the next story, a flick right to the one before, and a tap turns to the next. With animations off the story simply changes. A long story is set smaller, so every card has one height and the page does not scroll.
- **Other sites:** the film's own page on Letterboxd, Rotten Tomatoes, and IMDb, or that site's search when its page is not known.
- **Trailer:** the one on YouTube that TMDB lists for the film, an official one before any other, and then the first that came out. With none, a search on YouTube.
- **Where to watch:** the film's page at TMDB that says so, country by country. Its data comes from JustWatch.
- **Matching TMDB:** the same title and year. A year either side also counts when ten times as many people have rated that film, because Letterboxd goes by the premiere and TMDB often by the release.
- **Going back:** from a pillar or theme, the film's page is where it was left.
- **Notes from a pack:** a paragraph, cue or reading with no named source and link is not shown.
- **Last time:** once the film is watched, the newest words written right after it are shown under the opening, or otherwise the newest of all. They say Today on the day they were written.
- **Notes:** every note, review draft and Letterboxd review of the film, newest first by the day it was written. A Letterboxd review cannot be changed here.
- **What a note is about:** one pillar, or the whole film when none is chosen. It is set already when the writing starts from a pillar's page. Reviews and kept lines have none.
- **A question over a note:** once a film has been seen, a new note is asked one of the questions in *Film Art*, 12th edition, that belong to the pillar it is about, or to the whole film. Each film has its own fixed order, with those already answered on it last. Another brings the next, and Skip leaves the note without one. Choosing another pillar brings a question about that, unless something has been written already. The question is kept with the note. Tested in `test/ask.test.ts`.
- **Writing:** what is written is kept from the first letter on, and becomes a note only with Save. Saving a change keeps the note's first date.
- **A review:** copied to the clipboard as its film opens at Letterboxd. Ebert posts nothing.
- **Notebook, before anything is written:** written lines that say nothing, in the colours of the Guide, the same as on its page of the tour.
- **Notebook by evening:** how it opens. An evening is a day on which a film was seen, and there is one for each that has something written about its film or was marked as watched in the app. The newest is first. Letterboxd viewings without words are left to Films.
- **Which evening something belongs to:** the last day its film had been seen by then. A moment goes with the evening it was kept on, also when the film ended after midnight. Something written before the film was ever seen has its own day, and what has no date comes last.
- **On an evening:** the moments in the order of the film, then the rest as it was written. A note of more than 220 letters is only begun there. Its day is said when it is not the evening's.
- **Between two evenings:** the first chapter of the Guide that names both films, or else what "A kept line comes back" says two films share. With neither, nothing.
- **Notebook by film:** opens on the film written about last. Its words stand under the pillar they are about, in the order of the pillars, then those about the whole film, then the lines kept. The posters to choose from go by the newest words.
- **Notebook by pillar:** opens on the pillar written about last. The films follow by their newest words. The picture at the top is drawn for the first of them.
- **Notebook search:** finds notes with the text in them, in the question they answer, or in the film's title, ignoring case, accents and punctuation.
- **Notebook as text:** one Markdown file with everything in it, in the same order: a heading for each film, and one with the kind, the pillar and the date for each note.
- **Kept safe:** notes and marks stay on the phone and are in the backup.

## The Guide

Tested in `test/guide.test.ts`. Its text is in `content/guide.json`.

- **What is in it:** only what has been checked against a published book. Each chapter names the book and its pages, and `npm run validate` turns down one that does not. What has no checked text is left out.
- **Parts and chapters:** each chapter is in one part. A part is shown once it has a chapter. In a chapter the bar at the bottom holds the chapters of its part. Only the last of them ends with a link to the next part, or, on the way from a film, to the first chapter there.
- **Films to look for:** named by the book, with their number at TMDB, which finds the poster. A film that is on the phone opens its page, and is marked once it has been seen. Another one is added when it is opened, as in Lineage. The first in a chapter is large.
- **Your moment:** beside a film that a chapter names, a link to the first moment the reader kept there that is about the chapter's pillar. Their words are not shown in the Guide.
- **In your films:** what the packs say under a pillar or a theme that uses at least one of the chapter's words. Each film is shown once, by the passage with the most of them, and at most two films are, the one with the most first. A touch opens the film's own page, as everywhere else in the Guide.
- **Spoilers:** a passage with any spoiler is shown only once that film has been watched.
- **Terms:** those of the Guide, which are all in the glossary of *Film Art*, 12th edition, and told in plain words, and any others the packs explain, by name. A term in a pack that the Guide has too is told in the Guide's words.
- **The scenes:** drawn in three colours of their own, because the Guide belongs to no film. Each plays by itself, over and over, and nothing the reader does changes it. There is no sound.
- **The drawing in a chapter:** one for each, beside the idea that it shows. In Cut, the four blocks are as long as those four shots of *The Birds* last. In Hong Kong, the three are as long as those of *Yes, Madam!*, slowed down.
- **Their time:** each picture and drawing has its own pace, in `src/scene.ts` and `src/ideas.ts`. Suspense comes round every 12 seconds and Cut every 17, once with early cuts and once with late ones. Focus, Framing, Close-up, and Score go from one state to the other and back in 7 to 10 seconds. Once a chapter has gone 90 pixels up, the picture at its top goes at half its speed. With animations off they stand still, the picture at the top at 20 seconds and the drawing at 14.
- **The way in:** a term on a film's page leads to the chapter whose text has it as a link, if there is one. If several do, it is the one that also has it among its words, or else the first. The way back from there, and from any chapter opened after it, goes to that film's page. Otherwise the way back goes from a chapter to its part, and from a part to the first page. A film opened from a chapter leads back to that chapter, where it was left.

## Pictures

Tested in `test/art.test.ts`. The same rules are explained in the app, in Settings under Pictures.

- **Which poster:** the film's own picture, in a copy without its words when TMDB has one among the up to twenty it marks as having no lettering. Two posters are the same picture when at least three fifths of their pieces match, compared at several sizes and places, and neither is a black and white copy of the other. A copy that still has lettering is passed over. When the film's own poster has a fault (a row of lettering above the fade, almost nothing to see there, or nearly all white where the title begins) the copy must be free of the last two. Failing that, a poster with a fault gives way to the first of up to eight others without one, then to the copy after all, and otherwise stays. Nothing is chosen by hand. Tested in `test/pick.test.ts`.
- **No poster:** a film has none to show when TMDB has none, when it could not be reached, when both sizes failed to load, or when nothing has come after 4 seconds. Its name is then set as large as fits: up to 46% of the page's width, no wider than the page, and no higher than the room above it. It goes back as soon as a poster has loaded.
- **A film opened from a list:** its page opens at once with the poster it had there. Who made it follows, and whether another poster suits it better is found out meanwhile. A better one is kept, and takes its place once the app is put away, never while the page is open.
- **Fade:** a poster that is dark in its lower part fades straight into the page. A light one sinks through one colour, taken from the most common colour of that part: the film's own colour if the two are within 30 degrees of hue, and otherwise a deeper shade of the paper.
- **Colours:** the three strongest colours in the film's own poster, title and all, even when a copy without its words is shown. Only when another picture takes its place do they come from that one. They are lightened until they can be read on the background. No two of them look alike. A poster with fewer is filled up with its palest tone, then with a weaker colour that covers enough of it, and then with the nearest darker or lighter tone that is clearly another. One with none that are strong uses its faint ones. Until a poster has been read, and for a film without one, everything of the film's is grey, and colours found while the page is open come up out of the grey. The colours of films on a list are read ahead, one after another.
- **A band on Films:** the part of the poster it shows begins at the top, right under lettering, or where there is only background. It ends once nothing that stands out in the picture is lost below, never in the middle of something, and before the poster's own lettering, with room added for the name. A title that cannot be found on a film's own poster is taken to stand low. Of a long stretch of sky, wall or other background above what the poster is of, only a little is kept (10 of the poster's 90 rows). It counts as background while every row is much the same from side to side, and only when clearly less stands out in it than in the rest. A printed frame or a strip at the side is trimmed. Tested in `test/pick.test.ts`.
- **A large poster with an empty top:** when at least 20 of the poster's 90 rows at its top hold only background, found as for a band and with no lettering or printed frame there, the poster on Tonight and on a film's page moves up behind the edge of the screen. It goes up by that much at most, and never so far that it no longer reaches the dark behind the name. In the Guide it stays.
- **Between two bands:** the dark one film ends in lets go of the next along a slow curve. How soft it is changes along the way.
- **Names on Films:** as large as they can be on two lines, larger with a pack. A longer one takes the lines it needs, and the band grows with it. A film without a poster has a low, plain band.
- **The curtain:** seventeen folds in the colours of the first films shown, in turn, each darkened by its own amount. It is drawn up while searching.
- **Below the weave:** each ribbon runs on past the bead of its theme, turns at the foot, and ends in a bead beside a word: Tonight, Watchlist, or Watched. The bead is full when it is true of the film. The first ribbon always has Tonight and the last one Watched, so no word changes its colour. With two themes the first ribbon divides, for Tonight and Watchlist. Without Watchlist the middle ribbon ends at its theme. Without a pack there are three ribbons, which come in under the title and run past the pillars, and one with no word fades away.
- **Wear:** everything drawn is worn like old print, all equally, and the wear lies still. So are the ribbons and beads on controls: the main buttons, the bar at the bottom and the way back. Text, icons, posters and paper are never worn. Paper has a fine grain of its own instead, the same everywhere, which lies still under the text.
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
- **People, the picture:** each person has one, whichever credit led to them. It is that of the work TMDB says they are known for, if they have a film for it. Otherwise it is what they did on the most films, and of two as frequent, the first of directing, writing, acting, camera, editing, staging, and sound. The pictures are those of the pillars: rings, a set, frames, waves or folds. An editor has strips of cut film and a director has arches, broken into words if they also wrote at least half of the films they directed. Its parts take the strongest colour of eight of their films in a row, with the one the reader came from among them. If there are fewer, the colours repeat. A part is grey until its poster has been read.
- **The photo:** from TMDB, in the same soft grey for everyone, and cut to the shapes of the picture. It leaves along those shapes over the first 240 pixels of scrolling. The small copy is shown first and the sharp one takes its place. It never fades in: its place is kept for it, and it is there as soon as it can be drawn. With animations off it follows the finger exactly. Without a photo the picture is whole.
- **Swipes:** a swipe from the left edge goes up one level. The page goes with the finger and the one above already lies under it, as it was left. Let go past two fifths of the screen, or with speed, it leaves; otherwise it returns. With animations off, and while watching or writing, the phone's own swipe is used. Swiping forward is turned off on iPhone: after going back, a touch that starts at the very right edge does nothing.
- **Long press:** does nothing, except in a text field, where words can still be selected, copied and pasted.
- **Zoom:** the page only scrolls. Pinch, double tap and stretching past an edge are off, and touching a text box does not zoom in.
- **Made ready:** once a page that names people has settled, their details and small photos are fetched, one person after another, so their pages open at once. This does not happen when the phone is set to save data.
- **Between pages:** posters and names travel to their new place. The page itself moves, never a picture of it, and a touch always gets through. Turning animations off stops this too.
- **Behind the clock:** posters and pictures run up to the top of the screen, where an iPhone adds a blur of its own. Pages with words at the top keep that strip plain. On a film's own page only words are hidden there, by a strip in each part's own colour under everything drawn.
- **Tour:** opens by itself once, when nothing has been kept on the phone yet and no link led to another page. After that it is in Settings. A swipe, a touch, or the beads on the bar go on, and Skip goes back to where it was opened from. Its pictures use the films on the phone, and show a moon where there is no poster yet.
- **Settings:** has the Guide's colours, since it belongs to no film. Under each name is its state: when Letterboxd was last brought in, and when a backup was last made.
- **Animations:** on unless the phone is set to reduce motion, until the switch in Settings is used. Off keeps every picture, still. The ring that is touched during a film never moves.

## Contacting others

- **Packs:** checked when the app opens or comes back to the front.
- **Rotten Tomatoes and IMDb:** never contacted. TMDB gives the IMDb page, and Wikidata gives the Rotten Tomatoes page. The Worker asks both and sends Wikidata only the film's number there.
- **Letterboxd:** nothing is asked of it until a person gives their username in Settings. Then their public diary is read through the Worker whenever the app is opened, and never more than once in ten minutes. There is no password, and Ebert posts nothing there. Everything else comes in from an export the person chooses.
- **The diary:** each entry brings the day, the rating, and the review. One that is known already, from here or from an export, is brought up to date and never doubled. It holds only the latest entries, and not the watchlist. What is taken off Letterboxd later stays here.
- **Logging the film for tonight:** once an entry for it arrives that is new and from today or yesterday, tonight moves on, as it does when the film is marked as watched here.
- **New version:** the app reloads itself into a new version only within ten seconds of opening, and never before, during or right after a film that is being watched, or while typing.
