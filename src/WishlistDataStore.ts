import { scheduleSyncUp } from './OrchestratorBinding';
import {
  createItemsDataStructure,
  DataCopy,
  Item,
  UpdateJob,
} from './WishlistDataCopy';

export interface WishlistDataStore<T extends Item> {
  update: <ResT>(job: UpdateJob<T, ResT>) => Promise<ResT>;
  __attach: (wishlistId: string) => void;
  __detach: (wishlistId: string) => void;
  __at: (index: number) => T | undefined;
  __firstIndex: () => number;
  __lastIndex: () => number;
}

/**
 * Holds the data of a Wishlist on the Wishlist runtime and applies updates to
 * it, through the attached lists when there are some.
 */
export function createWishlistDataStore<T extends Item>(
  initialData: Array<T>,
): WishlistDataStore<T> {
  'worklet';

  const currentlyRenderedCopy = createItemsDataStructure(initialData);
  const attachedListIds = new Set<string>();
  const pendingUpdates: Array<UpdateJob<T, unknown>> = [];

  function applyPendingUpdates(windowStart?: number, windowEnd?: number) {
    // Jobs leave the queue before they run, so none of them runs twice.
    const pendingUpdatesCopy = pendingUpdates.splice(0, pendingUpdates.length);

    return currentlyRenderedCopy.__applyChanges(
      pendingUpdatesCopy,
      windowStart,
      windowEnd,
    );
  }

  function update<ResT>(updateJob: UpdateJob<T, ResT>) {
    return new Promise<ResT>((resolve) => {
      pendingUpdates.push((dataCopy: DataCopy<T>) => {
        const result = updateJob(dataCopy);
        resolve(result);
      });
      if (attachedListIds.size > 0) {
        for (const id of attachedListIds) {
          scheduleSyncUp(id);
        }
      } else {
        // If we are not rendering a list, just apply changes immediately.
        applyPendingUpdates();
      }
    });
  }

  function __at(index: number) {
    return currentlyRenderedCopy.at(index);
  }

  function __firstIndex() {
    return 0 - currentlyRenderedCopy.__numberOfNegative;
  }

  function __lastIndex() {
    return (
      currentlyRenderedCopy.length - currentlyRenderedCopy.__numberOfNegative
    );
  }

  function __attach(wishlistId: string) {
    attachedListIds.add(wishlistId);

    if (!global.wishlists) {
      global.wishlists = {};
    }
    if (!global.wishlists[wishlistId]) {
      global.wishlists[wishlistId] = {};
    }
    global.wishlists[wishlistId].listener = applyPendingUpdates;
  }

  function __detach(wishlistId: string) {
    attachedListIds.delete(wishlistId);
    if (global.wishlists?.[wishlistId]) {
      global.wishlists[wishlistId].listener = undefined;
    }

    // No list is left to sync the queued updates, apply them now so that
    // their promises resolve.
    if (attachedListIds.size === 0) {
      applyPendingUpdates();
    }
  }

  return {
    update,
    __at,
    __attach,
    __detach,
    __firstIndex,
    __lastIndex,
  };
}
