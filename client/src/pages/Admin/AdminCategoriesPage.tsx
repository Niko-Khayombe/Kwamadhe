import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { fetchCategories, createCategory, deleteCategory } from '../../services/categoryService';

export default function AdminCategoriesPage() {
  const [name, setName] = useState('');
  const queryClient = useQueryClient();

  const { data: categories, isLoading } = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });

  const createMutation = useMutation({
    mutationFn: createCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setName('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['categories'] }),
  });

  return (
    <div>
      <h1 className="text-2xl font-bold">Categories</h1>

      <div className="mt-4 flex gap-2">
        <input
          placeholder="New category name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
        />
        <button
          onClick={() => name.trim() && createMutation.mutate({ name: name.trim() })}
          disabled={createMutation.isPending}
          className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          Add
        </button>
      </div>
      {createMutation.isError && <p className="mt-1 text-xs text-red-600">Unable to create category.</p>}

      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading…</p>
      ) : (
        <ul className="mt-6 divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
          {categories?.map((category) => (
            <li key={category.id} className="flex items-center justify-between py-2">
              <span>{category.name}</span>
              <button
                onClick={() => deleteMutation.mutate(category.id)}
                className="text-neutral-400 hover:text-red-600"
                aria-label="Delete category"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
