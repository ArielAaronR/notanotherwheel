# Not Another Wheel

A randomizer site with watchable games. The home page has the list box and the game menu; each game has its own page (`/boxing/`, `/colosseum/`, `/turtles/`, `/flies/`, `/bulls/`). Built with [Astro](https://astro.build), hosted on Netlify, no server or database.

## 1. Fill in `site.config.json`

| Setting | What it is |
|---|---|
| `siteName` | The name shown everywhere. Check that the domain and trademark are free before you launch. The name is also drawn into `public/img/share-home.jpg`. |
| `siteUrl` | Your address, like `https://example.com`. Leave it empty to use the address Netlify gives you. |
| `contactEmail` | Shown on the privacy and terms pages. Fill this in before launch. |
| `ownerName` | You or your business, for the copyright line and terms. |
| `googleSiteVerification` | Optional. The code from Google Search Console's HTML tag. |
| `ads` | See step 4. The ID alone publishes `ads.txt`; ads start once you add a slot number. |

Everything in this file is public. Never put passwords or keys in it.

## 2. Put it on GitHub

    git init -b main
    git add .
    git commit -m "First version"
    git remote add origin https://github.com/YOUR-NAME/YOUR-REPO.git
    git push -u origin main

Keep `package-lock.json`. Don't add `node_modules` or `dist` (they are already ignored).

## 3. Connect Netlify

1. In Netlify, choose to import an existing project and pick the repository.
2. The build settings come from `netlify.toml`, so leave them as they are and deploy.
3. Add your domain under domain management. Netlify sets up HTTPS.
4. Put the same address in `siteUrl` and push again.

Every push to `main` updates the site. Preview deploys are hidden from search engines.

## 4. Turn on ads

1. Apply to Google AdSense with your own domain, once the site is live. Fill in `googleClient` (`ca-pub-` and 16 digits), leave the slots empty and push. The build publishes `ads.txt` with no ads, so choose the ads.txt method when AdSense asks you to prove you own the site.
2. When approved, create two display ad units.
3. Fill in the two slot numbers and `contactEmail`, then push. The build switches the privacy page to its ads version and adds a Privacy choices button.
4. In AdSense, open **Privacy & messaging** and publish the European regulations message (and the US states message if you need it).
5. Open the live site and check the browser console. If ads are blocked, look for "Content Security Policy" messages.

Don't click your own ads. The ad spaces sit well below the games because Google recommends at least 150 pixels between ads and a game. Keep that gap if you move them.

## 5. Get found on Google

1. Add the site in Google Search Console and submit `https://YOUR-SITE/sitemap-index.xml`.
2. Add helpful pages over time: copy `src/pages/classroom-name-picker.astro`, change the text, and link to it from the footer in `src/layouts/Base.astro`.

## Working on it

    npm install
    npm run dev       # edit with live reload, http://localhost:4321
    npm run preview   # the finished site with the real security headers, http://localhost:8080

| Where | What |
|---|---|
| `src/pages/` | The pages and their text |
| `src/games.ts` | The list of games behind the menu, tabs and footer |
| `src/layouts/Play.astro` | Header, tabs and game frame |
| `games/` | The games (plain HTML, CSS and JavaScript) |
| `tools/sounds.mjs` | Builds `games/*-sounds.js` from public-domain (CC0) recordings on freesound.org. Each one is listed in the script |
| `tools/` | Scripts that sculpt the 3D shapes for the turtle and fly games. Run one only to change a shape; it rewrites that game's `-models.js` file |
| `hosting.mjs` | Security policy, `_headers`, `robots.txt`, `ads.txt` |
| `public/licenses/` | License texts for three.js and the fonts. Keep these online. |

## Adding a game

1. Put the game in `games/` as `yourgame.html`, `.css` and `.js`. Scripts and styles must be separate files, and it can't load anything from other sites.
2. Read and save the list with the `lns-names` key in `localStorage`, so the list follows people between games. Copy `restore()` and `save()` from `games/colosseum.js`.
3. Wrap the page in one `<main>`, and give the element shown only during a round the id `fight`. The site uses these to size the game and to ask before someone leaves mid-round.
4. Add an entry to `src/games.ts`.
5. Copy `src/pages/colosseum.astro` to `src/pages/yourgame.astro` and change the text.
6. Add three pictures to `public/img/`: `yourgame.webp` (288x192), `card-yourgame.webp` (720x480) and `share-yourgame.jpg` (1200x630).

## Security notes

- Names are always handled as text, never as HTML. Saved data is checked field by field when it is read back.
- The game pages may only load files from this site and can't make network requests.
- With ads on, the main pages must allow Google's scripts. Ad scripts share the site's address, so in principle they could read what the games save in the browser. If that matters to you, leave ads off.
- Don't add inline scripts through Netlify's snippet injection. The security policy will block them, on purpose.
- Run `npm audit` now and then. Astro only runs while building and isn't part of the live site.
