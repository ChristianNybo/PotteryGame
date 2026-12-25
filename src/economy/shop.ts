import { GLAZES, type GlazeId, type ItemId } from '../types';

interface Item {
  price: number;
  /** Has to be bought first. */
  after?: ItemId;
}

/** Everything that can be bought once, in the order it is offered. */
export const SHOP: Record<ItemId, Item> = {
  brush: { price: 40 },
  turquoise: { price: 45 },
  shelf: { price: 80 },
  copper: { price: 90 },
  casting: { price: 150 },
  smallKiln: { price: 220 },
  bigShelf: { price: 260, after: 'shelf' },
  largeKiln: { price: 600 },
};

const FOR_SALE: GlazeId[] = ['turquoise', 'copper'];
export const glazesOf = (owned: ItemId[]) => GLAZES.filter((glaze) => !FOR_SALE.includes(glaze) || owned.includes(glaze as ItemId));
export const shelfSpace = (owned: ItemId[]) => (owned.includes('bigShelf') ? 20 : owned.includes('shelf') ? 16 : 12);
