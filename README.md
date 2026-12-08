# MorphMaster

MorphMaster is a Minecraft Bedrock Edition add-on inspired by the Morph mod: kill mobs to unlock their forms, then morph into them through a dedicated morph selection UI. This Minecraft Bedrock add-on brings the kill-unlock-morph loop with per-player persistence, an Action Form morph menu, direct chat morph commands and a scriptevent trigger.

## Install

1. Pack the `MorphMaster_BP` folder as a behavior pack (or a `.mcaddon` containing it).
2. Open the file with Minecraft Bedrock Edition (version 1.26.40 or newer) so it imports.
3. In your world settings, activate the **MorphMaster BP** behavior pack. It uses the stable Script API (`@minecraft/server` 2.9.0), so no Beta APIs experiment is needed.
4. Enable cheats in the world so chat commands work.

## Use

1. Kill any supported mob — its form is unlocked for you permanently and saved per player on the world.
2. Type `/morph` in chat to open the morph selection UI. It lists every unlocked form plus an "Unmorph" option while disguised.
3. Type `/morph zombie` (lowercase, underscores instead of spaces) to morph directly into an unlocked form without opening the UI.
4. Alternatively, run `/scriptevent morphmaster:menu` from a command block or function to open the selection UI.
5. Morphing makes you invisible and pins a matching mob body to your position; the disguise is recreated automatically if it is lost and restored when you rejoin the world.
6. Choose "Unmorph" in the UI to return to your normal form.

Supported unlockable mobs: zombie, skeleton, creeper, spider, enderman, drowned, husk, stray, witch, pillager, vindicator, blaze, slime, phantom, piglin, cow, pig, sheep, chicken, villager, wolf, cat, horse, rabbit, bat, squid and bee. Bosses (wither, ender dragon, warden, elder guardian, iron golem) and players cannot be unlocked. Note that Bedrock's stable Script API cannot replace the player model, so the disguise is an invisible player with a mob body at their position; you do not gain the mob's abilities.

---

More Minecraft Bedrock add-on projects by EnderDevelopment: https://github.com/EnderDevelopment

Project page: https://dash.enderdevelopment.com/community/e37a248e-2f14-4c14-91c7-11d976e3a1d2?utm_source=github&utm_medium=readme&utm_campaign=auto_publish&utm_content=e37a248e-2f14-4c14-91c7-11d976e3a1d2
