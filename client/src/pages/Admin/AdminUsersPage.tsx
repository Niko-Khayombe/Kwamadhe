import { useQuery } from '@tanstack/react-query';
import { fetchAdminUsers } from '../../services/adminService';

export default function AdminUsersPage() {
  const { data: users, isLoading } = useQuery({ queryKey: ['admin', 'users'], queryFn: fetchAdminUsers });

  return (
    <div>
      <h1 className="text-2xl font-bold">Users</h1>
      {isLoading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading users…</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500 dark:border-neutral-800">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Phone</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Joined</th>
              </tr>
            </thead>
            <tbody>
              {users?.map((user) => (
                <tr key={user.id} className="border-b border-neutral-100 dark:border-neutral-900">
                  <td className="py-2 pr-4 font-medium">
                    {user.firstName} {user.lastName}
                  </td>
                  <td className="py-2 pr-4">{user.email}</td>
                  <td className="py-2 pr-4">{user.phone}</td>
                  <td className="py-2 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        user.role === 'ADMIN'
                          ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/40'
                          : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900'
                      }`}
                    >
                      {user.role}
                    </span>
                  </td>
                  <td className="py-2 pr-4 text-neutral-500">{new Date(user.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
