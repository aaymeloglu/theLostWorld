/**
 * Adventure chart data for Dinosaurs of the Lost World.
 *
 * 15 adventure charts (A through O), each with 14-16 comic-book style frames.
 * Since we don't have the original comic panel content, these are representative
 * adventures with faithful game mechanics: battles, VP awards, card draws,
 * camera opportunities, exits, and setbacks.
 */

// --- Types ---

export type FrameAction =
  | { type: 'nothing' }
  | { type: 'gainVP'; amount: number }
  | { type: 'drawExperienceCard'; count: number }
  | { type: 'drawEventCard' }
  | { type: 'battle'; creatureId: string }
  | { type: 'loseItem'; itemType: 'tool' | 'experienceCard' | 'vp' }
  | { type: 'exit' }
  | { type: 'moveBackward'; frames: number }
  | { type: 'gainAlly'; allyType: string }
  | { type: 'filming'; vpAmount: number }

export interface AdventureFrame {
  number: number
  description: string
  action: FrameAction
  hasCamera?: boolean
  isExit?: boolean
  isComplete?: boolean
  isEscapeFrame?: boolean
}

export interface AdventureChart {
  id: string
  name: string
  landmarkId: string
  totalFrames: number
  usefulTools: string[]
  experienceCardBonus: Record<string, number>
  frames: AdventureFrame[]
}

// --- Adventure Charts ---

const adventureA: AdventureChart = {
  id: 'A',
  name: 'Central Lake (Alternate)',
  landmarkId: 'landmark-a',
  totalFrames: 15,
  usefulTools: ['canoe', 'fishTank'],
  experienceCardBonus: { canoe: 1, fishTank: 1 },
  frames: [
    { number: 1, description: 'You approach the misty shores of the central lake.', action: { type: 'nothing' } },
    { number: 2, description: 'Strange ripples break the surface.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You wade into the shallows to investigate.', action: { type: 'nothing' } },
    { number: 4, description: 'A camera opportunity — the mist parts to reveal a stunning vista.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 5, description: 'You find ancient carvings on a lakeside boulder.', action: { type: 'gainVP', amount: 1 } },
    { number: 6, description: 'A sudden squall forces you to take shelter.', action: { type: 'moveBackward', frames: 2 } },
    { number: 7, description: 'The storm clears, revealing an island in the lake.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'An Elasmosaurus surfaces near your canoe!', action: { type: 'battle', creatureId: 'elasmosaurus' } },
    { number: 9, description: 'You reach the island and discover fossils.', action: { type: 'gainVP', amount: 2 } },
    { number: 10, description: 'A cave entrance leads underground.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'You photograph rare aquatic plants.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 12, description: 'The cave leads to a second, hidden lake.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 13, description: 'Pterodactyls swoop overhead as you explore.', action: { type: 'battle', creatureId: 'pterodactyl' } },
    { number: 14, description: 'You find a cache of scientific specimens.', action: { type: 'gainVP', amount: 2 } },
    { number: 15, description: 'You return to shore with your discoveries. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureB: AdventureChart = {
  id: 'B',
  name: 'Apemen Village',
  landmarkId: 'landmark-b',
  totalFrames: 14,
  usefulTools: ['foodStores', 'flashlight'],
  experienceCardBonus: { foodStores: 1, flashlight: 1 },
  frames: [
    { number: 1, description: 'You spot crude huts through the undergrowth.', action: { type: 'nothing' } },
    { number: 2, description: 'Apemen sentries watch you warily.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You offer food stores as a peace offering.', action: { type: 'nothing' } },
    { number: 4, description: 'The apemen allow you into their village.', action: { type: 'gainVP', amount: 1 } },
    { number: 5, description: 'Camera opportunity — you film the apemen community.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 6, description: 'A territorial dispute erupts — the apemen attack!', action: { type: 'battle', creatureId: 'apemen' } },
    { number: 7, description: 'You discover cave paintings depicting dinosaurs.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'An apeman elder offers to join your expedition.', action: { type: 'gainAlly', allyType: 'apemenAlly' } },
    { number: 9, description: 'You stumble into a trap. Go back!', action: { type: 'moveBackward', frames: 3 } },
    { number: 10, description: 'You find a hidden chamber with artifacts.', action: { type: 'gainVP', amount: 2 } },
    { number: 11, description: 'The apemen show you a dinosaur graveyard.', action: { type: 'drawEventCard' } },
    { number: 12, description: 'You photograph the graveyard.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 13, description: 'Megalosaurus tracks near the village perimeter!', action: { type: 'battle', creatureId: 'megalosaurus' } },
    { number: 14, description: 'The apemen bid you farewell. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureC: AdventureChart = {
  id: 'C',
  name: 'Central Lake',
  landmarkId: 'centralLake',
  totalFrames: 16,
  usefulTools: ['canoe', 'fishTank', 'binoculars'],
  experienceCardBonus: { canoe: 1, fishTank: 1, binoculars: 1 },
  frames: [
    { number: 1, description: 'You launch your expedition across the central lake.', action: { type: 'nothing' } },
    { number: 2, description: 'Schools of prehistoric fish dart beneath the surface.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You discover unusual rock formations.', action: { type: 'nothing' } },
    { number: 4, description: 'A sudden current pulls you off course.', action: { type: 'moveBackward', frames: 1 } },
    { number: 5, description: 'You spot something large moving underwater.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 6, description: 'Camera opportunity — a plesiosaur breaches!', action: { type: 'filming', vpAmount: 3 }, hasCamera: true },
    { number: 7, description: 'The Elasmosaurus attacks your vessel!', action: { type: 'battle', creatureId: 'elasmosaurus' } },
    { number: 8, description: 'You reach a small island with nesting grounds.', action: { type: 'gainVP', amount: 2 } },
    { number: 9, description: 'You discover dinosaur eggs in the sand.', action: { type: 'drawExperienceCard', count: 2 } },
    { number: 10, description: 'A storm forces you to take shelter.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'The storm passes. You find washed-up specimens.', action: { type: 'gainVP', amount: 1 } },
    { number: 12, description: 'Pterodactyls dive-bomb your camp!', action: { type: 'battle', creatureId: 'pterodactyl' } },
    { number: 13, description: 'You photograph the nesting grounds.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 14, description: 'You discover an underwater cave system.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 15, description: 'Ancient artifacts line the cave walls.', action: { type: 'gainVP', amount: 2 } },
    { number: 16, description: 'You return to shore, laden with discoveries. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureD: AdventureChart = {
  id: 'D',
  name: 'Geyser',
  landmarkId: 'landmark-d',
  totalFrames: 14,
  usefulTools: ['protectiveClothing', 'rope'],
  experienceCardBonus: { protectiveClothing: 1, rope: 1 },
  frames: [
    { number: 1, description: 'Steam rises from the geyser field ahead.', action: { type: 'nothing' } },
    { number: 2, description: 'You carefully navigate the bubbling mud pools.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'A geyser erupts nearby! Scalding water everywhere.', action: { type: 'loseItem', itemType: 'tool' } },
    { number: 4, description: 'You find mineral deposits of scientific value.', action: { type: 'gainVP', amount: 1 } },
    { number: 5, description: 'Camera opportunity — a spectacular eruption!', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 6, description: 'The ground cracks beneath you. Fall back!', action: { type: 'moveBackward', frames: 2 } },
    { number: 7, description: 'A Dimetrodon basks near a warm pool.', action: { type: 'battle', creatureId: 'dimetrodon' } },
    { number: 8, description: 'You discover a cave warmed by geothermal heat.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 9, description: 'Inside the cave, you find preserved specimens.', action: { type: 'gainVP', amount: 2 } },
    { number: 10, description: 'An event card triggers as the cave rumbles.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'You emerge and photograph rare thermal life.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 12, description: 'A Stegosaurus wanders into the geyser field.', action: { type: 'battle', creatureId: 'stegosaurus' } },
    { number: 13, description: 'You collect unique geological samples.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 14, description: 'You map the entire geyser field. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true, isEscapeFrame: true },
  ],
}

const adventureE: AdventureChart = {
  id: 'E',
  name: 'Iguanodon Valley',
  landmarkId: 'landmark-e',
  totalFrames: 15,
  usefulTools: ['binoculars', 'specimenCage'],
  experienceCardBonus: { binoculars: 1, specimenCage: 1 },
  frames: [
    { number: 1, description: 'You descend into a lush, fern-filled valley.', action: { type: 'nothing' } },
    { number: 2, description: 'Iguanodon tracks cover the soft ground.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You find a clearing with grazing iguanodons.', action: { type: 'nothing' } },
    { number: 4, description: 'Camera opportunity — a herd in their natural habitat.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 5, description: 'A young iguanodon charges you!', action: { type: 'battle', creatureId: 'iguanodon' } },
    { number: 6, description: 'You find nesting sites with intact eggs.', action: { type: 'gainVP', amount: 2 } },
    { number: 7, description: 'You carefully collect specimens.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'A flash flood sweeps through the valley!', action: { type: 'exit' }, isExit: true },
    { number: 9, description: 'You discover a fossil bed.', action: { type: 'gainVP', amount: 1 } },
    { number: 10, description: 'An event unfolds as you dig deeper.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'You film a rare mating display.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 12, description: 'A Megalosaurus stalks the herd!', action: { type: 'battle', creatureId: 'megalosaurus' } },
    { number: 13, description: 'You rescue an injured juvenile iguanodon.', action: { type: 'drawExperienceCard', count: 2 } },
    { number: 14, description: 'You document the valley ecosystem thoroughly.', action: { type: 'gainVP', amount: 2 } },
    { number: 15, description: 'Your expedition notes are comprehensive. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureF: AdventureChart = {
  id: 'F',
  name: 'Indian Caves',
  landmarkId: 'indianCaves',
  totalFrames: 16,
  usefulTools: ['flashlight', 'italianCavesMap'],
  experienceCardBonus: { flashlight: 1, italianCavesMap: 2 },
  frames: [
    { number: 1, description: 'The cave mouth yawns before you, dark and forbidding.', action: { type: 'nothing' } },
    { number: 2, description: 'You light your torches and enter.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'Cave paintings depict ancient hunts.', action: { type: 'gainVP', amount: 1 } },
    { number: 4, description: 'You encounter Indian warriors.', action: { type: 'battle', creatureId: 'indians' } },
    { number: 5, description: 'Camera opportunity — magnificent cave art.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 6, description: 'A passage collapses behind you!', action: { type: 'nothing' } },
    { number: 7, description: 'You discover a ceremonial chamber.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'The Indians offer an alliance.', action: { type: 'gainAlly', allyType: 'indianAlly' } },
    { number: 9, description: 'You are lost in the dark tunnels. Go back!', action: { type: 'moveBackward', frames: 3 } },
    { number: 10, description: 'You find a treasure cache.', action: { type: 'gainVP', amount: 2 } },
    { number: 11, description: 'Arthropleura in the deep caves!', action: { type: 'battle', creatureId: 'arthropleura' } },
    { number: 12, description: 'You find an underground river.', action: { type: 'drawEventCard' } },
    { number: 13, description: 'Rare cave crystals glitter in your flashlight.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 14, description: 'You discover a second exit from the caves.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 15, description: 'The deepest chamber holds ancient secrets.', action: { type: 'gainVP', amount: 2 } },
    { number: 16, description: 'You emerge with a wealth of knowledge. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true, isEscapeFrame: true },
  ],
}

const adventureG: AdventureChart = {
  id: 'G',
  name: 'Specimen Meadow',
  landmarkId: 'landmark-g',
  totalFrames: 14,
  usefulTools: ['specimenCage', 'net'],
  experienceCardBonus: { specimenCage: 2, net: 1 },
  frames: [
    { number: 1, description: 'A vast meadow stretches before you, alive with creatures.', action: { type: 'nothing' } },
    { number: 2, description: 'You spot several species of small dinosaurs.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You set up specimen collection equipment.', action: { type: 'nothing' } },
    { number: 4, description: 'Camera opportunity — a diverse ecosystem on display.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 5, description: 'You capture a small specimen.', action: { type: 'gainVP', amount: 1 } },
    { number: 6, description: 'A Pterodactyl swoops down on your camp!', action: { type: 'battle', creatureId: 'pterodactyl' } },
    { number: 7, description: 'You find rare botanical specimens.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'You lose a tool in the tall grass.', action: { type: 'loseItem', itemType: 'tool' } },
    { number: 9, description: 'You discover a new species of fern.', action: { type: 'gainVP', amount: 2 } },
    { number: 10, description: 'An event card as weather changes.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'A Dimetrodon blocks your path.', action: { type: 'battle', creatureId: 'dimetrodon' } },
    { number: 12, description: 'You photograph your specimen collection.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 13, description: 'You catalog everything meticulously.', action: { type: 'drawExperienceCard', count: 2 } },
    { number: 14, description: 'Your collection is unrivaled. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureH: AdventureChart = {
  id: 'H',
  name: 'Pterodactyl Rookery',
  landmarkId: 'landmark-h',
  totalFrames: 15,
  usefulTools: ['net', 'rope'],
  experienceCardBonus: { net: 2, rope: 1 },
  frames: [
    { number: 1, description: 'Cliff faces tower above you, dotted with nests.', action: { type: 'nothing' } },
    { number: 2, description: 'You begin the treacherous climb.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'A Pterodactyl dives at you from above!', action: { type: 'battle', creatureId: 'pterodactyl' } },
    { number: 4, description: 'You reach a ledge with several nests.', action: { type: 'gainVP', amount: 1 } },
    { number: 5, description: 'Camera opportunity — hatchlings emerge from eggs!', action: { type: 'filming', vpAmount: 3 }, hasCamera: true },
    { number: 6, description: 'A rock slide! You lose your footing.', action: { type: 'moveBackward', frames: 2 } },
    { number: 7, description: 'You discover intact pterodactyl eggs.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'Another Pterodactyl attacks, defending its nest!', action: { type: 'battle', creatureId: 'pterodactyl' } },
    { number: 9, description: 'You find fossilized wing impressions.', action: { type: 'gainVP', amount: 2 } },
    { number: 10, description: 'An event card — the wind picks up dangerously.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'You must retreat from the wind. Forced exit!', action: { type: 'exit' }, isExit: true },
    { number: 12, description: 'You photograph the nesting colony from above.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 13, description: 'You reach the highest nest on the cliff.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 14, description: 'The view from the top is breathtaking.', action: { type: 'gainVP', amount: 2 } },
    { number: 15, description: 'You descend safely with your findings. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureI: AdventureChart = {
  id: 'I',
  name: 'Pinnacle',
  landmarkId: 'pinnacle',
  totalFrames: 14,
  usefulTools: ['rope', 'binoculars'],
  experienceCardBonus: { rope: 2, binoculars: 1 },
  frames: [
    { number: 1, description: 'The Pinnacle looms above the jungle canopy.', action: { type: 'nothing' } },
    { number: 2, description: 'You begin the ascent up the sheer rock face.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'A loose handhold! You slip back.', action: { type: 'moveBackward', frames: 1 } },
    { number: 4, description: 'You find ancient carvings in the rock.', action: { type: 'gainVP', amount: 1 } },
    { number: 5, description: 'Camera opportunity — the Lost World spread below you.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 6, description: 'A Pterodactyl swoops at you on the cliff face!', action: { type: 'battle', creatureId: 'pterodactyl' } },
    { number: 7, description: 'You find a cave halfway up the Pinnacle.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'Inside the cave: a Dimetrodon nest!', action: { type: 'battle', creatureId: 'dimetrodon' } },
    { number: 9, description: 'You collect rare mineral samples.', action: { type: 'gainVP', amount: 2 } },
    { number: 10, description: 'An event as the weather shifts.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'You film the panoramic view from near the summit.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 12, description: 'You discover a route to escape the Lost World!', action: { type: 'drawExperienceCard', count: 2 } },
    { number: 13, description: 'You plant a flag at the summit.', action: { type: 'gainVP', amount: 2 } },
    { number: 14, description: 'You descend with invaluable data. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true, isEscapeFrame: true },
  ],
}

const adventureJ: AdventureChart = {
  id: 'J',
  name: 'Arthropleura Den',
  landmarkId: 'landmark-j',
  totalFrames: 15,
  usefulTools: ['flashlight', 'machete'],
  experienceCardBonus: { flashlight: 1, machete: 1 },
  frames: [
    { number: 1, description: 'You push through dense undergrowth toward the den.', action: { type: 'nothing' } },
    { number: 2, description: 'Giant millipede tracks mark the trail.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You discover shed exoskeletons.', action: { type: 'gainVP', amount: 1 } },
    { number: 4, description: 'An Arthropleura lunges from the undergrowth!', action: { type: 'battle', creatureId: 'arthropleura' } },
    { number: 5, description: 'Camera opportunity — the creature in its natural den.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 6, description: 'You enter a network of burrows.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 7, description: 'A tunnel collapses! Retreat!', action: { type: 'moveBackward', frames: 2 } },
    { number: 8, description: 'You find a chamber full of eggs.', action: { type: 'gainVP', amount: 2 } },
    { number: 9, description: 'Another Arthropleura defends its young!', action: { type: 'battle', creatureId: 'arthropleura' } },
    { number: 10, description: 'You discover preserved plant matter in the burrow.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'You find an ancient tool left by a previous explorer.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 12, description: 'Camera opportunity — juvenile arthropleura feeding.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 13, description: 'You collect valuable specimens.', action: { type: 'gainVP', amount: 2 } },
    { number: 14, description: 'You carefully document the burrow system.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 15, description: 'You emerge with groundbreaking findings. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureK: AdventureChart = {
  id: 'K',
  name: 'Rocky Tract',
  landmarkId: 'rockyTract',
  totalFrames: 14,
  usefulTools: ['binoculars', 'rope', 'shovel'],
  experienceCardBonus: { binoculars: 1, rope: 1, shovel: 1 },
  frames: [
    { number: 1, description: 'Jagged rocks stretch in every direction.', action: { type: 'nothing' } },
    { number: 2, description: 'You carefully pick your way through the boulders.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You find dinosaur bones wedged between rocks.', action: { type: 'gainVP', amount: 1 } },
    { number: 4, description: 'Camera opportunity — a striking rock formation.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 5, description: 'An Ankylosaurus blocks your path!', action: { type: 'battle', creatureId: 'ankylosaurus' } },
    { number: 6, description: 'You discover a hidden valley behind the rocks.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 7, description: 'A rockfall forces you back.', action: { type: 'moveBackward', frames: 2 } },
    { number: 8, description: 'You unearth fossils of an unknown species.', action: { type: 'gainVP', amount: 2 } },
    { number: 9, description: 'You lose equipment scrambling over rocks.', action: { type: 'loseItem', itemType: 'tool' } },
    { number: 10, description: 'An event as you reach the heart of the tract.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'A Megalosaurus hunts in the rocky passes!', action: { type: 'battle', creatureId: 'megalosaurus' } },
    { number: 12, description: 'You photograph the fossilized remains.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 13, description: 'You excavate a complete skeleton.', action: { type: 'drawExperienceCard', count: 2 } },
    { number: 14, description: 'The rocky tract yields its secrets. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureL: AdventureChart = {
  id: 'L',
  name: 'Stegosaurus Meadow',
  landmarkId: 'landmark-l',
  totalFrames: 15,
  usefulTools: ['machete', 'specimenCage'],
  experienceCardBonus: { machete: 2, specimenCage: 1 },
  frames: [
    { number: 1, description: 'Tall grass sways in a warm breeze across the meadow.', action: { type: 'nothing' } },
    { number: 2, description: 'You spot Stegosaurus grazing in the distance.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You approach cautiously through the ferns.', action: { type: 'nothing' } },
    { number: 4, description: 'Camera opportunity — a Stegosaurus silhouette at sunset.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 5, description: 'A Stegosaurus charges to protect its young!', action: { type: 'battle', creatureId: 'stegosaurus' } },
    { number: 6, description: 'You find a watering hole with many species.', action: { type: 'gainVP', amount: 1 } },
    { number: 7, description: 'You collect plant samples.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 8, description: 'A sinkhole! You fall back.', action: { type: 'moveBackward', frames: 2 } },
    { number: 9, description: 'You discover Stegosaurus nests.', action: { type: 'gainVP', amount: 2 } },
    { number: 10, description: 'An Iguanodon wanders into view.', action: { type: 'battle', creatureId: 'iguanodon' } },
    { number: 11, description: 'An event card triggers.', action: { type: 'drawEventCard' } },
    { number: 12, description: 'You film the nesting behavior.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 13, description: 'You collect tail spike fragments.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 14, description: 'You document seasonal migration patterns.', action: { type: 'gainVP', amount: 2 } },
    { number: 15, description: 'Your meadow survey is complete. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureM: AdventureChart = {
  id: 'M',
  name: 'Tyrannosaurus Lair',
  landmarkId: 'landmark-m',
  totalFrames: 16,
  usefulTools: ['eggCrate', 'rifle'],
  experienceCardBonus: { eggCrate: 2, rifle: 1 },
  frames: [
    { number: 1, description: 'Massive claw marks scar the trees ahead.', action: { type: 'nothing' } },
    { number: 2, description: 'You find a half-eaten carcass. The T-Rex is near.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You set up a defensible camp.', action: { type: 'nothing' } },
    { number: 4, description: 'A thundering roar echoes through the jungle!', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 5, description: 'Camera opportunity — T-Rex footprints beside yours!', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 6, description: 'The Tyrannosaurus appears! Battle!', action: { type: 'battle', creatureId: 'tyrannosaurus' } },
    { number: 7, description: 'You discover the lair entrance.', action: { type: 'gainVP', amount: 2 } },
    { number: 8, description: 'Inside: intact T-Rex eggs!', action: { type: 'gainVP', amount: 3 } },
    { number: 9, description: 'The ground shakes. Danger!', action: { type: 'moveBackward', frames: 2 } },
    { number: 10, description: 'You find bones of previous explorers.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'A second T-Rex defends the nest!', action: { type: 'battle', creatureId: 'tyrannosaurus' } },
    { number: 12, description: 'Camera opportunity — filming the T-Rex up close!', action: { type: 'filming', vpAmount: 3 }, hasCamera: true },
    { number: 13, description: 'You collect invaluable tooth specimens.', action: { type: 'drawExperienceCard', count: 2 } },
    { number: 14, description: 'You survive the most dangerous lair on the plateau.', action: { type: 'gainVP', amount: 2 } },
    { number: 15, description: 'You carefully catalog every discovery.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 16, description: 'You escape the lair alive. Adventure complete!', action: { type: 'gainVP', amount: 4 }, isComplete: true },
  ],
}

const adventureN: AdventureChart = {
  id: 'N',
  name: 'Triceratops Hatchery',
  landmarkId: 'landmark-n',
  totalFrames: 15,
  usefulTools: ['eggCrate', 'lariat'],
  experienceCardBonus: { eggCrate: 2, lariat: 1 },
  frames: [
    { number: 1, description: 'You find a sheltered glade filled with nesting mounds.', action: { type: 'nothing' } },
    { number: 2, description: 'Apatosaurus mothers tend their young nearby.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'You observe the nesting behavior from cover.', action: { type: 'nothing' } },
    { number: 4, description: 'Camera opportunity — hatchlings emerging from eggs!', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 5, description: 'You collect shell fragments.', action: { type: 'gainVP', amount: 1 } },
    { number: 6, description: 'An Apatosaurus charges to defend its nest!', action: { type: 'battle', creatureId: 'apatosaurus' } },
    { number: 7, description: 'You discover a clutch of perfectly preserved eggs.', action: { type: 'gainVP', amount: 2 } },
    { number: 8, description: 'You collect egg specimens.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 9, description: 'A stampede! You must flee!', action: { type: 'exit' }, isExit: true },
    { number: 10, description: 'You find a quiet observation spot.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 11, description: 'An event triggers as a predator approaches.', action: { type: 'drawEventCard' } },
    { number: 12, description: 'A Megalosaurus raids the nests!', action: { type: 'battle', creatureId: 'megalosaurus' } },
    { number: 13, description: 'You film the aftermath of the raid.', action: { type: 'filming', vpAmount: 1 }, hasCamera: true },
    { number: 14, description: 'You document the entire hatchery ecosystem.', action: { type: 'gainVP', amount: 2 } },
    { number: 15, description: 'Your hatchery research is complete. Adventure complete!', action: { type: 'gainVP', amount: 3 }, isComplete: true },
  ],
}

const adventureO: AdventureChart = {
  id: 'O',
  name: 'Megalosaurus Canyon',
  landmarkId: 'landmark-extra',
  totalFrames: 16,
  usefulTools: ['rope', 'machete', 'rifle'],
  experienceCardBonus: { rope: 1, machete: 1, rifle: 1 },
  frames: [
    { number: 1, description: 'The canyon walls tower on either side.', action: { type: 'nothing' } },
    { number: 2, description: 'You find claw marks scoring the canyon walls.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 3, description: 'Deep growls echo through the canyon.', action: { type: 'nothing' } },
    { number: 4, description: 'A Megalosaurus emerges from a side cave!', action: { type: 'battle', creatureId: 'megalosaurus' } },
    { number: 5, description: 'Camera opportunity — the canyon at golden hour.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 6, description: 'You find the bones of a massive dinosaur.', action: { type: 'gainVP', amount: 2 } },
    { number: 7, description: 'A rock fall blocks the path!', action: { type: 'moveBackward', frames: 3 } },
    { number: 8, description: 'You discover a hidden side canyon.', action: { type: 'drawExperienceCard', count: 1 } },
    { number: 9, description: 'Valuable geological samples abound.', action: { type: 'gainVP', amount: 1 } },
    { number: 10, description: 'An event card as the canyon narrows.', action: { type: 'drawEventCard' } },
    { number: 11, description: 'Another Megalosaurus attacks from ambush!', action: { type: 'battle', creatureId: 'megalosaurus' } },
    { number: 12, description: 'You film the predator hunting.', action: { type: 'filming', vpAmount: 2 }, hasCamera: true },
    { number: 13, description: 'You find a complete Megalosaurus skeleton.', action: { type: 'drawExperienceCard', count: 2 } },
    { number: 14, description: 'You lose a tool climbing a steep section.', action: { type: 'loseItem', itemType: 'tool' } },
    { number: 15, description: 'The far end of the canyon opens to a vista.', action: { type: 'gainVP', amount: 2 } },
    { number: 16, description: 'You have conquered the canyon. Adventure complete!', action: { type: 'gainVP', amount: 4 }, isComplete: true },
  ],
}

// --- Exports ---

export const ADVENTURES: Record<string, AdventureChart> = {
  A: adventureA,
  B: adventureB,
  C: adventureC,
  D: adventureD,
  E: adventureE,
  F: adventureF,
  G: adventureG,
  H: adventureH,
  I: adventureI,
  J: adventureJ,
  K: adventureK,
  L: adventureL,
  M: adventureM,
  N: adventureN,
  O: adventureO,
}

/** Adventures that can be repeated when attempting to escape the Lost World. */
export const REPEATABLE_ESCAPE_ADVENTURES = new Set(['F', 'D', 'I'])

/**
 * Look up an adventure chart by its ID (A-O).
 * Throws if not found.
 */
export function getAdventure(id: string): AdventureChart {
  const adventure = ADVENTURES[id]
  if (!adventure) {
    throw new Error(`Unknown adventure ID: ${id}`)
  }
  return adventure
}
