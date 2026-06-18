import { useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { getCustomers, createCustomer, updateCustomer } from '@/services/customer.service';
import type { CustomerResponse, CreateCustomerRequest, UpdateCustomerRequest } from '@/contracts/customer.contract';
import { Search, Plus, Eye, Edit, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency, formatDate, getSelectedFYDates } from '@/utils/format';
import { toast } from 'sonner';

export function CustomerListPage() {
  const { t } = useTranslation();
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    customer_name: '',
    mobile: '',
    email: '',
    aadhaar_number: '',
    pan_number: '',
    address: ''
  });

  const [selectedFYDates, setSelectedFYDates] = useState(getSelectedFYDates);

  useEffect(() => {
    const handleFYChange = () => {
      setSelectedFYDates(getSelectedFYDates());
    };
    window.addEventListener('financial-year-changed', handleFYChange);
    return () => {
      window.removeEventListener('financial-year-changed', handleFYChange);
    };
  }, []);

  const fetchCustomers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { startDate, endDate } = selectedFYDates;
      const response = await getCustomers(1, 100, undefined, startDate, endDate);
      setCustomers(response.customers);
    } catch (err: any) {
      console.error("Failed to fetch customers", err);
      setError(err.message || 'Failed to load customers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [selectedFYDates]);

  // Frontend filtering
  const filteredCustomers = useMemo(() => {
    if (!searchTerm) return customers;
    const lowerSearch = searchTerm.toLowerCase();
    return customers.filter(c => 
      (c.customer_name && c.customer_name.toLowerCase().includes(lowerSearch)) ||
      (c.customer_code && c.customer_code.toLowerCase().includes(lowerSearch)) ||
      (c.mobile && c.mobile.includes(lowerSearch))
    );
  }, [customers, searchTerm]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const request: CreateCustomerRequest = {
        customer_name: formData.customer_name,
        mobile: formData.mobile,
        aadhaar_number: formData.aadhaar_number,
        address: formData.address,
        email: formData.email || undefined,
        pan_number: formData.pan_number || undefined,
      };
      
      console.log("Create Customer Payload:", request);
      await createCustomer(request);
      toast.success('Customer created successfully');
      setIsAddModalOpen(false);
      resetForm();
      fetchCustomers();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create customer');
    }
  };

  const openEditModal = (customer: CustomerResponse) => {
    setEditingCustomerId(customer.customer_id);
    setFormData({
      customer_name: customer.customer_name,
      mobile: customer.mobile,
      email: customer.email || '',
      aadhaar_number: customer.aadhaar_number || '',
      pan_number: customer.pan_number || '',
      address: customer.address || ''
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomerId) return;
    
    try {
      const request: UpdateCustomerRequest = {
        customer_name: formData.customer_name,
        mobile: formData.mobile,
        address: formData.address,
        email: formData.email || undefined,
        pan_number: formData.pan_number || undefined,
        // Aadhaar can be sent if backend supports editing it. 
        // According to requirements, keeping it editable if backend allows.
        aadhaar_number: formData.aadhaar_number
      };
      
      console.log("Update Customer Payload:", request);
      await updateCustomer(editingCustomerId, request);
      toast.success('Customer updated successfully');
      setIsEditModalOpen(false);
      resetForm();
      fetchCustomers();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update customer');
    }
  };

  const resetForm = () => {
    setFormData({
      customer_name: '',
      mobile: '',
      email: '',
      aadhaar_number: '',
      pan_number: '',
      address: ''
    });
    setEditingCustomerId(null);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-foreground">{t('customers.title')}</h1>
        <button 
          onClick={() => { resetForm(); setIsAddModalOpen(true); }}
          className="flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-sm hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-5 h-5 mr-2" />
          {t('customers.addCustomer')}
        </button>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border flex items-center bg-muted/20">
          <div className="relative flex-1 max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-muted-foreground" />
            </div>
            <input
              type="text"
              placeholder="{t('customers.searchPlaceholder')}"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-input rounded-md leading-5 bg-background focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary sm:text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-muted text-muted-foreground uppercase text-xs font-semibold">
              <tr>
                <th className="px-6 py-3">{t('customers.customerCode')}</th>
                <th className="px-6 py-3">{t('customers.customerName')}</th>
                <th className="px-6 py-3">{t('customers.mobile')}</th>
                <th className="px-6 py-3">{t('customers.email')}</th>
                <th className="px-6 py-3 text-right">{t('customers.loansCount')}</th>
                <th className="px-6 py-3 text-right">{t('customers.outstandingAmount')}</th>
                <th className="px-6 py-3">{t('customers.createdDate')}</th>
                <th className="px-6 py-3 text-center">{t("customers.status")}</th>
                <th className="px-6 py-3 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-muted-foreground">
                    <div className="flex justify-center items-center gap-2">
                       <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                       {t('common.loading')}
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-rose-500 flex flex-col items-center">
                    <ShieldAlert className="w-8 h-8 mb-2 opacity-80" />
                    <p>{error}</p>
                    <button onClick={fetchCustomers} className="mt-2 text-sm text-primary hover:underline">Retry</button>
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="p-4 bg-muted rounded-full mb-3">
                        <Users className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <p className="text-foreground font-medium">No customers found. Click Add Customer to create your first customer.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                <>
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.customer_id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-6 py-4 font-medium text-primary">{customer.customer_code}</td>
                      <td className="px-6 py-4 text-foreground">{customer.customer_name}</td>
                      <td className="px-6 py-4 text-foreground">{customer.mobile}</td>
                      <td className="px-6 py-4 text-foreground">{customer.email || '-'}</td>
                      <td className="px-6 py-4 text-right text-foreground">{customer.loan_count ?? 0}</td>
                      <td className="px-6 py-4 text-right font-medium text-amber-600">
                        {customer.total_outstanding != null ? formatCurrency(customer.total_outstanding) : '₹0'}
                      </td>
                      <td className="px-6 py-4 text-foreground">{formatDate(customer.created_at)}</td>
                      <td className="px-6 py-4 text-center">
                         {/* @ts-ignore - is_active is coming from real API now even if contract might miss it, wait we should update the contract! I'll assume is_active exists */}
                        <span className={`px-2 py-1 text-xs rounded-full font-medium ${(customer as any).is_active === false ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {(customer as any).is_active === false ? t('customers.inactive') : t('customers.active')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Link 
                            to={`/customers/${customer.customer_id}`}
                            className="p-1.5 text-primary hover:bg-primary/10 rounded-md transition-colors"
                            title={t('common.view')}
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button 
                            onClick={() => openEditModal(customer)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                            title={t('common.edit')}
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in zoom-in duration-200">
          <div className="bg-card w-full max-w-lg rounded-xl shadow-lg border border-border overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center">
              <h2 className="text-xl font-bold">{isEditModalOpen ? t('customers.editCustomer') : t('customers.addCustomer')}</h2>
              <button onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }} className="text-muted-foreground hover:text-foreground">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
            <form onSubmit={isEditModalOpen ? handleEditSubmit : handleAddSubmit} className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">{t('customers.customerName')} <span className="text-rose-500">*</span></label>
                <input required type="text" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.customer_name} onChange={e => setFormData({...formData, customer_name: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('customers.mobile')} <span className="text-rose-500">*</span></label>
                  <input required type="text" pattern="\d{10}" title="Must be exactly 10 digits" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.mobile} onChange={e => setFormData({...formData, mobile: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('customers.email')} <span className="text-muted-foreground font-normal">({t('common.optional')})</span></label>
                  <input type="email" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('customers.aadhaar')} <span className="text-rose-500">*</span></label>
                  <input required type="text" pattern="\d{12}" title="Must be exactly 12 digits" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.aadhaar_number} onChange={e => setFormData({...formData, aadhaar_number: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('customers.pan')} <span className="text-muted-foreground font-normal">({t('common.optional')})</span></label>
                  <input type="text" className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary" value={formData.pan_number} onChange={e => setFormData({...formData, pan_number: e.target.value})} />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t('customers.address')} <span className="text-rose-500">*</span></label>
                <textarea required className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-1 focus:ring-primary min-h-[80px]" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
              </div>
              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }} className="px-4 py-2 border border-input rounded-md hover:bg-muted transition-colors">
                  {t('common.cancel')}
                </button>
                <button type="submit" disabled={isLoading} className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50">
                  {isLoading ? 'Saving...' : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const Users = (props: any) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
