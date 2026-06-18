import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getReportTypes, generateReport } from '@/services/report.service';
import type { ReportResponse, ReportRequest } from '@/contracts/report.contract';
import { getFinancialYears } from '@/utils/format';
import { toast } from 'sonner';
import { 
  PieChart, 
  Download, 
  FileText,
  Calendar
} from 'lucide-react';

export function ReportsPage() {
  const { t } = useTranslation();
  const financialYears = getFinancialYears();
  
  const [reportTypes, setReportTypes] = useState<ReportRequest['report_type'][]>([]);
  const [selectedType, setSelectedType] = useState<ReportRequest['report_type']>('customer');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedReport, setGeneratedReport] = useState<ReportResponse | null>(null);

  useEffect(() => {
    const fetchTypes = async () => {
      try {
        const types = await getReportTypes();
        setReportTypes(types as ReportRequest['report_type'][]);
        if (types.length > 0) setSelectedType(types[0] as ReportRequest['report_type']);
      } catch (error) {
        console.error("Failed to fetch report types", error);
      }
    };
    fetchTypes();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType || !startDate || !endDate) {
      toast.error(t('reports.pleaseFillRequired'));
      return;
    }

    setIsGenerating(true);
    try {
      const response = await generateReport({
        report_type: selectedType,
        from_date: startDate,
        to_date: endDate,
        format: 'pdf'
      });
      setGeneratedReport(response);
      toast.success(t('reports.generationSuccess'));
    } catch (error) {
      toast.error(t('common.error'));
      setGeneratedReport(null);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (format: 'pdf' | 'excel') => {
    if (!selectedType || !startDate || !endDate) return;
    
    setIsGenerating(true);
    try {
      await generateReport({
        report_type: selectedType,
        from_date: startDate,
        to_date: endDate,
        format
      });
      toast.success(t('reports.downloadSuccess'));
      // In real implementation, this would trigger a file download from response blob
    } catch (error) {
      toast.error(t('common.error'));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl mx-auto">
      <div className="flex items-center">
        <PieChart className="w-6 h-6 text-primary mr-3" />
        <h1 className="text-2xl font-bold text-foreground">{t('reports.title')}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Report Configuration */}
        <div className="bg-card rounded-xl border border-border shadow-sm p-6 lg:col-span-1 h-fit">
          <h2 className="text-lg font-bold border-b border-border pb-2 mb-4">
            {t('reports.generateReport')}
          </h2>
          
          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                {t('reports.reportType')} <span className="text-destructive">*</span>
              </label>
              <select
                required
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as ReportRequest['report_type'])}
                className="w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
              >
                {reportTypes.map(type => (
                  <option key={type} value={type}>{t(`reports.types.${type}`, type)}</option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-border">
              <label className="block text-sm font-medium text-foreground mb-3">
                {t('reports.dateRange')} <span className="text-destructive">*</span>
              </label>
              
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <select 
                    className="w-full text-sm border border-input rounded-md px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary/50"
                    onChange={(e) => {
                      const fy = financialYears.find(f => f.value === e.target.value);
                      if (fy) {
                        setStartDate(fy.startDate);
                        setEndDate(fy.endDate);
                      }
                    }}
                  >
                    <option value="">{t('reports.selectFinancialYear')}...</option>
                    {financialYears.map(fy => (
                      <option key={fy.value} value={fy.value}>{fy.label}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-center text-xs text-muted-foreground uppercase">
                  {t('reports.orCustomRange')}
                </div>

                <div>
                  <label className="block text-xs text-muted-foreground mb-1">{t('reports.startDate')}</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">{t('reports.endDate')}</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 bg-background"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 flex flex-col gap-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="w-full flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground rounded-md shadow-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                <FileText className="w-4 h-4 mr-2" />
                {t('reports.generatePreview')}
              </button>
              
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload('pdf')}
                  disabled={isGenerating || !selectedType || !startDate || !endDate}
                  className="w-full flex items-center justify-center px-4 py-2 bg-card border border-input text-foreground rounded-md shadow-sm hover:bg-muted transition-colors disabled:opacity-50"
                >
                  <Download className="w-4 h-4 mr-2" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload('excel')}
                  disabled={isGenerating || !selectedType || !startDate || !endDate}
                  className="w-full flex items-center justify-center px-4 py-2 bg-card border border-input text-foreground rounded-md shadow-sm hover:bg-muted transition-colors disabled:opacity-50"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Excel
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Report Preview */}
        <div className="bg-card rounded-xl border border-border shadow-sm p-6 lg:col-span-2 min-h-[500px]">
          <div className="flex justify-between items-center border-b border-border pb-2 mb-4">
            <h2 className="text-lg font-bold">{t('reports.preview')}</h2>
            {generatedReport && (
              <span className="text-xs text-muted-foreground">
                <Calendar className="w-3 h-3 inline mr-1" />
                Generated: {new Date(generatedReport.generated_at).toLocaleString()}
              </span>
            )}
          </div>

          {!generatedReport ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-muted-foreground opacity-60">
              <FileText className="w-16 h-16 mb-4" />
              <p>{t('reports.previewPlaceholder')}</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center pb-4 border-b border-border">
                <h3 className="text-xl font-bold uppercase tracking-wider">{t(`reports.types.${generatedReport.report_type}`, generatedReport.report_type)}</h3>
              </div>
              
              <div className="bg-muted/30 rounded-lg p-8 flex flex-col items-center justify-center text-center">
                <FileText className="w-12 h-12 text-primary mb-3" />
                <h4 className="font-medium text-foreground mb-1">{t('reports.generatedSuccessfully')}</h4>
                <p className="text-sm text-muted-foreground mb-4">{t('reports.readyToDownload')}</p>
                <a 
                  href={generatedReport.file_url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 transition-colors inline-flex items-center"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {t('reports.downloadReport')}
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
