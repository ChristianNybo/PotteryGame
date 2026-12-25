import type { CastWall, MouldProblem } from '../clay/casting';
import type { Risk } from '../clay/drying';
import type { Evenness } from '../clay/measure';
import type { PriceReason } from '../economy/prices';
import type { Coat, Outlook } from '../glaze/layers';
import type { KilnWarning, Mood } from '../kiln/heat';
import type { CastRefusal, Refusal } from '../state/gameStore';
import type { VenueId } from '../economy/market';
import type { ClaySize, DryingMethod, GlazeId, ItemId, KilnId, Program, ShapeName, Technique, Tool, Weakness } from '../types';

const cm = (value: number, digits = 1) => `${value.toFixed(digits)} cm`;
const mm = (value: number) => `${Math.round(value * 10)} mm`;
const coins = (amount: number) => (amount === 1 ? '1 coin' : `${amount} coins`);
const nights = (count: number) => (count === 1 ? '1 night' : `${count} nights`);
/** One cubic centimetre of clay weighs about two grams. */
const kilos = (volume: number) => `${((volume * 2) / 1000).toFixed(1)} kg`;

const tools: Record<Tool, string> = { shape: 'Shape', smooth: 'Smooth', pinch: 'Pinch', out: 'Push out', press: 'Press in' };
const techniques: Record<Technique, string> = { wheel: 'On the wheel', hand: 'By hand' };
const handHints: Record<Tool, string> = {
  shape: '',
  pinch: 'Hold a finger on the wall to pinch it thinner and higher. Drag beside the pot to turn it.',
  out: 'Hold a finger on the wall to push that side out.',
  press: 'Hold a finger on the wall to press that side in.',
  smooth: 'Rub the wall to even out dents and thickness.',
};
const sizes: Record<ClaySize, { name: string; about: string }> = {
  small: { name: 'Small', about: 'Cups and small bowls' },
  medium: { name: 'Medium', about: 'Bowls and vases' },
  large: { name: 'Large', about: 'Tall vases and wide dishes' },
};
const warnings: Record<Weakness, string> = {
  thin: 'The wall is getting too thin',
  lean: 'The wall is leaning too far',
};
const collapses: Record<Weakness, string> = {
  thin: 'The wall got too thin to stand. Leave thin places alone, or smooth them, when the warning shows.',
  lean: 'The wall leaned out too far with heavy clay above it. Thin the top first, or widen it more gently.',
};
const evenness: Record<Evenness, string> = { even: 'Even walls', fair: 'Fairly even walls', uneven: 'Uneven walls' };
const shapes: Record<ShapeName, string> = {
  plate: 'Plate',
  bowl: 'Bowl',
  cup: 'Cup',
  pot: 'Pot',
  vase: 'Vase',
  bottle: 'Bottle',
};
const methods: Record<DryingMethod, string> = { covered: 'Covered', shelf: 'Open shelf', warm: 'By the kiln' };
const risks: Record<Risk, string> = { safe: 'Safe', risky: 'May crack', likely: 'Likely to crack' };
const glazes: Record<GlazeId, string> = {
  snow: 'Snow',
  celadon: 'Celadon',
  cobalt: 'Cobalt',
  tenmoku: 'Tenmoku',
  honey: 'Honey',
  turquoise: 'Turquoise',
  copper: 'Copper red',
};
const coats: Record<Coat, string> = { thin: 'Thin layer', good: 'Good layer', thick: 'Thick layer, will run' };
const outlooks: Record<Outlook, string> = {
  bare: 'Drag down to dip the rim into the glaze, and hold it there. Drag sideways to tilt.',
  painted: 'Painted, and ready for the kiln. Dip it as well for a full coat.',
  'covers-foot': 'Glaze on the foot will stick to the kiln shelf. Wipe the foot.',
  sticks: 'The glaze is too thick near the foot. It will run down and stick.',
  'may-stick': 'The glaze will run, and may reach the foot and stick.',
  runs: 'The glaze will run a little, but should stay clear of the foot.',
  patchy: 'The layer is thin. It will come out pale and patchy.',
  good: 'Looks good. Ready for the kiln.',
};
const reasons: Record<PriceReason, string> = {
  size: 'Size',
  unglazed: 'No glaze',
  even: 'Even walls',
  uneven: 'Uneven walls',
  copy: 'A copy',
  seam: 'Seam from the mould',
  handbuilt: 'Built by hand',
  light: 'Light',
  heavy: 'Heavy',
  colours: 'Several colours',
  painted: 'Painted',
  runs: 'Lively runs',
  patchy: 'Patchy glaze',
  scorched: 'Scorched side',
  dull: 'Dull glaze',
  stuck: 'Broken foot',
  kissed: 'Scar from a neighbour',
  wantedShape: 'Wanted shape',
  wantedGlaze: 'Wanted glaze',
  repeat: 'Sold often lately',
  venue: 'Better place to sell',
};
const pots = (count: number) => (count === 1 ? '1 pot' : `${count} pots`);
const programs: Record<Program, { name: string; heat: string }> = {
  bisque: { name: 'Bisque firing', heat: '1000 °C · dry clay' },
  glaze: { name: 'Glaze firing', heat: '1220 °C · glazed pots' },
};
const moods: Record<Mood, string> = { cool: 'Cool', even: 'Warm', hot: 'Hot' };
const kilnWarnings: Record<KilnWarning, string> = {
  damp: 'Still damp. It will probably burst.',
  kiss: 'Touches a neighbour. Melted glaze will glue them together.',
  stick: 'Glaze may run down and stick to the shelf here.',
  scorch: 'Too close to the elements. That side will be scorched.',
  cool: 'Too cool here. The glaze may stay dull.',
};
const refusals: Record<Refusal, string> = {
  unfit: 'This pot is not ready to be fired.',
  program: 'Bisque and glaze need different firings. This pot has to wait for the next one.',
  money: 'You cannot afford to fire one more.',
  room: 'No room on this shelf. Move the others, or use another shelf.',
  height: 'Too tall. The lid would not close.',
};

const plurals: Record<ShapeName, string> = { plate: 'plates', bowl: 'bowls', cup: 'cups', pot: 'pots', vase: 'vases', bottle: 'bottles' };
const wanted = (shape: ShapeName, glaze: GlazeId) => `${plurals[shape]} and ${glazes[glaze].toLowerCase()} glaze`;
const venues: Record<VenueId, string> = { stall: 'Market stall', shop: 'Craft shop', online: 'Online shop', gallery: 'Gallery' };
const items: Record<ItemId, { name: string; about: string }> = {
  brush: { name: 'Brushes', about: 'Paint glaze on by hand, on a turntable.' },
  turquoise: { name: 'Turquoise glaze', about: 'A bright glaze that runs a little.' },
  shelf: { name: 'Longer shelf', about: 'Room for 16 pots.' },
  copper: { name: 'Copper red glaze', about: 'Deep red, and quick to run.' },
  casting: { name: 'Casting table', about: 'Make plaster moulds of your own pots, and cast copies of them.' },
  smallKiln: { name: 'Small kiln', about: 'Your own, for 4 coins a night however full it is. Replaces the shared kiln.' },
  bigShelf: { name: 'Shelf along the wall', about: 'Room for 20 pots.' },
  largeKiln: { name: 'Large kiln', about: 'The most room, for 9 coins a night. With two kilns you can do both firings at once.' },
};
const kilnNames: Record<KilnId, string> = { shared: 'Shared kiln', smallKiln: 'Small kiln', largeKiln: 'Large kiln' };

/** All text in the game. */
export const strings = {
  close: 'Close',
  tools,
  cutaway: 'Cutaway',
  keep: 'Keep',
  shelfFull: 'Shelf full',
  newClay: 'New clay',
  clay: 'Clay',
  newClayNote: 'This replaces the pot you are working on. Its clay goes back in the bag.',
  sizes,
  weight: kilos,
  clayLeft: (volume: number) => `${kilos(volume)} left in the bag`,
  buyClay: (volume: number, price: number) => `Buy ${kilos(volume)} for ${coins(price)}`,
  noClay: 'You are out of clay. Buy more, or recycle an unfired pot.',
  hint: 'Drag the clay up to pull it higher, or sideways to widen or narrow it. Drag beside it to tilt the view.',
  smoothHint: 'Hold and move slowly along the wall to even it out.',
  size: (height: number, width: number) => `${cm(height)} tall · ${cm(width)} wide`,
  wall: (thinnest: number) => `Thinnest wall ${mm(thinnest)}`,
  evenness,
  legend: { thin: 'Thin', even: 'Even', thick: 'Thick' },
  warnings,
  collapsed: 'The pot collapsed',
  collapses,
  startAgain: 'Start again',
  day: (day: number) => `Day ${day}`,
  coins,
  shelf: (count: number, space: number) => `Shelf ${count}/${space}`,
  backTo: { wheel: 'Wheel', hand: 'Table' } satisfies Record<Technique, string>,
  endDay: 'End day',
  backToShelf: 'Shelf',
  kilnNames,
  shop: 'Shop',
  items,
  buy: (name: string, price: number) => `Buy ${name} for ${coins(price)}`,
  buyFirst: (name: string) => `Needs: ${name}`,
  ownsAll: 'You own everything there is, for now.',
  venues,
  nextVenue: (name: string, now: number, goal: number) => `Reputation ${now} of ${goal} for: ${name}`,
  venueTomorrow: (name: string) => `Opens tomorrow: ${name}`,
  bestVenue: 'Your pots are shown in the finest place in town.',
  newVenue: (name: string, bonus: number) => `Your pots have a good name. New place to sell: ${name}, ${Math.round(bonus * 100)}% better paid.`,
  demand: (shape: ShapeName, glaze: GlazeId, days: number) => `Wanted: ${wanted(shape, glaze)} (${days === 1 ? 'last day' : `${days} days`})`,
  newDemand: (shape: ShapeName, glaze: GlazeId) => `Customers now ask for ${wanted(shape, glaze)}.`,
  backupNote: 'The game is saved on this device only. Keep a backup file to be safe.',
  saveBackup: 'Save backup',
  openBackup: 'Open backup',
  unreadableBackup: 'That file is not a backup of this game.',
  replaceGame: (day: number, money: number) => `Replace this game with the one from day ${day}, with ${coins(money)}?`,
  replace: 'Replace',
  glazing: { dip: 'Dip', brush: 'Brush' },
  brushes: { fine: 'Fine', broad: 'Broad' },
  spin: 'Spin',
  undo: 'Undo',
  brushHint: 'Paint on the pot. Drag beside it to turn it, or let it spin.',
  mostPaint: 'There is no room for more paint. Undo a stroke, or wash it off.',
  kilnTonight: (program: Program | null, load: number, cost: number) =>
    `${program ? programs[program].name : 'Both firings'} · ${pots(load)} · ${cost === 0 ? 'free' : coins(cost)}`,
  kilnEmpty: 'Load the kiln',
  kilnSummary: (load: number, cost: number, problems: number) =>
    load === 0
      ? 'The kiln is empty'
      : `${pots(load)} · ${cost === 0 ? 'free' : coins(cost)}${problems > 0 ? ` · ${problems} at risk` : ''}`,
  programs,
  moods,
  kilnWarnings,
  refusals,
  wholeKiln: 'All',
  level: (number: number) => `Level ${number}`,
  addShelf: '+ Shelf',
  removeShelf: 'Remove this shelf',
  posts: (height: number) => `Shelf above: ${height} cm posts`,
  shorterPosts: 'Shorter posts',
  longerPosts: 'Longer posts',
  waiting: 'Tap a pot to place it',
  noneWaiting: {
    bisque: 'No more dry pots are waiting for a bisque firing.',
    glaze: 'No more glazed pots are waiting for a glaze firing.',
  } satisfies Record<Program, string>,
  wholeKilnHint: 'The middle gets hottest. Fill the bottom loosely and the middle tightly.',
  crowded: 'Tightly packed, so this level gets less heat.',
  goodPlace: 'A good place. Drag the pot to move it.',
  takeOut: 'Take out',
  emptyShelf: 'Pots that you keep will stand here.',
  chooseHint: 'Tap a pot to see what it needs.',
  shapes,
  stages: {
    wet: 'Wet',
    leather: 'Leather-hard',
    dry: 'Bone dry',
    bisque: 'Fired once',
    glazed: 'Glazed, not fired',
    finished: 'Finished',
    cracked: 'Cracked',
  },
  dryingTitle: 'How should it dry?',
  methods,
  nights,
  risks,
  crackAdvice: 'Thin and thick places shrink at different speeds. Slower drying is safer.',
  crackedNote: 'The wall cracked where thin clay meets thick. It can only be recycled.',
  putInKiln: 'Put in the kiln',
  seeInKiln: 'See it in the kiln',
  dampWarning: 'Still damp inside, so it will probably burst if you fire it tonight.',
  glaze: 'Glaze',
  changeGlaze: 'Change glaze',
  glazes,
  coats,
  covered: (share: number) => `${Math.round(share * 100)}% covered`,
  outlooks,
  wipeFoot: 'Wipe foot',
  washOff: 'Wash off',
  done: 'Done',
  mostDips: 'It cannot hold more glaze. Wash it off to start over.',
  reasons,
  techniques,
  handHints,
  thickness: 'Thickness',
  makeMould: (parts: 1 | 2, price: number) => `Make a ${parts === 1 ? 'mould' : 'two-part mould'} · ${coins(price)}`,
  mouldProblems: {
    soft: 'Too soft to make a mould of. Let it dry one night first.',
    narrow: 'The neck is too narrow to pour slip through, so it cannot be cast.',
  } satisfies Record<MouldProblem, string>,
  tooManyMoulds: 'There is no room for more moulds.',
  moulds: 'Cast copies',
  mouldLeft: (left: number, soaked: number, most: number) => `${left} left · ${soaked}/${most} today`,
  pourHint: 'Hold a finger on the screen to fill the mould with slip.',
  castWalls: {
    tears: 'too thin, it would tear',
    thin: 'thin',
    good: 'good',
    thick: 'thick and heavy',
  } satisfies Record<CastWall, string>,
  castWall: (thickness: number, verdict: string) => `Wall ${mm(thickness)}: ${verdict}`,
  pourOut: 'Pour out the rest',
  openMould: 'Open the mould',
  castDone: (weight: number) => `A new copy is on the shelf. It took ${kilos(weight)} of clay.`,
  castTorn: 'It tore, because the wall was too thin. Leave the slip in longer. The clay can be used again.',
  castAgain: 'Cast another',
  mouldWorn: 'This mould is worn out.',
  castRefusals: {
    mould: 'Choose a pot on the shelf and make a mould of it.',
    shelf: 'The shelf is full.',
    soaked: 'The plaster is soaked. It will be dry tomorrow.',
    clay: 'Not enough clay in the bag to fill this mould.',
  } satisfies Record<CastRefusal, string>,
  discardMould: 'Throw mould away',
  discardMouldQuestion: 'Throw this mould away? The pot it was made from is not affected.',
  sell: (price: number) => `Sell for ${coins(price)}`,
  reshape: 'Reshape',
  recycle: 'Recycle',
  throwAway: 'Throw away',
  recycleQuestion: 'Turn this pot back into clay?',
  throwAwayQuestion: 'Fired clay cannot be used again. Throw it away?',
  cancel: 'Cancel',
  kilnOpened: (left: number) => (left > 1 ? `From the kiln · ${left - 1} more` : 'From the kiln'),
  results: {
    burst: { title: 'It burst', text: 'There was still water in the clay, and it turned to steam. Wait until a pot is bone dry.' },
    bisque: { title: 'Fired once', text: 'Hard and porous, and ready for glaze.' },
    stuck: { title: 'It stuck to the shelf', text: 'Glaze reached the foot and broke it off. Dip less deep, hold it shorter, or wipe the foot.' },
    kissed: { title: 'Stuck to its neighbour', text: 'Melted glaze glued two pots together. Leave a small gap between glazed pots.' },
    scorched: { title: 'Scorched on one side', text: 'It stood too close to the elements, which burned and blistered the glaze. Move it inwards.' },
    dull: { title: 'Dull and chalky', text: 'The glaze never got hot enough. Leave more room on the coolest shelves.' },
    patchy: { title: 'Pale and patchy', text: 'The layer was too thin. Hold the pot in the glaze a little longer.' },
    runs: { title: 'Lively runs', text: 'The glaze ran and stopped in time. Customers like that.' },
    good: { title: 'A clean firing', text: 'The glaze melted just as it should.' },
  },
  next: 'Next',
  toShelf: 'To the shelf',
  morning: (day: number) => `Morning of day ${day}`,
  crackedNews: (name: string, method: DryingMethod, how: Evenness) =>
    `${name} cracked. ${evenness[how]} dried too fast (${methods[method].toLowerCase()}).`,
  driedNews: (name: string) => `${name} is bone dry and ready to fire.`,
  foundClay: 'You had no clay and no money, so you dug up some clay by the river.',
  goodMorning: 'To work',
};
