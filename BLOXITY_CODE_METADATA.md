---
game: Steal a Country Egg
gameId: steal-a-country-egg
gameSlug: steal-a-country-egg
multiplayer: true
canDie: false
hasScore: true
leaderboards: [most_strength, most_money]
gameplayAds: false
---

# Boxity integration notes

- **canDie: false.** When a guardian catches a player they are knocked down for about 2 seconds and
  stand up again where they fell; nothing ends. The developer asked for ads only while the game
  loads, so there is no death screen.
- **Ads only while loading.** The game reports the `lobby` screen (banners) while it loads and joins a
  server, then `gameplay`, which is declared with banners off. Popups (Shop, Pet Index, panels) are not
  reported as their own screens, so they never get banners. Ad breaks Boxity starts on its own still
  pause the game (`onBreakStart` / `onBreakEnd`). No rewarded ads.
- **hasScore: true.** Two boards, declared in the client (`src/bloxity/bloxity.js`) and the server
  (`src/game/leaderboardReporter.js`): Most Strength and Most Money (best, compact, all time). The
  server reports them for signed-in players.
- **Saves.** The server keys progress by the verified Boxity account (`legion_<id>`), or for a guest by
  a secret key kept in their browser. The first time a guest signs in to an account with no progress,
  the guest's progress moves into it once.
