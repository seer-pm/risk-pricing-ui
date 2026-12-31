import { useBoardSnapshot } from "./useBoardSnapshot";

/** Credora's ratings of the market's assets, by lowercased name; undefined while loading or if Credora failed */
export const useCredoraAssets = () => {
  const { data, isLoading, isFetching, refetch } = useBoardSnapshot();
  return {
    data: data?.credora ?? undefined,
    isLoading,
    /** The market is there and the ratings are not: that says nothing about whether an asset has one */
    isUnread: !!data && !data.credora,
    isFetching,
    refetch,
  };
};
