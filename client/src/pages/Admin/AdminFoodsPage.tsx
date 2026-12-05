import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { fetchFoods, createFood, updateFood, deleteFood, type FoodInput } from '../../services/foodService';
import { fetchCategories } from '../../services/categoryService';
import { fetchRestaurants } from '../../services/restaurantService';

const emptyForm: FoodInput = {
  name: '',
  description: '',
  price: 0,
  categoryId: '',
  restaurantId: '',
  preparationTime: 20,
};

export default function AdminFoodsPage() {
  const [form, setForm] = useState<FoodInput>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({ queryKey: ['foods', 'admin'], queryFn: () => fetchFoods({ limit: 100 }) });
  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
  const { data: restaurants } = useQuery({
    queryKey: ['restaurants', 'admin-select'],
    queryFn: () => fetchRestaurants({ limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: createFood,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['foods'] });
      setForm(emptyForm);
      setShowForm(false);
    },
  });

  const toggleAvailableMutation = useMutation({
    mutationFn: ({ id, isAvailable }: { id: string; isAvailable: boolean }) => updateFood(id, { isAvailable }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foods'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteFood,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['foods'] }),
  });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Foods</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white"
        >
          {showForm ? 'Cancel' : 'Add food'}
        </button>
      </div>

      {showForm && (
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
          <input placeholder="Name" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input type="number" placeholder="Price (KES)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
          <select className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.restaurantId} onChange={(e) => setForm({ ...form, restaurantId: e.target.value })}>
            <option value="">Select restaurant</option>
            {restaurants?.items.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <select className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">Select category</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <textarea placeholder="Description" className="col-span-2 rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input type="number" placeholder="Prep time (mins)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.preparationTime} onChange={(e) => setForm({ ...form, preparationTime: Number(e.target.value) })} />
          <button
            onClick={() => createMutation.mutate(form)}
            disabled={createMutation.isPending || !form.categoryId || !form.restaurantId}
            className="rounded-lg bg-primary-600 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {createMutation.isPending ? 'Saving…' : 'Save food'}
          </button>
          {createMutation.isError && <p className="col-span-2 text-xs text-red-600">Unable to create food.</p>}
        </div>
      )}

      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading…</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500 dark:border-neutral-800">
              <th className="py-2 pr-4">Name</th>
              <th className="py-2 pr-4">Restaurant</th>
              <th className="py-2 pr-4">Price</th>
              <th className="py-2 pr-4">Available</th>
              <th className="py-2 pr-4"></th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((f) => (
              <tr key={f.id} className="border-b border-neutral-100 dark:border-neutral-900">
                <td className="py-2 pr-4 font-medium">{f.name}</td>
                <td className="py-2 pr-4">{f.restaurant?.name}</td>
                <td className="py-2 pr-4">KES {f.price.toLocaleString()}</td>
                <td className="py-2 pr-4">
                  <button
                    onClick={() => toggleAvailableMutation.mutate({ id: f.id, isAvailable: !f.isAvailable })}
                    className={`rounded-full px-2 py-0.5 text-xs ${f.isAvailable ? 'bg-green-100 text-green-700' : 'bg-neutral-100 text-neutral-500'}`}
                  >
                    {f.isAvailable ? 'Available' : 'Unavailable'}
                  </button>
                </td>
                <td className="py-2 pr-4">
                  <button onClick={() => deleteMutation.mutate(f.id)} className="text-neutral-400 hover:text-red-600" aria-label="Delete food">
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
