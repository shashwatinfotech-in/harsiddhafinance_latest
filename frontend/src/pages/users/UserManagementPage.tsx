import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getUsers, createUser, deactivateUser, activateUser } from '@/services/user.service';
import type { UserResponse, CreateUserRequest } from '@/contracts/user.contract';
import { formatDate } from '@/utils/format';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { 
  Users, 
  Plus, 
  Search, 
  ShieldAlert,
  ShieldCheck,
  Ban,
  CheckCircle2,
  X
} from 'lucide-react';
import { TruncatedText } from '@/components/ui/TruncatedText';

export function UserManagementPage() {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Form state
  const [formData, setFormData] = useState({
    full_name: '',
    username: '',
    password: '',
    confirm_password: '',
    role: 'EMPLOYEE' as 'ADMIN' | 'EMPLOYEE',
    phone: ''
  });

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const response = await getUsers(1, 100, searchTerm);
      setUsers(response.items);
    } catch (error) {
      console.error("Failed to fetch users", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounceFn = setTimeout(() => {
      fetchUsers();
    }, 500);
    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm]);

  const handleDeactivate = async (id: number) => {
    if (!window.confirm("Are you sure you want to deactivate this user?")) return;
    
    try {
      await deactivateUser(id);
      toast.success(t('messages.userDeactivatedSuccessfully'));
      fetchUsers();
    } catch (error) {
      toast.error(t('messages.failedToDeactivateUser'));
    }
  };

  const handleActivate = async (id: number) => {
    if (!window.confirm("Are you sure you want to activate this user?")) return;
    
    try {
      await activateUser(id);
      toast.success(t('messages.userActivatedSuccessfully'));
      fetchUsers();
    } catch (error) {
      toast.error(t('messages.failedToActivateUser'));
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirm_password) {
      toast.error(t('messages.passwordsDoNotMatch'));
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: CreateUserRequest = {
        full_name: formData.full_name,
        username: formData.username,
        password: formData.password,
        role: formData.role,
        phone: formData.phone || undefined
      };
      await createUser(payload);
      toast.success(t('messages.userCreatedSuccessfully'));
      setIsAddModalOpen(false);
      setFormData({
        full_name: '',
        username: '',
        password: '',
        confirm_password: '',
        role: 'EMPLOYEE',
        phone: ''
      });
      fetchUsers();
    } catch (error: any) {
      console.error(error);
      toast.error(error.response?.data?.message || "Failed to create user");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center">
            <Users className="w-6 h-6 mr-3 text-primary" />
            {t('nav.users')}
          </h1>
          <p className="text-muted-foreground text-sm">{t('users.subtitle')}</p>
        </div>
        {currentUser?.role === 'ADMIN' && (
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-sm hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-5 h-5 mr-2" />
            {t('users.addUser')}
          </button>
        )}
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex flex-wrap gap-4 items-center justify-between">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-muted-foreground" />
            </div>
            <input
              type="text"
              placeholder={t('users.searchUsers')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-input rounded-md leading-5 bg-background focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm table-fixed" style={{ minWidth: '900px' }}>
            <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
              <tr>
                <th className="px-6 py-3 w-48">{t("users.name")}</th>
                <th className="px-6 py-3 w-40">{t("users.username")}</th>
                <th className="px-6 py-3 w-32">{t("users.role")}</th>
                <th className="px-6 py-3 w-32">Phone</th>
                <th className="px-6 py-3 w-32">{t("customers.status")}</th>
                <th className="px-6 py-3 w-40">{t("customers.createdDate")}</th>
                <th className="px-6 py-3 w-32 text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-muted-foreground">{t('common.loading')}</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">{t('users.noUsersFound')}</td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.user_id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-foreground max-w-0 overflow-hidden"><TruncatedText text={user.full_name} /></td>
                    <td className="px-6 py-4 text-muted-foreground max-w-0 overflow-hidden"><TruncatedText text={user.username} /></td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        user.role === 'ADMIN' ? 'bg-purple-100 text-purple-800 border-purple-200' : 'bg-blue-100 text-blue-800 border-blue-200'
                      }`}>
                        {user.role === 'ADMIN' ? <ShieldAlert className="w-3 h-3 mr-1" /> : <ShieldCheck className="w-3 h-3 mr-1" />}
                        {user.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">{user.phone || '-'}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        user.is_active ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-rose-100 text-rose-800 border-rose-200'
                      }`}>
                        {user.is_active ? t('customers.active') : t('customers.inactive')}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-foreground">{formatDate(user.created_at)}</td>
                    <td className="px-6 py-4 text-right space-x-2">
                      {/* Hide deactivate button if it's the current user themselves */}
                      {currentUser?.user_id !== user.user_id && (
                        <>
                          {user.is_active ? (
                            <button 
                              onClick={() => handleDeactivate(user.user_id)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md transition-colors inline-flex"
                              title="Deactivate User"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          ) : (
                            <button 
                              onClick={() => handleActivate(user.user_id)}
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors inline-flex"
                              title="Activate User"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-lg p-6 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center mb-4 border-b border-border pb-2">
              <h2 className="text-xl font-bold">Add User</h2>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleAddUser} className="space-y-4 overflow-y-auto pr-2">
              <div>
                <label className="block text-sm font-medium mb-1">Full Name <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  name="full_name"
                  required
                  value={formData.full_name}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Username <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  name="username"
                  required
                  value={formData.username}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Password <span className="text-destructive">*</span></label>
                  <input
                    type="password"
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Confirm Password <span className="text-destructive">*</span></label>
                  <input
                    type="password"
                    name="confirm_password"
                    required
                    value={formData.confirm_password}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Role <span className="text-destructive">*</span></label>
                  <select
                    name="role"
                    required
                    value={formData.role}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                  >
                    <option value="EMPLOYEE">EMPLOYEE</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Phone</label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-border mt-6">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-input text-foreground rounded-md hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
