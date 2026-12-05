import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import {
  fetchDashboardStats,
  fetchOrdersByStatus,
  fetchPopularFoods,
  fetchDailySales,
} from '../../services/adminService';

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { data: stats } = useQuery({ queryKey: ['admin', 'dashboard'], queryFn: fetchDashboardStats });
  const { data: ordersByStatus } = useQuery({
    queryKey: ['admin', 'orders-by-status'],
    queryFn: fetchOrdersByStatus,
  });
  const { data: popularFoods } = useQuery({ queryKey: ['admin', 'popular-foods'], queryFn: fetchPopularFoods });
  const { data: dailySales } = useQuery({ queryKey: ['admin', 'daily-sales'], queryFn: fetchDailySales });

  return (
    <div>
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>

      {stats && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="Total Users" value={stats.totalUsers} />
          <StatCard label="Restaurants" value={stats.totalRestaurants} />
          <StatCard label="Food Items" value={stats.totalFoods} />
          <StatCard label="Total Orders" value={stats.totalOrders} />
          <StatCard label="Revenue" value={`KES ${stats.revenue.toLocaleString()}`} />
          <StatCard label="Pending Orders" value={stats.pendingOrders} />
          <StatCard label="Completed Orders" value={stats.completedOrders} />
          <StatCard label="Cancelled Orders" value={stats.cancelledOrders} />
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
          <h2 className="text-sm font-semibold">Daily Sales</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailySales ?? []}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-neutral-200 dark:stroke-neutral-800" />
                <XAxis
                  dataKey="day"
                  tickFormatter={(v) => new Date(v).toLocaleDateString(undefined, { weekday: 'short' })}
                  fontSize={12}
                />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v) => `KES ${Number(v ?? 0).toLocaleString()}`} />
                <Line type="monotone" dataKey="total" stroke="#ea580c" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
          <h2 className="text-sm font-semibold">Orders by Status</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ordersByStatus ?? []}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-neutral-200 dark:stroke-neutral-800" />
                <XAxis dataKey="status" fontSize={10} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#ea580c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 p-4 dark:border-neutral-800 lg:col-span-2">
          <h2 className="text-sm font-semibold">Popular Foods</h2>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(popularFoods ?? []).map((p) => ({ name: p.food?.name ?? 'Unknown', total: p.totalOrdered }))}
                layout="vertical"
              >
                <CartesianGrid strokeDasharray="3 3" className="stroke-neutral-200 dark:stroke-neutral-800" />
                <XAxis type="number" fontSize={12} allowDecimals={false} />
                <YAxis type="category" dataKey="name" fontSize={12} width={140} />
                <Tooltip />
                <Bar dataKey="total" fill="#ea580c" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
