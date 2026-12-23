export const ROLE_COUNTS = {
  5:  { townsfolk: 3, outsiders: 0, minions: 1, demons: 1 },
  6:  { townsfolk: 3, outsiders: 1, minions: 1, demons: 1 },
  7:  { townsfolk: 5, outsiders: 0, minions: 1, demons: 1 },
  8:  { townsfolk: 5, outsiders: 1, minions: 1, demons: 1 },
  9:  { townsfolk: 5, outsiders: 2, minions: 1, demons: 1 },
  10: { townsfolk: 7, outsiders: 0, minions: 2, demons: 1 },
  11: { townsfolk: 7, outsiders: 1, minions: 2, demons: 1 },
  12: { townsfolk: 7, outsiders: 2, minions: 2, demons: 1 },
  13: { townsfolk: 9, outsiders: 0, minions: 3, demons: 1 },
  14: { townsfolk: 9, outsiders: 1, minions: 3, demons: 1 },
  15: { townsfolk: 9, outsiders: 2, minions: 3, demons: 1 }
};

export const EDITIONS = {
  tb: {
    id: "tb",
    name: "Trouble Brewing",
    difficulty: "Beginner",
    summary: "The classic introductory script. Great balance of info-gathering, subtle poisoning, and clear social deduction with the Imp as the sole Demon.",
    roles: {
      washerwoman:  { name: "Washerwoman",   type: "townsfolk", team: "good", n1: 4,  nOther: 0, desc: "Start knowing 1 of 2 players is a specific Townsfolk." },
      librarian:    { name: "Librarian",     type: "townsfolk", team: "good", n1: 5,  nOther: 0, desc: "Start knowing 1 of 2 players is a specific Outsider (or 0 in play)." },
      investigator: { name: "Investigator",  type: "townsfolk", team: "good", n1: 6,  nOther: 0, desc: "Start knowing 1 of 2 players is a specific Minion." },
      chef:         { name: "Chef",          type: "townsfolk", team: "good", n1: 7,  nOther: 0, desc: "Start knowing how many pairs of evil players sit adjacent." },
      empath:       { name: "Empath",        type: "townsfolk", team: "good", n1: 8,  nOther: 6, desc: "Each night, learn how many alive neighbors are evil." },
      fortuneteller:{ name: "Fortune Teller",type: "townsfolk", team: "good", n1: 9,  nOther: 7, desc: "Each night, choose 2 players: learn if either is a Demon (1 good red herring)." },
      undertaker:   { name: "Undertaker",    type: "townsfolk", team: "good", n1: 0,  nOther: 8, desc: "Each night*, learn which character died by execution today." },
      monk:         { name: "Monk",          type: "townsfolk", team: "good", n1: 0,  nOther: 2, desc: "Each night*, choose a player (not yourself) safe from the Demon tonight." },
      ravenkeeper:  { name: "Ravenkeeper",   type: "townsfolk", team: "good", n1: 0,  nOther: 5, desc: "If you die at night, wake and learn a player's character." },
      virgin:       { name: "Virgin",        type: "townsfolk", team: "good", n1: 0,  nOther: 0, desc: "First time nominated by a Townsfolk, that nominator is executed." },
      slayer:       { name: "Slayer",        type: "townsfolk", team: "good", n1: 0,  nOther: 0, desc: "Once per game during the day, pick a player; if they're the Demon, they die." },
      soldier:      { name: "Soldier",       type: "townsfolk", team: "good", n1: 0,  nOther: 0, desc: "You are safe from the Demon." },
      mayor:        { name: "Mayor",         type: "townsfolk", team: "good", n1: 0,  nOther: 0, desc: "If 3 players live and no execution happens, Good wins." },
      butler:       { name: "Butler",        type: "outsider",  team: "good", n1: 10, nOther: 9, desc: "Each night, pick a master; tomorrow only vote if they vote." },
      drunk:        { name: "Drunk",         type: "outsider",  team: "good", n1: 0,  nOther: 0, desc: "You think you are a Townsfolk, but your ability malfunctions." },
      recluse:      { name: "Recluse",       type: "outsider",  team: "good", n1: 0,  nOther: 0, desc: "You might register as evil, Minion, or Demon, even if dead." },
      saint:        { name: "Saint",         type: "outsider",  team: "good", n1: 0,  nOther: 0, desc: "If you die by execution, Good loses." },
      poisoner:     { name: "Poisoner",      type: "minion",    team: "evil", n1: 1,  nOther: 1, desc: "Each night, choose a player; they are poisoned tonight and tomorrow day." },
      spy:          { name: "Spy",           type: "minion",    team: "evil", n1: 2,  nOther: 4, desc: "Each night, see the Grimoire. Might register as good/Townsfolk/Outsider." },
      scarletwoman: { name: "Scarlet Woman", type: "minion",    team: "evil", n1: 0,  nOther: 0, desc: "If 5+ players live and the Demon dies, you become the Demon." },
      baron:        { name: "Baron",         type: "minion",    team: "evil", n1: 0,  nOther: 0, desc: "Adds 2 extra Outsiders (replacing 2 Townsfolk)." },
      imp:          { name: "Imp",           type: "demon",     team: "evil", n1: 0,  nOther: 3, desc: "Each night*, choose a player to die. If you pick yourself, a Minion becomes the Imp." }
    }
  },

  snv: {
    id: "snv",
    name: "Sects & Violets",
    difficulty: "Intermediate",
    summary: "A wild, information-heavy mystery featuring 'madness' (having to pretend to be a role or risk penalty), role-swapping, and four distinct Demons that distort reality.",
    roles: {
      clockmaker:    { name: "Clockmaker",    type: "townsfolk", team: "good", n1: 4,  nOther: 0,  desc: "Start knowing how many steps from the Demon to its nearest Minion." },
      dreamer:       { name: "Dreamer",       type: "townsfolk", team: "good", n1: 5,  nOther: 5,  desc: "Each night, choose a player: learn 1 good and 1 evil character, 1 of which is correct." },
      snakecharmer:  { name: "Snake Charmer", type: "townsfolk", team: "good", n1: 1,  nOther: 1,  desc: "Each night, choose an alive player: if Demon, you swap roles & alignments and they're poisoned." },
      mathematician: { name: "Mathematician", type: "townsfolk", team: "good", n1: 10, nOther: 10, desc: "Each night, learn how many players' abilities worked abnormally since dawn." },
      flowergirl:    { name: "Flowergirl",    type: "townsfolk", team: "good", n1: 0,  nOther: 6,  desc: "Each night*, learn if a Demon voted today." },
      towncrier:     { name: "Town Crier",    type: "townsfolk", team: "good", n1: 0,  nOther: 7,  desc: "Each night*, learn if a Minion nominated today." },
      oracle:        { name: "Oracle",        type: "townsfolk", team: "good", n1: 0,  nOther: 8,  desc: "Each night*, learn how many dead players are evil." },
      savant:        { name: "Savant",        type: "townsfolk", team: "good", n1: 0,  nOther: 0,  desc: "Each day, learn 2 statements from the Storyteller: 1 true, 1 false." },
      seamstress:    { name: "Seamstress",    type: "townsfolk", team: "good", n1: 6,  nOther: 9,  desc: "Once per game at night, pick 2 players: learn if they are the same alignment." },
      philosopher:   { name: "Philosopher",   type: "townsfolk", team: "good", n1: 2,  nOther: 2,  desc: "Once per game at night, gain a good character's ability (making that player drunk if in play)." },
      artist:        { name: "Artist",        type: "townsfolk", team: "good", n1: 0,  nOther: 0,  desc: "Once per game during the day, ask the Storyteller a yes/no question." },
      juggler:       { name: "Juggler",       type: "townsfolk", team: "good", n1: 0,  nOther: 11, desc: "On Day 1, guess up to 5 players' roles. That night, learn how many were right." },
      sage:          { name: "Sage",          type: "townsfolk", team: "good", n1: 0,  nOther: 12, desc: "If the Demon kills you, learn that it is 1 of 2 players." },
      mutant:        { name: "Mutant",        type: "outsider",  team: "good", n1: 0,  nOther: 0,  desc: "If you are 'mad' about being an Outsider, you might be executed." },
      sweetheart:    { name: "Sweetheart",    type: "outsider",  team: "good", n1: 0,  nOther: 0,  desc: "When you die, 1 player becomes drunk from then on." },
      barber:        { name: "Barber",        type: "outsider",  team: "good", n1: 0,  nOther: 0,  desc: "If you died today or tonight, the Demon may swap 2 players' characters." },
      klutz:         { name: "Klutz",         type: "outsider",  team: "good", n1: 0,  nOther: 0,  desc: "When you learn you died, publicly pick 1 alive player: if evil, your team loses." },
      eviltwin:      { name: "Evil Twin",     type: "minion",    team: "evil", n1: 3,  nOther: 0,  desc: "You & an opposing player know each other. If the good twin is executed, Evil wins." },
      witch:         { name: "Witch",         type: "minion",    team: "evil", n1: 3,  nOther: 3,  desc: "Each night, pick a player: if they nominate tomorrow, they die. Off when 3 alive." },
      cerenovus:     { name: "Cerenovus",     type: "minion",    team: "evil", n1: 3,  nOther: 3,  desc: "Each night, pick a player & good role: they are 'mad' they are that role or might be executed." },
      pithag:        { name: "Pit-Hag",       type: "minion",    team: "evil", n1: 0,  nOther: 3,  desc: "Each night*, choose a player & character they become (deaths may be arbitrary if Demon created)." },
      fanggu:        { name: "Fang Gu",       type: "demon",     team: "evil", n1: 0,  nOther: 4,  desc: "Each night*, pick a player to die. First Outsider picked becomes evil Fang Gu (+1 Outsider)." },
      vigormortis:   { name: "Vigormortis",   type: "demon",     team: "evil", n1: 0,  nOther: 4,  desc: "Each night*, pick a player to die. Minions you kill keep their ability & poison a Townsfolk neighbor (-1 Outsider)." },
      nodashii:      { name: "No Dashii",     type: "demon",     team: "evil", n1: 0,  nOther: 4,  desc: "Each night*, pick a player to die. Your 2 nearest Townsfolk neighbors are poisoned." },
      vortox:        { name: "Vortox",        type: "demon",     team: "evil", n1: 0,  nOther: 4,  desc: "Each night*, pick a player to die. Townsfolk yield false info. Each day, if no one is executed, Evil wins." }
    }
  },

  bmr: {
    id: "bmr",
    name: "Bad Moon Rising",
    difficulty: "Intermediate",
    summary: "A high-octane game of blood, protection, and resurrection. Information is scarce—instead, you deduce who is evil from who survives and how many die each night.",
    roles: {
      grandmother: { name: "Grandmother", type: "townsfolk", team: "good", n1: 4, nOther: 0, desc: "Start knowing a good player & their character. If the Demon kills them, you die too." },
      sailor:      { name: "Sailor",      type: "townsfolk", team: "good", n1: 2, nOther: 2, desc: "Each night, choose an alive player: either you or they are drunk until dusk. You can't die." },
      chambermaid: { name: "Chambermaid", type: "townsfolk", team: "good", n1: 6, nOther: 8, desc: "Each night, choose 2 alive players: learn how many woke tonight due to their ability." },
      exorcist:    { name: "Exorcist",    type: "townsfolk", team: "good", n1: 0, nOther: 3, desc: "Each night*, pick a player (different to last night): if Demon, they don't wake tonight." },
      innkeeper:   { name: "Innkeeper",   type: "townsfolk", team: "good", n1: 0, nOther: 3, desc: "Each night*, pick 2 players: they can't die tonight, but 1 is drunk until dusk." },
      gambler:     { name: "Gambler",     type: "townsfolk", team: "good", n1: 0, nOther: 4, desc: "Each night*, pick a player & guess their character: if wrong, you die." },
      gossip:      { name: "Gossip",      type: "townsfolk", team: "good", n1: 0, nOther: 7, desc: "Each day, make a public statement. Tonight, if true, a player dies." },
      courtier:    { name: "Courtier",    type: "townsfolk", team: "good", n1: 1, nOther: 1, desc: "Once per game at night, choose a character: they are drunk for 3 nights & 3 days." },
      professor:   { name: "Professor",   type: "townsfolk", team: "good", n1: 0, nOther: 6, desc: "Once per game at night*, pick a dead player: if Townsfolk, they are resurrected." },
      minstrel:    { name: "Minstrel",    type: "townsfolk", team: "good", n1: 0, nOther: 0, desc: "When a Minion dies by execution, everyone else is drunk until dusk tomorrow." },
      tealady:     { name: "Tea Lady",    type: "townsfolk", team: "good", n1: 0, nOther: 0, desc: "If both your alive neighbors are good, they can't die." },
      pacifist:    { name: "Pacifist",    type: "townsfolk", team: "good", n1: 0, nOther: 0, desc: "Executed good players might not die." },
      fool:        { name: "Fool",        type: "townsfolk", team: "good", n1: 0, nOther: 0, desc: "The first time you die, you don't." },
      tinker:      { name: "Tinker",      type: "outsider",  team: "good", n1: 0, nOther: 0, desc: "You might die at any time." },
      moonchild:   { name: "Moonchild",   type: "outsider",  team: "good", n1: 0, nOther: 0, desc: "When you learn you died, publicly pick an alive player: if good, they die tonight." },
      goon:        { name: "Goon",        type: "outsider",  team: "good", n1: 0, nOther: 0, desc: "Each night, the 1st player to choose you with their ability is drunk & you turn their alignment." },
      lunatic:     { name: "Lunatic",     type: "outsider",  team: "good", n1: 3, nOther: 5, desc: "You think you are a Demon, but you are not. The real Demon knows who you are." },
      godfather:   { name: "Godfather",   type: "minion",    team: "evil", n1: 5, nOther: 5, desc: "Start knowing which Outsiders are in play. If one died today, pick a player to die tonight." },
      devilsadvocate:{ name: "Devil's Advocate", type: "minion", team: "evil", n1: 3, nOther: 3, desc: "Each night, pick an alive player (different to last night): if executed tomorrow, they don't die." },
      assassin:    { name: "Assassin",    type: "minion",    team: "evil", n1: 0, nOther: 5, desc: "Once per game at night*, pick a player: they die, even if protected." },
      mastermind:  { name: "Mastermind",  type: "minion",    team: "evil", n1: 0, nOther: 0, desc: "If the Demon dies by execution, play 1 more day. If a player is executed, their team loses." },
      zombuul:     { name: "Zombuul",     type: "demon",     team: "evil", n1: 0, nOther: 5, desc: "Each night*, if no one died today, pick a player to die. First time you die, you live but register dead." },
      pukka:       { name: "Pukka",       type: "demon",     team: "evil", n1: 2, nOther: 5, desc: "Each night, pick a player: they are poisoned. The previously poisoned player dies then becomes healthy." },
      shabaloth:   { name: "Shabaloth",   type: "demon",     team: "evil", n1: 0, nOther: 5, desc: "Each night*, pick 2 players: they die. A dead player you chose last night might be regurgitated." },
      po:          { name: "Po",          type: "demon",     team: "evil", n1: 0, nOther: 5, desc: "Each night*, you may pick a player to die. If you chose no one last night, pick 3 tonight." }
    }
  }
};

export const ROLES = EDITIONS.tb.roles;