/**
 * Concise, theatrical, manga-paced NPCs & 4-Mission Quest Sequence (~75% text reduction).
 */

export const QUESTS = [
  { id: 0, stage: '01 / 04', title: 'VANCE ALLOY', objective: 'Meet Sheriff Vance', targetPos: { x: 11.8, z: -14.8 } },
  { id: 1, stage: '02 / 04', title: 'THE FOUNDRY', objective: 'See Gideon Forge', targetPos: { x: 20.2, z: 12.2 } },
  { id: 2, stage: '02 / 04', title: 'SULPHUR WRECK', objective: 'Claim the Chronometer Gear', targetPos: { x: 72.5, z: 35.0 } },
  { id: 3, stage: '02 / 04', title: 'RETURN TO FORGE', objective: 'Deliver Gear to Gideon', targetPos: { x: 20.2, z: 12.2 } },
  { id: 4, stage: '03 / 04', title: 'REDCHROME ARCH', objective: 'Find Aurelius on the Watch-Bridge', targetPos: { x: -95.0, z: -100.5 } },
  { id: 5, stage: '04 / 04', title: 'MIRAGE RELAY', objective: 'Ride Argentum to the Obelisk', targetPos: { x: 115.0, z: -105.0 } },
  { id: 6, stage: 'FREE ROAM', title: 'SILVER MERIDIAN', objective: 'Collect 4 Meridian Shards', targetPos: null },
];

export const NPC_SPECS = [
  {
    id: 'sheriff',
    name: 'VANCE ALLOY',
    role: 'SHERIFF',
    x: 11.8, z: -14.8, rotY: -0.65,
    hatStyle: 'marshal', hasBadge: true,
    getDialogue(state) {
      if (state.questStep === 0) {
        return {
          lines: [
            "Three nights ago, noon bent northeast. Every compass in Quicksilver froze.",
            "Gideon lost a Meridian gear in the Sulphur Dunes wreck. Go up the Foundry ramp.",
          ],
          choices: [
            { label: 'On it.', action: 'advance_to_1' },
            { label: 'What is the Meridian?', reply: "An ancient chrome rail buried under the dunes—and it's waking up." },
          ],
        };
      }
      return { lines: ["Watch the horizon, drifter. Jebediah's got Argentum saddled."] };
    },
  },
  {
    id: 'saloon_keeper',
    name: 'CLARA QUICKSILVER',
    role: 'THE MERCURY',
    x: -19.2, z: 6.8, rotY: Math.PI * 0.44,
    hatStyle: 'wide',
    getDialogue() {
      return { lines: ["A hooded chrome stranger watches us from Redchrome Bridge. Never blinks."] };
    },
  },
  {
    id: 'merchant',
    name: 'BARNABY TIN',
    role: 'ASSAYER',
    x: -16.2, z: -16.2, rotY: Math.PI * 0.22,
    hatStyle: 'flat',
    getDialogue(state) {
      return { lines: [`${state.relicCount} / 4 Meridian Shards. Follow the wind [G] when the dunes hide them.`] };
    },
  },
  {
    id: 'blacksmith',
    name: 'GIDEON FORGE',
    role: 'MACHINIST',
    x: 20.2, z: 12.2, rotY: -2.2,
    hatStyle: 'visor', hasGlowEyes: true,
    getDialogue(state) {
      if (state.questStep <= 1) {
        return {
          lines: ["My Chronometer Gear flew off the overturned engine in Sulphur Dunes. Bring it back."],
          choices: [{ label: 'I will bring it.', action: 'advance_to_2' }],
        };
      }
      if (state.questStep === 2) return { lines: ["Southeast past the brass windmill. Look for the cyan pulse."] };
      if (state.questStep === 3) {
        return {
          lines: ["Listen—it's humming toward Redchrome Canyon! Take Argentum and ride northwest."],
          choices: [{ label: 'Unlock Argentum.', action: 'advance_to_4' }],
        };
      }
      return { lines: ["Mirage Relay lies northeast. Ride hard."] };
    },
  },
  {
    id: 'bounty_hunter',
    name: 'MAREN COBALT',
    role: 'BOUNTY HUNTER',
    x: -7.5, z: -24.0, rotY: 0.45,
    hatStyle: 'flat',
    getDialogue() {
      return { lines: ["Melted glass and singing steel past the Canyon Gate. Don't go on foot."] };
    },
  },
  {
    id: 'drifter',
    name: 'DUSTY NICKEL',
    role: 'DRIFTER',
    x: 5.8, z: -1.8, rotY: -1.3,
    hatStyle: 'cowboy',
    getDialogue() {
      return { lines: ["The sundial shadow points straight at the sun. Impossible—unless light is bending."] };
    },
  },
  {
    id: 'stable_keeper',
    name: 'JEBEDIAH CHROME',
    role: 'STABLES',
    x: 28.2, z: -11.5, rotY: -1.1,
    hatStyle: 'cowboy',
    getDialogue(state) {
      if (!state.horseUnlocked) {
        return {
          lines: ["Argentum's restless. You've got a rider's stance—take the reins."],
          choices: [{ label: 'Take Argentum.', action: 'unlock_horse' }],
        };
      }
      return { lines: ["Press [F / △] anytime to whistle for Argentum."] };
    },
  },
  {
    id: 'stranger',
    name: 'AURELIUS',
    role: 'MERIDIAN WITNESS',
    x: -95.0, z: -100.5, rotY: 0,
    hatStyle: 'halo', hasGlowEyes: true, scale: 1.08,
    getDialogue(state) {
      if (state.questStep < 4) return { lines: ["Too early, rider. Finish Gideon's forge work first."] };
      if (state.questStep === 4) {
        return {
          lines: ["The Silver Meridian is a compass to the world beyond. Touch the Obelisk at Mirage Relay."],
          choices: [{ label: 'Ride northeast.', action: 'advance_to_5' }],
        };
      }
      return { lines: ["Mirage Relay awaits."] };
    },
  },
];
