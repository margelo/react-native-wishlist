import { createItemsDataStructure } from '../WishlistDataCopy';

describe('allow negative indices', () => {
  it('adding new item should change index of old element', () => {
    const wishlistData = createItemsDataStructure([
      { key: 'b', value: 'val1' },
      { key: 'c', value: 'val2' },
    ]);
    const indexOfB = wishlistData.getIndex('b');

    wishlistData.unshift({ key: 'a', value: 'val0' });

    const indexOfBAfterChanges = wishlistData.getIndex('b');
    const indexOfA = wishlistData.getIndex('a');

    expect(indexOfB).toBe(indexOfBAfterChanges);
    expect(indexOfA).toBe(-1);
  });
});

describe('dirty indices', () => {
  const items = (...keys: string[]) => keys.map((key) => ({ key }));

  it('marks the items that move when one is removed', () => {
    const data = createItemsDataStructure(items('a', 'b', 'c', 'd'));

    const dirty = data.__applyChanges([(copy) => copy.removeItem('b')]);

    expect(data.at(1)).toEqual({ key: 'c' });
    expect(dirty.sort()).toEqual([1, 2, 3]);
  });

  it('marks the items before a removed negative item', () => {
    const data = createItemsDataStructure(items('c', 'd'));
    data.unshift({ key: 'b' });
    data.unshift({ key: 'a' });

    const dirty = data.__applyChanges([(copy) => copy.removeItem('b')]);

    expect(data.at(-1)).toEqual({ key: 'a' });
    expect(dirty.sort()).toEqual([-1, -2]);
  });

  it('limits the moved items to the visible window', () => {
    const data = createItemsDataStructure(items('a', 'b', 'c', 'd', 'e'));

    const dirty = data.__applyChanges([(copy) => copy.removeItem('b')], 0, 2);

    expect(dirty.sort()).toEqual([1, 2]);
  });

  it('marks negative indices when all items are replaced', () => {
    const data = createItemsDataStructure(items('b'));
    data.unshift({ key: 'a' });

    const dirty = data.__applyChanges([
      (copy) => copy.setItems(items('x', 'y')),
    ]);

    expect(dirty.sort()).toEqual([-1, 0, 1]);
  });

  it('marks an item that is set', () => {
    const data = createItemsDataStructure(items('a', 'b'));

    const dirty = data.__applyChanges([
      (copy) => copy.setItem('b', { key: 'b' }),
    ]);

    expect(dirty).toEqual([1]);
  });
});
