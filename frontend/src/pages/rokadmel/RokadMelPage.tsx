import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRokadMel, generateDailySummary } from '@/services/rokadmel.service';
import type { RokadMelResponse } from '@/contracts/rokadmel.contract';
import { formatCurrency, formatDate } from '@/utils/format';
import { toast } from 'sonner';
import { 
  BookOpen, 
  Calendar,
  Printer,
  RefreshCw,
  Plus,
  Minus
} from 'lucide-react';

export function RokadMelPage() {
  const { t } = useTranslation();
  const [records, setRecords] = useState<RokadMelResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const fetchRecords = async () => {
    setIsLoading(true);
    try {
      const response = await getRokadMel(1, 10, selectedDate);
      setRecords(response.records);
    } catch (error) {
      console.error("Failed to fetch Rokad Mel", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [selectedDate]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await generateDailySummary({ business_date: selectedDate });
      toast.success(t('common.success'));
      fetchRecords(); // Refresh data
    } catch (error) {
      toast.error(t('common.error'));
    } finally {
      setIsGenerating(false);
    }
  };

  const currentRecord = records.length > 0 ? records[0] : null;

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t('rokadMel.title')}</h1>
          <p className="text-muted-foreground text-sm">{t('rokadMel.subtitle')}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-card border border-input rounded-md px-3 py-2">
            <Calendar className="w-4 h-4 text-muted-foreground mr-2" />
            <input 
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-sm focus:outline-none"
            />
          </div>
          <button 
            onClick={handleGenerate}
            disabled={isGenerating}
            className="flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${isGenerating ? 'animate-spin' : ''}`} />
            {t('rokadMel.generateSummary')}
          </button>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-muted/20 flex justify-between items-center">
          <h2 className="text-lg font-bold text-foreground flex items-center">
            <BookOpen className="w-5 h-5 mr-2 text-primary" />
            {formatDate(selectedDate)}
          </h2>
          {currentRecord && (
            <button className="flex items-center text-sm text-primary hover:text-primary/80 transition-colors">
              <Printer className="w-4 h-4 mr-1" />
              {t('rokadMel.printSummary')}
            </button>
          )}
        </div>

        <div className="p-6">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : !currentRecord ? (
            <div className="text-center py-12 text-muted-foreground">
              {t('rokadMel.noRecords')}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Visual Formula */}
              <div className="bg-muted/10 border border-border rounded-xl p-6 overflow-x-auto">
                <div className="flex items-center min-w-max space-x-4 text-center">
                  
                  {/* Opening */}
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{t('rokadMel.openingBalance')}</p>
                    <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-4 py-3 font-bold text-xl">
                      {formatCurrency(currentRecord.opening_balance)}
                    </div>
                  </div>

                  <div className="text-muted-foreground font-bold text-xl">+</div>

                  {/* Capital Added */}
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{t('rokadMel.capitalAdded')}</p>
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-3 font-bold text-xl">
                      {formatCurrency(currentRecord.capital_added)}
                    </div>
                  </div>

                  <div className="text-muted-foreground font-bold text-xl">+</div>

                  {/* Collections */}
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{t('rokadMel.collectionsReceived')}</p>
                    <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-3 font-bold text-xl">
                      {formatCurrency(currentRecord.collections_received)}
                    </div>
                  </div>

                  <div className="text-muted-foreground font-bold text-xl">-</div>

                  {/* Capital Removed */}
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{t('rokadMel.capitalRemoved')}</p>
                    <div className="bg-rose-50 border border-rose-200 text-rose-900 rounded-lg px-4 py-3 font-bold text-xl">
                      {formatCurrency(currentRecord.capital_removed)}
                    </div>
                  </div>

                  <div className="text-muted-foreground font-bold text-xl">-</div>

                  {/* Loan Disbursed */}
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">{t('rokadMel.loanDisbursed')}</p>
                    <div className="bg-rose-50 border border-rose-200 text-rose-900 rounded-lg px-4 py-3 font-bold text-xl">
                      {formatCurrency(currentRecord.loan_disbursed)}
                    </div>
                  </div>

                  <div className="text-foreground font-bold text-2xl">=</div>

                  {/* Closing */}
                  <div className="space-y-2">
                    <p className="text-xs text-primary uppercase tracking-wider font-bold">{t('rokadMel.closingBalance')}</p>
                    <div className="bg-primary/10 border border-primary/30 text-primary rounded-lg px-6 py-3 font-bold text-2xl shadow-sm">
                      {formatCurrency(currentRecord.closing_balance)}
                    </div>
                  </div>

                </div>
              </div>

              {/* Verification */}
              <div className="mt-8 pt-6 border-t border-border flex justify-between items-center">
                <div className="text-sm">
                  <span className="text-muted-foreground">{t('rokadMel.verifiedBy')}: </span>
                  <span className="font-medium text-foreground">{currentRecord.verified_by_name || '-'}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  ID: #{currentRecord.rokad_id}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
