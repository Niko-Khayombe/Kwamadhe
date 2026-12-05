import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { fetchCoupons, createCoupon, updateCoupon, deleteCoupon, type CouponInput } from '../../services/adminCouponService';

const emptyForm: CouponInput = {
  code: '',
  discountType: 'PERCENTAGE',
  discountValue: 10,
};

export default function AdminCouponsPage() {
  const [form, setForm] = useState<CouponInput>(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const queryClient = useQueryClient();

  const { data: coupons, isLoading } = useQuery({ queryKey: ['admin', 'coupons'], queryFn: fetchCoupons });

  const createMutation = useMutation({
    mutationFn: createCoupon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
      setForm(emptyForm);
      setShowForm(false);
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updateCoupon(id, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCoupon,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] }),
  });

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Coupons</h1>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="rounded-lg bg-primary-600 px-4 py-2 text-sm font-semibold text-white"
        >
          {showForm ? 'Cancel' : 'Add coupon'}
        </button>
      </div>

      {showForm && (
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
          <input placeholder="Code (e.g. WELCOME10)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          <select className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value as CouponInput['discountType'] })}>
            <option value="PERCENTAGE">Percentage</option>
            <option value="FIXED_AMOUNT">Fixed amount</option>
          </select>
          <input type="number" placeholder="Discount value" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: Number(e.target.value) })} />
          <input type="number" placeholder="Minimum order (optional)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.minimumOrder ?? ''} onChange={(e) => setForm({ ...form, minimumOrder: e.target.value ? Number(e.target.value) : undefined })} />
          <input type="number" placeholder="Max discount (optional)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.maximumDiscount ?? ''} onChange={(e) => setForm({ ...form, maximumDiscount: e.target.value ? Number(e.target.value) : undefined })} />
          <input type="number" placeholder="Usage limit (optional)" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900" value={form.usageLimit ?? ''} onChange={(e) => setForm({ ...form, usageLimit: e.target.value ? Number(e.target.value) : undefined })} />
          <button
            onClick={() => createMutation.mutate(form)}
            disabled={createMutation.isPending || !form.code}
            className="col-span-2 rounded-lg bg-primary-600 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {createMutation.isPending ? 'Saving…' : 'Save coupon'}
          </button>
          {createMutation.isError && <p className="col-span-2 text-xs text-red-600">Unable to create coupon.</p>}
        </div>
      )}

      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading…</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500 dark:border-neutral-800">
              <th className="py-2 pr-4">Code</th>
              <th className="py-2 pr-4">Discount</th>
              <th className="py-2 pr-4">Used</th>
              <th className="py-2 pr-4">Active</th>
              <th className="py-2 pr-4"></th>
            </tr>
          </thead>
          <tbody>
            {coupons?.map((c) => (
              <tr key={c.id} className="border-b border-neutral-100 dark:border-neutral-900">
                <td className="py-2 pr-4 font-medium">{c.code}</td>
                <td className="py-2 pr-4">
                  {c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : `KES ${c.discountValue}`}
                </td>
                <td className="py-2 pr-4">
                  {c.timesUsed}
                  {c.usageLimit ? ` / ${c.usageLimit}` : ''}
                </td>
                <td className="py-2 pr-4">
                  <button
                    onClick={() => toggleActiveMutation.mutate({ id: c.id, isActive: !c.isActive })}
                    className={`rounded-full px-2 py-0.5 text-xs ${c.isActive ? 'bg-green-100 text-green-700' : 'bg-neutral-100 text-neutral-500'}`}
                  >
                    {c.isActive ? 'Active' : 'Inactive'}
                  </button>
                </td>
                <td className="py-2 pr-4">
                  <button onClick={() => deleteMutation.mutate(c.id)} className="text-neutral-400 hover:text-red-600" aria-label="Delete coupon">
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
