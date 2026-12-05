import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchFavorites, addFavorite, removeFavorite, type Favorite } from '../services/favoriteService';
import { useAuth } from '../context/AuthContext';

const FAVORITES_QUERY_KEY = ['favorites'];

export function useFavorites() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const favoritesQuery = useQuery({
    queryKey: FAVORITES_QUERY_KEY,
    queryFn: fetchFavorites,
    enabled: Boolean(user),
  });

  const favorites = favoritesQuery.data ?? [];

  function findFavorite(type: 'FOOD' | 'RESTAURANT', id: string): Favorite | undefined {
    return favorites.find((f) => (type === 'FOOD' ? f.food?.id === id : f.restaurant?.id === id));
  }

  const add = useMutation({
    mutationFn: ({ type, id }: { type: 'FOOD' | 'RESTAURANT'; id: string }) => addFavorite(type, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FAVORITES_QUERY_KEY }),
  });

  const remove = useMutation({
    mutationFn: (favoriteId: string) => removeFavorite(favoriteId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FAVORITES_QUERY_KEY }),
  });

  function toggle(type: 'FOOD' | 'RESTAURANT', id: string) {
    const existing = findFavorite(type, id);
    if (existing) {
      remove.mutate(existing.id);
    } else {
      add.mutate({ type, id });
    }
  }

  return { favorites, isLoading: favoritesQuery.isLoading, findFavorite, toggle };
}
