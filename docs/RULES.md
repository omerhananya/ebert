# Rules

Every choice the app makes, one sentence each. The app rules are tested in `test/library.test.ts`, `test/feed.test.ts` and `test/tmdb.test.ts`.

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

- **Tonight:** the pinned film, otherwise the unwatched film with a pack that was opened most recently, otherwise an invitation to pick one.
- **Watchlist order:** unless another order is chosen, films with packs come first, then the rest, each newest added first.
- **Watchlist removal:** a film leaves the list once it has been watched on or after the day it was added.
- **Other watchlist orders:** newest or oldest added, release year under decades with the newest first, or title.
- **Unlisted packs:** an unwatched film with a pack is shown even if it is not on the watchlist.
- **Next on your watchlist:** the first three films on the watchlist, without tonight's.
- **Watched:** each watched film once, latest viewing first, with undated films last by title, under a heading for each month. It can also be sorted oldest first, or by rating with unrated films last.
- **Search:** every film on the phone whose title contains the text, ignoring case, accents and punctuation, in alphabetical order.
- **More films:** under those, TMDB's own results in TMDB's order, without the films already shown; this needs a connection.
- **Opening one of them:** adds the film to the phone, but not to the watchlist.
- **Added here:** a film put on the watchlist in Ebert is marked as not on Letterboxd yet until he says he added it there or an import finds it there.
- **Importing the watchlist:** the export's watchlist replaces the one on the phone, except for films still marked as not on Letterboxd yet, which stay.
- **Letterboxd link:** the film's own link, otherwise the export's short link, otherwise Letterboxd's page for its TMDB id, otherwise a Letterboxd search.

## Film page

- **Part shown first:** After if the film is watched, otherwise Before, until another part is opened.
- **After:** the section opens when the film is watched.
- **Notes from a pack:** a note, cue or reading with no named source and link is not shown.

## Syncing

- **Diary:** the diary of the username in Settings is read when the app opens, comes back to the front or is pulled down; the same answer is reused for ten minutes.
- **Changing username:** films and viewings already brought in stay.
- **New version:** the app reloads itself into a new version only within ten seconds of opening, and never in watch mode or while typing.
