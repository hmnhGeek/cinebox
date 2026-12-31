# Changelog

All notable changes to this project are recorded here. Every commit adds an entry under **Unreleased**; entries move under a version heading when a release is cut.

## Unreleased

### Fixed
- Explore with a laptop trackpad: scrolling is now the browser's own in both directions. Up and down no longer has added easing, and sideways swipes no longer skip slides. A mouse wheel is paced up and down as before.

### Added
- A free link to any other website shows that site's own icon, loaded live from the site.
- Icons and a tidier layout for the buttons in the wishlist film view.
- The wishlist film view carries the CineBox logo in its top left corner.
- The wishlist's layout choices and the free-to-watch filter sit in one "View" menu.
- A "By genre" layout on the wishlist.
- "More filters" when adding to the wishlist: actor, director, year and language.
- The wishlist can show only films that are free to watch, and pressing Add on a search result asks for an optional free link.
- Wishlist links to YouTube, Internet Archive, Vimeo and Dailymotion show the site's name and mark, and are grouped by site under "By where to watch". Other links show a letter badge.
- "Mark as got" on the wishlist asks which library film it is, with "Mark it anyway" for a film you have elsewhere.
- A Wishlist page: films to get as a poster wall or grouped by where to watch, a film view over its backdrop, adding by search or by hand, a saved free link that opens in the browser, and a History tab that keeps your rating after a film leaves the library, and its own search box.
- Administrators can add subtitles from a film's or video's "More actions" menu, or in Knox by attaching the file or giving its path.
- Subtitles in the player: pick a track, three text sizes and a background, remembered per account. `C` switches them on and off; `G` and `H` show them earlier or later by 0.1 s, as in VLC, remembered for each video.

## 2.6.1 - 2026-12-30

Release of CineBox 2.6.1.

- Link photo albums: one search finds an album in any photo collection, with no need to choose the collection first.

## 2.6.0 - 2026-12-29

Release of CineBox 2.6.0.

- Home page: section headings no longer show how many collections they have.
- Home page: each section has its own "View all", and Continue watching matches the collection rows.
- Link photo albums: choose the collection and the album from two searchable dropdowns.
- Film page: bookmarks are a row of "Your moments", each with a picture from the film.
- Film page: more room around your rating, and cast shown as portrait cards like the Actors page.

- Settings is rearranged into sections with a side menu (a list on phones), a search box and an About section.

- "Find details" in a film's More actions, with a preview of current and new values.

- Added providers have a Remove button, with a choice to delete their settings and data too.

### Added
- Providers can be added by dropping in a .zip; the list updates at once and asks for approval.
- Settings has a "Metadata providers" section: turn your own providers on after seeing what they run, fill in their settings and test them. The TMDB key moved there from AI Assistant.
- "Add film" lets you choose where the details come from, with extra search filters and pictures of the matches.
- Extra details from a provider are shown in the metadata window.

### Fixed
- Saving in Edit metadata no longer erases a movie's runtime, which now has its own field. A runtime already erased has to be typed in again.

### Changed
- Adding a film sends the chosen match to the server under its new name. Needs the server change that goes with it.

## 2.5.0 - 2026-12-28

### Removed
- "Frames and Stills" no longer shows a movie folder's `gallery` sub-folder. Link a photo album instead; your files are not touched.

### Changed
- A studio's page shows its name at the bottom left, in Explore's lettering, over a soft shade on its banner. A studio with no banner gets the same collage of film stills as on Explore.

### Added
- Link photo albums to a movie from the ⋯ menu on its page. Their photos appear in "Frames and Stills" for anyone who can open the movie, without copying any files. Those who can also see the photo collection get a shortcut to each album.

## 2.4.0 - 2026-12-27

### Changed
- A studio's name is shown over its banner too, on Explore and on the Studios page.
- Playlists are shown as slanted strips of their films, in an order you can set: choose up to four posters or gallery pictures and drag them into place. Star a playlist to keep it in a sideways row at the top.

### Fixed
- The story's title no longer cuts off accents or the tails of letters such as g, p and y.

### Added
- Playlists can tell a story. "Write a story" on a playlist takes a title, up to 5,000 characters, a music mood and, if wanted, an italic tagline. "Read the story" opens it full screen: a title card that chimes until reading starts and gets the pictures loaded, then one column lit where you are reading, over a slow wall of the playlist's posters, opening on a wide scene from one of the films, with landscape and portrait gallery pictures set through the text (backdrops and posters where a gallery has too few), jewel tones that follow the mood, a gilded page edge, an ornamented ending and a slow fade back to the playlist. The playlist page highlights the story button and keeps its other actions in a menu. Music is generated by CineBox, so nothing is downloaded, and can be switched off or changed to another mood while reading; the text size can be changed.
- Chapters stored in a video file show as marks on the seek bar, with the current chapter's name, and as a list in the player and on the video's page.
- Bookmark a moment from the player (the list button or the B key). Bookmarks are private to each account, can carry a note of up to 100 characters, and play from that point. A video can have up to 40.
- Rate a film in half stars on its page, for yourself only. Press the same rating again to clear it.
- "My diary" in the account menu lists the films you have watched by month, with your rating and a note. A film played to the end is added automatically; "Add to diary" on its page adds any other day. The day is picked from CineBox's own calendar. Chips jump to a year, and older entries load 50 at a time.

### Added
- "Add film" on the Dashboard, for administrators: choose a video file, pick a movie collection and the film on TMDB, and CineBox moves it into that collection with its poster and details. No AI assistant or AI key is needed, and the TMDB key setting now shows whether or not the assistant is on. The file can be browsed for on the CineBox computer, or its path typed.

## 2.3.0 - 2026-12-26

### Added
- Each section of collections on the home page is a sideways row that glides, with "View all collections" opening a page that shows them all. Collection cards load their artwork only as they come near view, so large libraries stay quick. On phones the link is a compact "View all".
- A "Watched" marker on film and video cards, posters and the film page. The ⋯ menu marks a title watched or unwatched.
- Playlists: a Playlists page in the header, "Add to playlist" in the menu on a film or video page, and each playlist shown as a grid of posters. Each account has its own. A playlist can have an optional description and is deleted from its card, after a confirmation. Titles can also be searched for and added from inside a playlist. A playlist holding both films and videos shows them in separate Films and Videos tabs, videos as wide cards. Titles in a playlist can be sorted by the order they were added, title or release year. Several titles can be selected on a collection page and added at once; Select is now there for every account, with editing still for administrators only.

### Changed
- The Explore page scrolls at a controlled, gliding pace: the mouse wheel eases the page along, and each sideways swipe or arrow click moves one studio or actor.
- Frames and Stills has its title, count and arrows on one line, and fades at the edge like the other rows.
- Technical details moved off the film page into a dialog, opened from the ⋯ menu. The "Expand technical information by default" setting is gone, as there is nothing left to expand.

### Added
- A film's page ends with a row of similar films from your own collections, shown as posters.

### Changed
- The film and video details page is redesigned: picture beside the title, story and cast beside the facts, larger cast portraits in one scrolling row, studios shown as banner tiles under the cast, and gentle motion.

### Changed
- Explore is the first tab in the header.
- Dashboard has moved from the header into the account menu, above Settings. Only administrators see it.

### Added
- On Explore, artwork fades in, the slide in view zooms very slowly (not with reduced motion), and actors show the opening line of their biography.
- An Explore page with full-width Studios and Actors sliders, and a page listing all studios. It and the actors page have a Back button. Explore takes the place of Actors in the header; the actors page is reached from its View All.

### Fixed
- A film or video opened from a playlist or from Favourites now goes back there, instead of to its collection. A playlist reopens on the same tab. A photo album opened from Favourites shows "Favourites" in its breadcrumb, without the collection name.
- A sync started on a collection card carries on, and still shows its progress, after a page refresh or a visit to another page.

### Added
- Favourites has its own Videos tab, with wide thumbnails and its own collection filter.

### Fixed
- The video page no longer goes blank after editing a video's details.

## 2.2.0 - 2026-12-25

### Added
- Folder imports run in the background, with progress in the banner dialog and the Tasks menu.
- The search bar suggests studios, showing their thumbnails, and opens the studio's page.
- The full search results have a Studios section.
- Thumbnail tab in the banner dialog, to upload the picture search shows for a studio.
- "Show as backdrop" switch for each folder picture, to leave one out.
- "Remove all banners" deletes a studio's uploaded picture and imported copies, shown in red as it removes something.
- The studio banner dialog has a Folder source: import a folder's pictures, step through them and position each one. A different picture shows on each reload.
- Studio banners can be repositioned by dragging the preview or with the arrow keys. The picture itself is not changed.

### Changed
- The studio banner dialog follows the other CineBox dialogs: only its content scrolls.
- A studio banner has the same 2.5 : 1 shape on every screen, so phones show what desktops do. Wider pictures keep their own shape.
- An uploaded studio banner has no fade or tint, with more space between it and the film list.

## 2.1.0 - 2026-12-24

Release of CineBox 2.1.0: Videos collections, backup and restore, bulk tagging and a longer profile bio.

### Added
- Movie collections: "Select" adds or removes tags on many at once. A movie that already has a tag is not given it twice, and only the tag lines of its NFO file change.
- "Restart now" after confirming a restore, and on the dashboard while one is waiting.
- A backup can be saved without a password, with a warning; restoring it asks for none.
- Backup and restore: "Back up now" and "Restore" on the dashboard, restore on a new installation's first screen, and a reminder when the last backup is over a month old.
- "Remove…" takes tags, people or studios off selected videos.
- A Video library section on the dashboard.
- A video in a videos collection uses the movie details layout, with a landscape picture that plays it, and more from the same folder.
- Videos: "Edit details" and "Choose thumbnail" on a video, "Select videos" to tag many at once, "Create previews", and previews on hover.
- The new video dialogs follow the look of the other CineBox dialogs.
- Create a **Videos** collection for personal or downloaded videos. It has its own section at the end of Home, the same cards as movie collections, and folder filters.

### Changed
- Your bio can be up to 6,000 characters instead of 60 words. A long one is folded on the profile page behind "Read more", which opens it in a large window beside your picture.
- The remove dialog has a search box that narrows the tags (and, for videos, people and studios), ignoring case.
- In long dialogs only the content scrolls; the title and the buttons stay in view.
- The dialogs for adding, removing and editing tags use the same chips and "Add" button as "Edit metadata".
- On a collection page, "Select" (and "Create previews" for videos) sits beside "Sort by", and the actions for selected titles stay in a bar at the bottom of the screen.

### Fixed
- The "Save without a password" box in the backup dialog is dark like the rest of the dialog, not bright white.

## 2.0.0 - 2026-12-23

Release of CineBox 2.0.0: sign-in, user management and a profile page for each person.

**After updating from 1.8.0:** close any open CineBox tabs, open CineBox again and press Ctrl+F5. The browser can otherwise show the old screen, which says it could not load collections.

### Added
- A **My profile** page: your photo, viewing figures, continue watching, recently watched, favourites, your collections, and your password and recovery code.
- Administrators can change a user name under Settings, Users; the dialog says as you type whether it is free.
- An optional bio of up to 60 words on your profile page, with a word count as you type.
- Profile photos, set from your profile page or, by an administrator, when adding or managing someone. The picture is cropped and shrunk in the browser before it is sent.
- User accounts: screens to create the administrator, sign in and choose a password, and an account menu for your profile, settings and signing out.
- Settings has a Users section for administrators: add people, choose their role and collections, reset a password, disable or delete an account.
- A recovery code for administrators, with **Forgot password?** on the sign-in screen and **New recovery code** on the profile page.
- Members see only what they may use: no dashboard, tasks, sync, deleting, metadata or tag editing, or library maintenance.
- Sort, tab and size choices kept in the browser are now separate for each person.

### Changed
- Settings is opened from the account menu instead of its own button in the header.
- The sign-in screens use a new vector CineBox wordmark with no background box, and "Welcome back" no longer has a line under it.
- Scrollbars across the app are slim and dark instead of the system's light ones.
- The dev server proxies the API to `VITE_PROXY_TARGET` (an existing `VITE_API_BASE_URL` still works), and the app always calls the address that served it.

### Fixed
- Photo figures on the Dashboard no longer keep the page waiting: they show when counted, with a note until then.
- Search shows movies and actors without waiting for photos, and photo results fill in while a large collection is still being read.
- On phones, the menu button on a movie page stays beside Play instead of dropping to the next line.
- A movie resumed from a saved position started playing again from the beginning after it finished. It now stays stopped, like a movie watched from the start.

## 1.8.0 - 2026-12-22

Adds favourites and custom studio banners, and fixes the navbar on phones.

### Fixed
- Navbar on phones: the search box was squeezed too small to type in. The header now has two rows, with a full-width search under the logo and icons, larger tap targets, and search results and the Tasks menu placed below it.

### Added
- Studio banners: upload your own banner for a studio from the corner of its page header, replace it or remove it. A banner is shown on its own, with the studio name moved below it. Without one, the page shows the default artwork as before.
- Collection filter on both Favourites tabs, shown when favourites come from two or more collections and remembered for each tab. More than six collections switch from chips to a searchable dropdown.
- Favourite albums and photos: a gem on album covers, the album header, photo tiles and the photo viewer (keyboard F). The Favourites page has Films and Photos tabs; Photos shows favourite albums and photos, with a viewer and slideshow across albums.
- Favourites: a Favourites page (gem icon in the top bar) that always shows posters, never landscape cards. It uses the same layout as the Actors page: small label, title, a film count and a poster grid with the title and year under each poster. A small remove icon appears on a poster when you hover it (always shown on touch screens). The movie page actions menu can be used with the keyboard. The Favourites page is introduced as a home for the favourites you keep returning to. It has loading, empty and error states, a fallback tile for a missing poster, and works on phones, tablets and desktop.
- A quiet "..." actions menu on the movie page now holds Mark as completed, Add to / Remove from Favourites and Edit metadata, leaving Play as the only main button. Movie cards in a collection have a gem button at the right of the title row to add or remove a favourite in one click.

## 1.7.0 - 2026-12-21

Adds merging of duplicate actors.

### Added
- "Merge duplicates" in the actor profile editor: search for other names of the same person, see what each brings, choose the name to keep and confirm. It works full screen on phones.

## 1.6.0 - 2026-12-21

No functional changes to the interface. The version is aligned with the CineBox 1.6.0 release (LAN mode with one-time device codes).

### Documentation

- The security policy describes LAN mode.

## 1.5.0 - 2026-12-20

Adds photos: collections, albums, a slideshow with music, and people and tags.

### Documentation

- Describe photos in the README, and say that thumbnails are saved beside photos.

### Added
- Each album page shows its people and tags; actors link to their page and tags open search.
- Remove profile in the actor profile editor, with a confirmation.
- A notice on a photo collection for names that are not actors yet, with Add all.
- A Browse button for the folder when creating a collection.
- An actor's portrait and banner can be copied from their photo albums; actors known only from photos show their albums first. The Actors filter "With photos" is now "With portrait".
- People and tags for photo albums: tag one or many at once, approve actor suggestions from file names, review unknown names, and see an actor's photo albums on their page.
- Unless you say photos or movies, Knox searches both and lists matching albums under its movie picks ("Also in your photos"). Long album names are shortened.
- Knox understands photo requests in your own words: it finds albums, counts them, picks a surprise and starts slideshows with the music mood and speed you ask for.
- Search also finds photo collections by their description.
- Photo collection descriptions: an optional Description field in the Create Collection dialog (Photos) and in the pencil on a photo collection card, which is now called "Edit collection" and also changes the name. The description shows under the collection card title and in full on the collection banner (at most 200 characters, so it always fits).
- Photos in the rest of CineBox: the dashboard shows photo numbers (photos, albums, collections, size on disk) and a header line that works for photo-only libraries; the Statistics page and its PDF have a separate Photos section (the collection filter stays movies-only); the header search and the results page find photo collections, albums and photos by name and open the album; Settings has a Photos group (show on the home page, photo size, slideshow speed, music and volume, saved with the library); the Tasks menu and Settings can prepare photo thumbnails ahead of time, with progress and Stop; the Knox footer says it cannot see photos. Adding a photo collection from the dashboard now refreshes it.
- Photos: photo collections live on the homepage beside the movies. The existing Create Collection dialog now has a Type choice, Movies or Photos; Movies works exactly as before. A photo collection is one folder on your computer, and every folder inside it appears automatically as an album. Collection and album cards show cover collages, with quiet rename and remove buttons (removing never touches your photos). An album opens as an edge-to-edge justified photo grid with Small, Medium and Large sizes (remembered), sub-folder cards, breadcrumbs, and endless scrolling. The full-screen viewer has keyboard, arrow and swipe navigation, full-size zoom, a details panel, a thumbnail strip and next-photo preloading. Layouts were checked at phone, tablet and desktop widths.
- Photos loading and empty states: loading shows skeletons in the same style as the movie pages (shimmering photo rows or cards, plus a heading placeholder on an album) instead of a spinner, and endless scrolling adds a skeleton row while the next photos load. An empty folder, an empty collection and an unavailable or unreachable folder each get an illustrated state with clear next steps (Try again, Back). Very long folder or collection names are limited to two lines in headings and cards, shortened with an ellipsis in the breadcrumb, shown in full on hover, and set in smaller type. On narrower screens the album buttons move below a long title instead of being squeezed beside it. A collection whose folder is not reachable is no longer shown. Photo collections appear on the homepage in their own "Photos" section, below the movies, as cards drawn like the movie collection cards (a fan of photos over a soft glow, with album and photo counts, the folder, and rename and delete buttons). The homepage shows "Movies" and "Photos" headings when you have both kinds, and "All collections" when you have only movies. There is no separate Photos entry in the top navigation, and /photos opens the homepage. An empty library offers "Create your first collection" for both kinds, and a photo collection created from the homepage appears in place. Choosing a type in the Create Collection dialog no longer flags the empty title. The top of a photo collection or album is now a full-width banner in the style of the movie collection page: a soft glow made from its own photos, a small fan of those photos on the right, the breadcrumb on top, a gold label, the name in large type, a gold divider, the album and photo counts, and the Slideshow button. Albums and photos each get a section header with a count, and the Small, Medium and Large control sits with the photos. While it loads the banner shows a skeleton, and with an error only the breadcrumb stays above the message. Long names stay within two lines, and on phones the fan is left out.
- Photo slideshow: a Slideshow button on each album and a play button in the photo viewer start a slideshow that fills the whole screen (press Esc to leave). Each change uses a random transition (fade, push in four directions, zoom in or out, wipe, iris or drift, never the same one twice in a row) and a slow drift while a photo is shown. The next photo is fully decoded before it appears, so changes stay smooth; with reduced motion on, only a short fade is used. The controls fade out when idle, and a button asks for whole-screen mode if the browser did not allow it at the start. Keyboard: space pauses, arrows move, `m` mutes, Escape exits. Time per photo is 3, 5 or 8 seconds. Five music themes (Soft Dawn, Velvet Evening, Moonlit Piano, Storm Rising, Golden Hour) or no music, with a volume control. The music is generated live in the browser, so no audio files are bundled or downloaded. Choices are remembered.

### Fixed
- Opening an old link to a photo collection that is not available goes to the homepage without any message.
- A photo collection whose folder is not available no longer appears even for a moment: the homepage no longer keeps a copy of the list in the browser, and a shared search result is reused for a few seconds only.
- The photo collection edit dialog keeps the cursor in the Description box while you type (it jumped to the name), its text box matches the dark style, and on phones the dialog is a centred card like Create Collection instead of a sheet at the bottom.
- An open album checks once more a few seconds after it appears, so changes in the folders show without a reload.
- Opening "View all results" after a search shows the photo matches at once: the dropdown and the results page share one photo search.
- The homepage Photos section shows at once: the last list is kept in the browser and refreshed, then checked again a few seconds later for changes in the folders.
- The homepage no longer hides the Photos section when the movie list fails to load, and a failed photo list now shows a quiet message with Try again.

### Changed
- Slideshows play a random music theme each time; the default music setting is gone.
- Fourteen more slideshow themes, listed by mood.
- The photo collection and album banners show up to three framed portraits side by side, each fully visible.
- Photo banners (collection and album) and the photo results on the search page show photos in a vertical (portrait) frame instead of a squarish one. Photo collection cards no longer show the folder path.
- Removed unused Photos code: the loader's heading and card variants, the album card's rename and remove controls, and the old Photos page stylesheet (the shared styles now live in `components/PhotoShared`).
- README: how to install the finished app, a project layout, and a pointer to the server's API documentation. The README no longer needs to be changed for the interface to be usable from source.

## 1.4.0 - 2026-12-17

Adds a sort menu to each collection page.

### Added
- A "Sort by" menu on each collection page: title, release date, last watched, watch status (unwatched or watched first), quality (video height, then bitrate), frame rate, date modified, duration and file size, each in both directions. The menu is a custom, keyboard-accessible control that shows each field on one row with its two directions side by side, and opens upward, scrolls the page a little, or shrinks when there is little room around it. Each collection remembers its own sort in the browser, so a choice in one collection no longer affects the others.

## 1.3.1 - 2026-12-16

New default artwork.

### Changed
- New default artwork: a film strip for movies and collections without an image, and an eclipse for the genre, tag, studio, director and actor pages.

## 1.3.0 - 2026-12-16

Introduces the Dashboard, with library statistics and a downloadable PDF report, and moves Settings to a gear icon.

### Added
- A Dashboard page at `/dashboard`, linked from the navbar: library stats, continue watching, running sync and preview jobs, items that need attention, recently added movies, and buttons to add a collection or sync all collections. Sync all runs on the server, so it continues if the page is reloaded or closed.
- A Statistics tab on the Dashboard: pie charts for watch progress, top genres, actors, directors, studios, resolutions and video codecs, plus movies by decade, records and per-collection totals, a tags chart, a short written explanation for each section, a filter for choosing which collections are included, and a themed PDF report download that follows the filter and can include movie posters. Charts of names drop the pie when no name repeats, and leave out the Others slice when a long tail would dominate it.

### Changed
- Navbar links show icons only at widths of 1024px and below, to make room for the Dashboard link.
- Settings has moved from the main navigation to a gear icon at the right end of the navbar, next to Tasks.
- "Add collection" has moved from the Collections page to the Dashboard. An empty library still shows "Create your first collection" on the Collections page.

## 1.2.1 - 2026-12-15

Adds a small copyright and brand notice at the bottom of Settings. No other behaviour changes.

### Added
- `BRAND.md` reserving the CineBox name, logo and artwork (they are not covered by the MIT licence), `SECURITY.md` with how to report a vulnerability, and `.github/CODEOWNERS`.
- Author and copyright meta tags in `index.html`, and a copyright line with the brand notice at the bottom of Settings.

### Changed
- The copyright holder is now named as Himanshu Sharma, linked to the GitHub profile, in the brand policy, README and Settings line.
- The MIT `LICENSE` copyright line now names Himanshu Sharma instead of "CineBox contributors".

## 1.2.0 - 2026-12-13

### Added
- A "Library maintenance" section in Settings: create missing previews for every collection at once, create previews automatically after each sync, and create them faster (two at a time).
- A Tasks menu at the right end of the navbar (after the search box), with a "Manage in Settings" link. It lists the collections whose movies still lack a hover preview, starts creation with one click, shows live progress with the movie being processed, and is the one place to stop a job or review failures. A gold dot marks that something needs attention and a spinner shows a running job. It becomes a full-width sheet on phones.
- A small progress chip on movie cards while their preview is being created ("42%") or waiting ("Queued"), and a matching note on the movie details page. Watching is never blocked.
- `PreviewProvider` (one status request for all collections, repeated every second only while a job runs, finish notifications on any page) and the `previewApi` service.
- MIT `LICENSE`.
- The CineBox wordmark at the top of the README.
- A project `README.md` replacing the Vite template, and an `.env.example`.

### Changed
- Collection sync no longer asks the server for a preview-progress route that does not exist, and the sync dialog no longer claims to be preparing previews.
- `.env` is no longer tracked and is now git-ignored; copy `.env.example` to create it.

## 1.1.0 - 2026-12-13

No functional changes in the web UI. The version number is aligned with the CineBox 1.1.0 release, which bundles FFmpeg in the installer.

## Baseline (as of 2026-12-13)
Everything merged to main up to this date. See git history for detail.
