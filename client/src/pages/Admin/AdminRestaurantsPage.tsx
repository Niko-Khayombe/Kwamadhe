import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { fetchRestaurants, createRestaurant, updateRestaurant, deleteRestaurant, type RestaurantInput } from '../../services/restaurantService';

const emptyForm: RestaurantInput = {
  name: '',
  description: '',
  location: '',
  cuisineType: '',
  deliveryTimeMin: 20,
  deliveryTimeMax: 40,
  deliveryFee: 150,
};

export default function AdminRestaurantsPage() {
  const [form, setForm] = useState<RestaurantInput>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['restaurants', 'admin'],
    queryFn: () => fetchRestaurants({ limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: createRestaurant,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['restaurants'] });
      setForm(emptyForm);
      setShowForm(false);
    },
  });

  const toggleOpenMutation = useMutation({
    mutationFn: ({ id, isOpen }: { id: string; isOpen: boolean }) => updateRestaurant(id, { isOpen }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['restaurants'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRestaurant,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['restaurants'] }),
  });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Restaurants</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white"
        >
          {showForm ? 'Cancel' : 'Add restaurant'}
        </button>
      </div>

      {showForm && (
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
          <input placeholder="Name" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input placeholder="Cuisine type" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.cuisineType} onChange={(e) => setForm({ ...form, cuisineType: e.target.value })} />
          <input placeholder="Location" className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          <textarea placeholder="Description" className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input type="number" placeholder="Delivery fee (KES)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.deliveryFee} onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })} />
          <div className="flex gap-2">
            <input type="number" placeholder="Min mins" className="w-1/2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.deliveryTimeMin} onChange={(e) => setForm({ ...form, deliveryTimeMin: Number(e.target.value) })} />
            <input type="number" placeholder="Max mins" className="w-1/2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.deliveryTimeMax} onChange={(e) => setForm({ ...form, deliveryTimeMax: Number(e.target.value) })} />
          </div>
          <button
            onClick={() => createMutation.mutate(form)}
            disabled={createMutation.isPending}
            className="col-span-2 rounded-lg bg-primary-600 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {createMutation.isPending ? 'Saving…' : 'Save restaurant'}
          </button>
          {createMutation.isError && <p className="col-span-2 text-xs text-red-600">Unable to create restaurant.</p>}
        </div>
      )}

      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading…</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500 dark:border-neutral-800">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Cuisine</th>
              <th className="py-2 pr-4">Rating</th>
              <th className="py-2 pr-4">Open</th>
              <th className="py-2 pr-4"></th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((r) => (
              <tr key={r.id} className="border-b border-neutral-100 dark:border-neutral-900">
                <td className="py-2 pr-4 font-medium">{r.name}</td>
                <td className="py-2 pr-4">{r.cuisineType}</td>
                <td className="py-2 pr-4">{r.rating.toFixed(1)}</td>
                <td className="py-2 pr-4">
                  <button
                    onClick={() => toggleOpenMutation.mutate({ id: r.id, isOpen: !r.isOpen })}
                    className={`rounded-full px-2 py-0.5 text-xs ${r.isOpen ? 'bg-green-100 text-green-700' : 'bg-neutral-100 text-neutral-500'}`}
                  >
                    {r.isOpen ? 'Open' : 'Closed'}
                  </button>
                </td>
                <td className="py-2 pr-4">
                  <button onClick={() => deleteMutation.mutate(r.id)} className="text-neutral-400 hover:text-red-600" aria-label="Delete restaurant">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
