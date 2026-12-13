import { useBoardSnapshot } from "./useBoardSnapshot";

/** Credora's ratings of the market's assets, by lowercased name; undefined while loading or if Credora failed */
export const useCredoraAssets = () => {
  const { data, isLoading } = useBoardSnapshot();
  return { data: data?.credora ?? undefined, isLoading };
};
