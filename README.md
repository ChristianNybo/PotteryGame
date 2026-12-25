# Pottery Game

> *Working title.*

A cosy 3D pottery studio in the browser. Shape clay by hand, on the wheel or in moulds, dry it, fire it, glaze it and sell it. The money buys better tools, kilns and in the end helpers, so that a one-person studio grows into a small pottery business.

**Core loop:** shape → dry → bisque fire → glaze → glaze fire → sell → buy equipment.

**Status:** [Milestones 1 to 3](#roadmap) are built. Hand building starts with pinching, and coils and slabs may follow. Of Milestone 4, slip casting is built, and customer orders are what is left.

## Getting Started

Requires Node.js 22 or newer.

```bash
npm install
npm run dev           # play on this computer
npm run dev:phone     # also reachable from a phone on the same Wi-Fi: open the "Network" address it prints
npm test              # unit tests
npm run build         # type-check and production build
npm run build:single  # the whole game as one file: dist-single/index.html
```

Every push to `main` is tested and deployed to GitHub Pages. This needs *Settings → Pages → Source: GitHub Actions* to be chosen once.

### Manual test checklist

**Wheel (phone upright, then sideways)**
- [ ] Dragging up pulls the wall higher, and dragging sideways widens or narrows it. Both also work a finger's width beside the pot, so the finger does not hide the clay.
- [ ] Dragging up and down away from the clay tilts the view, from level with the wheel to well above the rim. It never changes the pot.
- [ ] Shaping feels smooth, and the camera stands still while the clay is touched.
- [ ] Dragging down makes the wall lower and thicker, which rescues a pot that has started to wobble.
- [ ] *Smooth* evens out bumps and thickness.
- [ ] A thin wall turns red and wobbles well before the pot collapses, and the message explains why it did.
- [ ] *Cutaway* shows thin places in orange and thick ones in blue, also while shaping.
- [ ] No button is cut off by the notch, address bar or home bar.

**Drying and firing**
- [ ] A pot on the shelf offers three ways to dry, each with the number of nights and the risk. An uneven pot is riskier than an even one.
- [ ] Clay gets lighter as it dries, and a covered pot stands under plastic. A cracked pot shows the crack, and the morning message says why.
- [ ] Only pots that are no longer wet can be fired, with a warning if they are still damp.
- [ ] The cheapest piece in the kiln is free, and the rest is paid when the day ends.
- [ ] Bisque and glaze are never fired together. Changing the program takes out the pieces that do not belong.
- [ ] Pieces slide along each other, the wall and the posts, and never overlap.
- [ ] Shelves can be added, raised, lowered and removed. Posts are never shorter than the tallest pot, and the lid always closes.
- [ ] Glazed pots get a warning sign when they touch, stand too close to the elements, or stand too cool. The kiln keeps every promise.
- [ ] *End day* opens the kiln piece by piece. Colours change from chalky to fired, and the text explains the result.

**Glazing**
- [ ] Dragging down lowers the pot into the glaze, dragging sideways tilts it, and letting go lifts it out.
- [ ] A longer dip gives a thicker layer. Overlapping dips give a third colour after firing.
- [ ] The text warns before glaze reaches the foot, and the kiln keeps that promise. *Wipe foot* and *Wash off* work.

**Brushing**
- [ ] A finger on the pot paints, and a drag beside it turns the pot. With *Spin* on, a finger held still paints an even band.
- [ ] *Undo* takes back one stroke. Paint is pale before the glaze firing and gets its colour in the kiln.

**Shop and customers**
- [ ] Each item can be bought once, and the money goes down by its price.
- [ ] The first own kiln replaces the shared one. With two, bisque and glaze can be fired on the same night.
- [ ] The wanted shape and glaze raise the price and change every five days. Selling the same design again lowers it for a while.
- [ ] A backup file can be saved and opened again, after a question.

**Money and clay**
- [ ] The price shows what raised and lowered it, and *Sell* pays exactly that.
- [ ] Clay is used up by new lumps, comes back from recycled pots, and can be bought. With no clay and no money, some is found the next morning.

**Shelf**
- [ ] *Keep* moves the pot to the shelf and puts a new lump of the same size on the wheel.
- [ ] Tapping a pot shows its size. *Reshape* swaps it with the pot on the wheel, and *Recycle* asks first.
- [ ] Closing and reopening the game brings back the day, the money, the shelf and the pot on the wheel.

## Agreed Decisions

| Topic | Decision |
| --- | --- |
| **Focus** | Craft first. Management takes over gradually as the studio grows. |
| **Time** | In-game days. Nothing ever waits on a real clock, and nothing happens while the game is closed. |
| **Failure** | Pieces can crack, collapse or be spoiled in the kiln. There is always a visible cause that could have been avoided. |
| **Platform** | Phone first, in portrait and landscape. PC with a mouse is supported too. |
| **Look** | A simple, cosy studio with fairly realistic clay and glazes, since the glazes are the reward. |
| **Language** | English only. |
| **Audience** | Not aimed at children, so there is no speech, parent menu or simplified text. |
| **Data** | Everything is saved on the device. No accounts, server or tracking. |

## Shaping

All three methods make the same kind of object, a `Piece`. Drying, firing, glazing and selling therefore work the same way for all of them.

### Wheel
- The clay spins, and one finger shapes it. Dragging up pulls the wall higher, and dragging sideways widens or narrows it around the finger.
- **The amount of clay is constant.** A taller or wider pot gets thinner walls, so a bigger pot needs more clay.
- Walls that are too thin or lean out too far start to wobble. The wobble is the warning, and carrying on makes the pot collapse. Collapsed clay can be used again.
- A **cutaway view** shows the thickness of the wall, with uneven places highlighted.
- Later: trimming the foot once the clay is leather-hard, and adding handles and spouts.

### Hand building
- **Pinching** starts from a ball that is already opened. Hold a finger on the wall to pinch it thinner and higher, push that side out or press it in, and smooth it afterwards. The pot stands on a board that can be turned, by hand or by itself.
- The *Thickness* view colours the whole pot, since every side can be different.
- It needs no equipment. Later: coils and slabs.
- Allows shapes that are not round. Pieces are slightly irregular, which some customers pay extra for.
- Uneven walls are common, so these pieces need slower drying.

### Slip casting
- Pour liquid clay into a mould, wait, pour out the rest and open the mould. A longer wait gives a thicker wall. The wait is a short interaction, not a real timer.
- **Moulds are made from the player's own pieces.** Throw a good pot, make a mould of it, and cast copies.
- Walls are even, so castings dry safely. Copies sell for less than originals.
- A pot that only gets wider upwards needs a mould in one piece. All other shapes need two halves, which cost more and leave a seam that lowers the price.
- A mould lasts for 20 castings, and can be used three times a day before the plaster has to dry overnight.
- The pot must be at least leather-hard, and its neck wide enough for the slip to run in and out. Copies cannot be copied again, and add little to the reputation.

## Drying

Clay goes from **wet** to **leather-hard** to **bone dry**. Trimming and handles need leather-hard clay, and firing needs bone-dry clay.

The player chooses how each piece dries:

| Method | Speed | Risk |
| --- | --- | --- |
| Covered with plastic | Slow | Very low |
| Open shelf | Medium | Low for even walls, noticeable for uneven ones |
| Warm spot by the kiln | Fast | High, unless the walls are thin and even |

**Cracks come from drying speed and uneven thickness together.** Thin parts dry and shrink before thick ones, and the difference pulls the clay apart. An even pot can be dried fairly quickly, while an uneven one needs patience. The crack appears where the thickness changes most.

The risk is shown before the day ends, as *safe*, *risky* or *likely to crack*, and the cutaway view shows why. A cracked piece that has not been fired can be recycled into clay.

## Firing

- **Bisque firing** hardens the dry clay so that it can be glazed. **Glaze firing** melts the glaze.
- A kiln fires overnight, costs money and has limited room. Filling it well is part of the game.
- A kiln has one **program** a night: bisque or glaze. The shared kiln is used until the player buys one. A player who owns two kilns can run both on the same night. More programs, with other temperatures and speeds, can follow.
- The player **loads the kiln by hand**: places each piece, and sets shelves on posts. Three posts carry each shelf and always stand above each other.

| When loading | What happens |
|---|---|
| Unfired or unglazed pieces touch | Nothing, so a bisque firing can be packed tightly |
| Glazed walls are closer than 5 mm | The glaze melts together and leaves a scar on both |
| Glaze is closer than 3 cm to the elements | That side turns brown and blisters, and glaze runs farther there |
| Middle of the kiln | Hottest, so glaze runs more |
| Bottom and top | Cooler. A crowded shelf there can leave the glaze dull |
| Damp clay | Bursts |

- Opening the kiln the next morning is the big moment of the day. Glazes look dull and chalky before firing, and get their real colour in the fire.

| Problem | Cause | How to avoid it |
| --- | --- | --- |
| Piece bursts | Fired before it was bone dry | Wait another day |
| Piece sticks to the shelf | Too much glaze near the foot | Shorter dip, or wipe the foot |
| Glaze runs | Thick glaze, or a runny one | Thinner layer |
| Pale, patchy glaze | Layer too thin | Longer dip, or another coat |

A glaze that runs without reaching the shelf can look beautiful. Happy accidents should be possible.

## Glazing

- **Dipping:** hold the pot upside down and lower it into the bucket, which sets the depth, angle and time. Quick and even. A second dip that overlaps the first gives a third colour.
- **Brushing:** paint directly on the turning piece. Slow and detailed, for patterns and higher prices.
- Both can be combined, such as a dipped base with a brushed band.
- Test tiles show how a glaze or a combination looks after firing.

## Days

A day has no clock and no energy meter. The player works at their own pace and then presses **End day**. During the night clay dries, kilns fire and orders arrive.

What limits a day is **clay, shelf space and kiln room**. These are also the things that equipment improves.

## Economy

- **Price** depends on size, evenness, shape, glaze, method and current demand. The sale shows what raised or lowered it, so the player learns from it.
- **Selling the same design again and again** lowers its price for a while. New designs keep the business healthy.
- **Reputation** grows with good pieces, and damaged ones hurt it. It opens better places to sell, which pay more: market stall → craft shop → online shop → gallery.
- **Orders** ask for something specific, such as four similar blue mugs in six days.
- **No dead ends.** Unfired clay can always be recycled for free, and there is always a cheap way to get a few pieces fired.

### Growth

| Stage | Equipment | How it plays |
| --- | --- | --- |
| **1. Kitchen table** | Second-hand wheel, one shelf, pays per piece at a shared kiln | Every piece is made by hand |
| **2. Own studio** | Small kiln, more shelves, brushes, more glazes, hand-building tools | Planning kiln loads |
| **3. Small production** | Moulds, casting bench, larger kiln, drying cabinet | Designing pieces and casting copies |
| **4. Pottery business** | Helpers, glazing line, several kilns, better places to sell | Setting up the work, and making originals |

### Automation

The principle is that **the player designs and the studio reproduces**.

- Helpers and machines take over jobs the player already knows: casting, dipping, moving pieces to dry, loading kilns and selling.
- Work is set up as a recipe: *this mould, this drying, this glaze, this many a day*.
- Helpers are paid daily and are reliable, but never make outstanding pieces.
- Originals made by the player stay the most valuable, so the craft matters until the end.

## Technical Stack

The same as [LearningApp](https://github.com/ChristianNybo/LearningApp): React, TypeScript, Three.js through `@react-three/fiber` and `@react-three/drei`, Zustand, Tailwind CSS, Vite and Vitest. It can be installed and played offline, and is deployed to GitHub Pages.

### Architecture

```text
src/
├── scene/       # 3D studio: wheel, shelves, kiln, camera, pot meshes, touch input
├── components/  # Buttons, panels and shop on top of the 3D view
├── clay/        # Shape of a piece: pulling, volume, thickness, collapse, drying
├── glaze/       # Glaze catalogue, layers, how they look before and after firing
├── economy/     # Prices, demand, orders, equipment catalogue
├── services/    # Sound effects, backup files
├── state/       # Store, end of day, saving and loading
├── i18n/        # All text in one place, English only for now
├── types/
├── App.tsx
└── main.tsx
```

`clay/`, `glaze/` and `economy/` are plain functions without React or Three.js, so the rules can be tested on their own. Anything random takes its random source as an argument, so that tests are repeatable.

### Data model (starting point)

```ts
export type DryingMethod = 'covered' | 'shelf' | 'warm';

/**
 * A stack of rings, from the foot to the rim. Each ring keeps its clay, so a ring that gets taller or
 * wider gets a thinner wall. The thickness follows from the other three.
 */
export interface Clay {
  radius: number[];
  height: number[];
  volume: number[];
  /** Clay in the floor of the pot. */
  floor: number;
  /** Only for hand-built pots: how far out each side is, and its share of the clay, on a grid of 14 × 32 places. */
  sides?: { out: number[]; share: number[] };
}

/** One dip, with the pot held upside down. The depth is measured from the rim. */
export interface Dip {
  glaze: GlazeId;
  depth: number;
  angle: number;
  seconds: number;
}

export interface Piece {
  id: number;
  clay: Clay;
  stage: 'raw' | 'bisque' | 'finished';
  /** 1 is freshly thrown and 0 is bone dry. */
  moisture: number;
  drying: DryingMethod;
  dips: Dip[];
  /** Brush strokes on top of the dips. */
  strokes: Stroke[];
  isFootWiped: boolean;
  /** How hot this place in the kiln was. More heat makes glaze run farther, and too little leaves it dull. */
  heat: number;
  /** The side that stood too close to the elements. */
  scorch: Scorch | null;
  damage: Damage | null;
  /** Level and position in the kiln, while it waits for tonight's firing. */
  place: Place | null;
}
```

- Glaze is saved as dips, and later strokes, instead of images, because browser storage is small. The graphics card draws the glaze straight from them, so its edge is always sharp.
- Saves have a version number from the start, and damaged entries are skipped instead of losing the whole save.

### Phone requirements
- Designed for a width of 360–390 px first. Buttons are at least 44 px and within reach of the thumb.
- Shaping works with one finger. The finger must not hide what it shapes, so touching just beside the pot works as well. A drag that starts farther away tilts the view.
- Full screen height with `100dvh`, safe areas for notches, and no accidental scrolling, zooming or text selection.
- The pot mesh must update smoothly while shaping on a mid-range phone. Pixel density is capped, and heavy shadows are avoided.

## Roadmap

One milestone at a time, and each one is playable.

| Milestone | Contents | Done when |
| --- | --- | --- |
| **1. The wheel** | Shaping with constant clay, wobble and collapse, cutaway view, a shelf to keep pots on, phone layout | Shaping a pot on a real phone is fun without any goal |
| **2. The full loop** | Days, drying and cracks, shared kiln, loading the kiln, bisque and glaze firing, dipping with a few glazes, simple selling, saving | A pot can go from clay to sold, and every failure is understandable |
| **3. The studio** | Shop, own kilns, more shelves, brushing, hand building, demand and reputation, backup file | There is always a next thing worth saving up for |
| **4. Casting** | Moulds from own pieces, casting, copies and wear, orders | Designing a piece for casting is a real choice |
| **5. The business** | Helpers, recipes, automation, more places to sell | The studio runs by itself, and making originals still pays off |

**The wheel is the biggest risk**, so it is built and tested on a phone before anything else. If it does not feel good, it is changed before the economy is built on top of it.

## Ideas for Later

- Trimming, handles, spouts and lids
- Mixing your own glazes
- Different clays, such as stoneware and porcelain
- Special firings, such as raku and wood firing
- Decorating the studio with your own pieces
- A photo mode for finished pieces
