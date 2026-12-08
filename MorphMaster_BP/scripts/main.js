import { world, system, ActionFormData } from "@minecraft/server";

// ---------- Morph catalog: hostile and passive mobs the player can unlock ----------
const MORPHABLE = [
  "minecraft:zombie",
  "minecraft:skeleton",
  "minecraft:creeper",
  "minecraft:spider",
  "minecraft:enderman",
  "minecraft:drowned",
  "minecraft:husk",
  "minecraft:stray",
  "minecraft:witch",
  "minecraft:pillager",
  "minecraft:vindicator",
  "minecraft:blaze",
  "minecraft:slime",
  "minecraft:phantom",
  "minecraft:piglin",
  "minecraft:cow",
  "minecraft:pig",
  "minecraft:sheep",
  "minecraft:chicken",
  "minecraft:villager",
  "minecraft:wolf",
  "minecraft:cat",
  "minecraft:horse",
  "minecraft:rabbit",
  "minecraft:bat",
  "minecraft:squid",
  "minecraft:bee"
];

const BLACKLISTED = new Set([
  "minecraft:player",
  "minecraft:ender_dragon",
  "minecraft:wither",
  "minecraft:warden",
  "minecraft:elder_guardian",
  "minecraft:iron_golem"
]);

function prettyName(typeId) {
  return typeId.replace("minecraft:", "").replace(/_/g, " ")
    .replace(/\b\w/g, c => c.toUpperCase());
}

// ---------- Unlocked morph storage (persists per player) ----------
function getUnlocked(player) {
  const raw = player.getDynamicProperty("morphmaster:unlocked");
  if (typeof raw !== "string") return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveUnlocked(player, list) {
  player.setDynamicProperty("morphmaster:unlocked", JSON.stringify(list));
}

function unlock(player, typeId) {
  const list = getUnlocked(player);
  if (!list.includes(typeId)) {
    list.push(typeId);
    saveUnlocked(player, list);
    player.sendMessage(`§a[MorphMaster] §fNew form unlocked: §e${prettyName(typeId)}§f! Use §b/morph§f to change shape.`);
  }
}

// ---------- Kill to unlock ----------
world.afterEvents.entityDie.subscribe(ev => {
  const dead = ev.deadEntity;
  if (!dead || !dead.typeId) return;
  const typeId = dead.typeId;
  if (!typeId.startsWith("minecraft:")) return;
  if (BLACKLISTED.has(typeId)) return;
  if (!MORPHABLE.includes(typeId)) return;

  const killer = ev.damageSource?.damagingEntity;
  if (killer && killer.typeId === "minecraft:player") {
    unlock(killer, typeId);
  }
});

// ---------- Morph / unmorph ----------
function clearDummy(player) {
  const dummyId = player.getDynamicProperty("morphmaster:dummyId");
  if (typeof dummyId === "string" && dummyId.length > 0) {
    try {
      const ent = player.dimension.getEntity(dummyId);
      if (ent) ent.remove();
    } catch { /* already gone */ }
  }
  player.setDynamicProperty("morphmaster:dummyId", "");
}

function unmorph(player, silent) {
  clearDummy(player);
  player.setDynamicProperty("morphmaster:current", "");
  player.removeEffect("invisibility");
  if (!silent) player.sendMessage("§a[MorphMaster] §fYou returned to your normal form.");
}

function morph(player, typeId) {
  // Spawn the morph body at the player's location
  let dummy;
  try {
    dummy = player.dimension.spawnEntity(typeId, player.location);
  } catch {
    player.sendMessage("§c[MorphMaster] §fThis form cannot be used as a disguise.");
    return;
  }
  dummy.nameTag = prettyName(typeId);
  try {
    dummy.addTag("morphmaster:dummy");
  } catch { /* tag optional */ }

  clearDummy(player);
  player.setDynamicProperty("morphmaster:current", typeId);
  player.setDynamicProperty("morphmaster:dummyId", dummy.id);
  player.addEffect("invisibility", 100, { amplifier: 0, showParticles: false });
  player.sendMessage(`§a[MorphMaster] §fYou are now morphed as §e${prettyName(typeId)}§f. Use §b/morph§f again to unmorph.`);
}

// Keep the disguise in place: refresh invisibility and pin the morph body to the player
system.runInterval(() => {
  for (const player of world.getAllPlayers()) {
    const current = player.getDynamicProperty("morphmaster:current");
    if (typeof current !== "string" || current.length === 0) continue;

    player.addEffect("invisibility", 100, { amplifier: 0, showParticles: false });

    const dummyId = player.getDynamicProperty("morphmaster:dummyId");
    let dummy = null;
    if (typeof dummyId === "string" && dummyId.length > 0) {
      try { dummy = player.dimension.getEntity(dummyId); } catch { dummy = null; }
    }
    if (!dummy || dummy.typeId !== current) {
      // Disguise body was lost (despawned/killed): recreate it
      clearDummy(player);
      try {
        const fresh = player.dimension.spawnEntity(current, player.location);
        fresh.nameTag = prettyName(current);
        player.setDynamicProperty("morphmaster:dummyId", fresh.id);
      } catch {
        player.setDynamicProperty("morphmaster:current", "");
        player.sendMessage("§c[MorphMaster] §fYour disguise was lost.");
      }
      continue;
    }

    const vel = player.getVelocity();
    if (Math.abs(vel.x) + Math.abs(vel.y) + Math.abs(vel.z) > 0.01 || dummy.location.distanceTo(player.location) > 1) {
      try { dummy.teleport(player.location, { dimension: player.dimension }); } catch { /* keep last position */ }
    }
  }
}, 5);

// Clean up when a player leaves the world
world.afterEvents.playerLeave.subscribe(ev => {
  // Dynamic properties persist; the dummy entity is handled on next join via the tick loop
  void ev;
});

// Re-anchor the disguise after rejoining
world.afterEvents.playerSpawn.subscribe(ev => {
  if (!ev.initialSpawn) return;
  const player = ev.player;
  system.runTimeout(() => {
    const current = player.getDynamicProperty("morphmaster:current");
    if (typeof current === "string" && current.length > 0) {
      clearDummy(player);
      try {
        const dummy = player.dimension.spawnEntity(current, player.location);
        dummy.nameTag = prettyName(current);
        player.setDynamicProperty("morphmaster:dummyId", dummy.id);
        player.addEffect("invisibility", 100, { amplifier: 0, showParticles: false });
        player.sendMessage(`§a[MorphMaster] §fYour disguise as §e${prettyName(current)}§f was restored.`);
      } catch {
        player.setDynamicProperty("morphmaster:current", "");
      }
    }
  }, 20);
});

// ---------- Morph selection UI ----------
async function openMorphUi(player) {
  const unlocked = getUnlocked(player);
  if (unlocked.length === 0) {
    player.sendMessage("§c[MorphMaster] §fYou have no forms yet. Kill a mob to unlock its shape!");
    return;
  }

  const form = new ActionFormData()
    .title("MorphMaster")
    .body(`Unlocked forms: §e${unlocked.length}§f\nChoose a shape:`);

  const current = player.getDynamicProperty("morphmaster:current");
  if (typeof current === "string" && current.length > 0) {
    form.button(`Unmorph (${prettyName(current)})`, "textures/ui/cancel");
  }
  for (const typeId of unlocked) {
    form.button(prettyName(typeId));
  }

  const response = await form.show(player);
  if (response.canceled) return;

  let index = response.selection;
  if (typeof current === "string" && current.length > 0) {
    if (index === 0) { unmorph(player, false); return; }
    index -= 1;
  }
  const chosen = unlocked[index];
  if (!chosen) return;
  if (chosen === current) return;
  morph(player, chosen);
}

// Chat command: /morph opens the UI, /morph <name> morphs directly
world.beforeEvents.chatSend.subscribe(ev => {
  const msg = ev.message.trim().toLowerCase();
  if (msg !== "/morph" && !msg.startsWith("/morph ")) return;
  ev.cancel = true;
  const player = ev.sender;
  system.run(() => {
    const arg = msg.slice(7).trim().replace(/ /g, "_");
    if (arg.length === 0) {
      openMorphUi(player);
      return;
    }
    const typeId = "minecraft:" + arg;
    if (getUnlocked(player).includes(typeId)) {
      morph(player, typeId);
    } else {
      player.sendMessage("§c[MorphMaster] §fYou have not unlocked that form yet. Kill one to earn it!");
    }
  });
});

// Also usable from command blocks / functions: /scriptevent morphmaster:menu
system.afterEvents.scriptEventReceive.subscribe(ev => {
  if (ev.id !== "morphmaster:menu") return;
  const player = ev.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") return;
  openMorphUi(player);
});
