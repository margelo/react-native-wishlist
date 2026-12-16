import { createWishlistDataStore } from '../WishlistDataStore';

type TestItem = { key: string };

describe('WishlistDataStore', () => {
  beforeEach(() => {
    global.wishlists = {};
  });

  it('applies each update once when no list is attached', async () => {
    const store = createWishlistDataStore<TestItem>([{ key: 'b' }]);

    await store.update((copy) => copy.unshift({ key: 'a' }));
    await store.update((copy) => copy.push({ key: 'c' }));

    expect(store.__firstIndex()).toBe(-1);
    expect(store.__lastIndex()).toBe(2);
    expect([-1, 0, 1].map((i) => store.__at(i)?.key)).toEqual(['a', 'b', 'c']);
  });

  it('applies updates when the attached list syncs', async () => {
    const scheduleSyncUp = jest.fn();
    global.wishlists.list = { scheduleSyncUp };
    const store = createWishlistDataStore<TestItem>([{ key: 'a' }]);
    store.__attach('list');

    const result = store.update((copy) => {
      copy.push({ key: 'b' });
      return 'done';
    });

    expect(scheduleSyncUp).toHaveBeenCalledTimes(1);
    expect(store.__at(1)).toBeUndefined();

    global.wishlists.list.listener(0, 1);
    await expect(result).resolves.toBe('done');
    expect(store.__at(1)).toEqual({ key: 'b' });
  });

  it('resolves updates queued for a list that is detached', async () => {
    const scheduleSyncUp = jest.fn();
    global.wishlists.list = { scheduleSyncUp };
    const store = createWishlistDataStore<TestItem>([{ key: 'a' }]);
    store.__attach('list');

    const queued = store.update((copy) => copy.push({ key: 'b' }));
    store.__detach('list');

    await queued;
    expect(store.__at(1)).toEqual({ key: 'b' });
  });

  it('does not sync a detached list', async () => {
    const scheduleSyncUp = jest.fn();
    global.wishlists.list = { scheduleSyncUp };
    const store = createWishlistDataStore<TestItem>([{ key: 'a' }]);
    store.__attach('list');
    store.__detach('list');

    await store.update((copy) => copy.push({ key: 'b' }));

    expect(scheduleSyncUp).not.toHaveBeenCalled();
    expect(store.__at(1)).toEqual({ key: 'b' });
  });
});
