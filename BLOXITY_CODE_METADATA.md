---
game: Steal a Country Egg
gameId: steal-a-country-egg
gameSlug: steal-a-country-egg
multiplayer: true
canDie: false
hasScore: true
leaderboards: [most_strength, most_money]
gameplayAds: false
badges: true
events: [coinsMultiplier, strengthMultiplier]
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
- **Achievements (Game Ribbons).** 16 badges, declared by the server at start
  (`steal-a-country-egg-server/src/game/badges.js`, icons in `steal-a-country-egg-client/public/badges/`). On
  join the server asks Boxity which ones the player owns, then awards everything their saved progress
  has reached; it checks again on every save. Signed-in players only (a guest earns theirs when they
  sign in and their progress moves to the account). Keys are permanent.
- **Events.** The server declares two reward knobs (`coinsMultiplier`, `strengthMultiplier`, 1-3x),
  polls the live values (every `pollSeconds`, ~60 s) and sends them to the players; the client pays
  every reward earned in play through `EggHunt.earnCash` / `gainStrength`. Purchases are not multiplied.
- **Character.** The platform character kit (`Legion.SDK.character.dress`) draws the look when Boxity has
  it on for the game; otherwise a custom uploaded character, or the look drawn by hand (skin with
  pants/shirt/face/makeup, body parts, proportions, hat, back and every slot from
  `getAccessorySlots()`). Looks (ids, proportions, outfit key) are replicated and redrawn live when they
  change. Hands and shoes are not drawn on custom characters.
- **Signing in mid-game** saves, then rejoins the same room with the new identity.
