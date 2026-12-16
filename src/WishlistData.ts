import { useMemo } from 'react';
import { useGeneratedId } from './Utils';
import { useWishlistContext } from './WishlistContext';
import { Item, UpdateJob } from './WishlistDataCopy';
import { createWishlistDataStore } from './WishlistDataStore';
import { createRunInJsFn, createRunInWishlistFn } from './WishlistJsRuntime';

export interface WishlistData<T extends Item> {
  update: <ResT>(job: UpdateJob<T, ResT>) => Promise<ResT>;
}

export interface WishlistDataInternal<T extends Item> extends WishlistData<T> {
  __attach: (wishlistId: string) => void;
  __detach: (wishlistId: string) => void;
  __at: (index: number) => T | undefined;
  __firstIndex: () => number;
  __lastIndex: () => number;
}

/**
 * Creates an instance of Wishlist data which can be passed to Wishlist components.
 */
export function useWishlistData<T extends Item>(
  getInitialData: () => Array<T>,
): WishlistData<T> {
  const dataId = useGeneratedId();

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initialData = useMemo(getInitialData, []);

  const getWishlistData = useMemo((): (() => WishlistDataInternal<T>) => {
    return () => {
      'worklet';

      if (!global.dataCtx) {
        global.dataCtx = {};
      }

      if (global.dataCtx[dataId]) {
        return global.dataCtx[dataId] as WishlistDataInternal<T>;
      }

      const internalData: WishlistDataInternal<T> =
        createWishlistDataStore(initialData);

      global.dataCtx[dataId] = internalData;

      return internalData;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return useMemo(
    (): WishlistDataInternal<T> => ({
      update: <ResT>(updateJob: UpdateJob<T, ResT>) => {
        'worklet';

        // This can be called from both JS and Wishlist context.
        // TODO: Better api to check which JS runtime we are on.
        if (global.dataCtx) {
          return getWishlistData().update(updateJob);
        } else {
          return new Promise<ResT>((resolve) => {
            const resolveJs = createRunInJsFn(resolve);
            return createRunInWishlistFn(() => {
              'worklet';

              getWishlistData().update(updateJob).then(resolveJs);
            })();
          });
        }
      },
      __at(index: number) {
        'worklet';

        return getWishlistData().__at(index);
      },
      __attach: (wishlistId: string) => {
        createRunInWishlistFn(() => {
          'worklet';
          getWishlistData().__attach(wishlistId);
        })();
      },
      __detach: (wishlistId: string) => {
        createRunInWishlistFn(() => {
          'worklet';
          getWishlistData().__detach(wishlistId);
        })();
      },
      __firstIndex: () => {
        'worklet';
        return getWishlistData().__firstIndex();
      },
      __lastIndex: () => {
        'worklet';
        return getWishlistData().__lastIndex();
      },
    }),
    [getWishlistData],
  );
}

/**
 * Returns the data for the current Wishlist. Must be called inside template components.
 */
export function useWishlistContextData<T extends Item>() {
  const { data } = useWishlistContext();
  return data as WishlistData<T>;
}
