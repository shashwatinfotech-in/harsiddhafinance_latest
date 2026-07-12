import { utils, writeFile } from 'xlsx';
import type { ReportColumn } from '@/contracts/report.contract';

const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

const numericKeyPattern = /(count|total|amount|principal|balance|interest|outstanding|collected|capital|rate|records|days|paid|disbursed|withdrawn|deployed)/i;

const parseReportDate = (value: string) => {
  const fullMatch = value.match(/^(\d{2})\s([A-Za-z]{3})\s(\d{4})(?:,?\s(\d{2}):(\d{2})\s(AM|PM))?$/);
  if (!fullMatch) {
    return null;
  }

  const [, dayText, monthText, yearText, hourText, minuteText, meridiem] = fullMatch;
  const month = MONTHS[monthText as keyof typeof MONTHS];
  if (month === undefined) {
    return null;
  }

  const day = Number(dayText);
  const year = Number(yearText);
  const hour = hourText ? Number(hourText) : 0;
  const minute = minuteText ? Number(minuteText) : 0;
  const normalizedHour = meridiem
    ? (hour % 12) + (meridiem === 'PM' ? 12 : 0)
    : hour;

  return new Date(year, month, day, normalizedHour, minute);
};

const toExcelValue = (key: string, value: any) => {
  if (typeof value === 'number') {
    return { value, type: 'n' as const, format: 'General' };
  }

  if (value instanceof Date) {
    return { value, type: 'd' as const, format: 'dd mmm yyyy' };
  }

  const text = value == null ? '' : String(value).trim();
  if (!text) {
    return { value: '', type: 's' as const, format: 'General' };
  }

  const currencyMatch = text.match(/^₹\s?(-?[\d,]+(?:\.\d+)?)$/);
  if (currencyMatch) {
    return { value: Number(currencyMatch[1].replace(/,/g, '')), type: 'n' as const, format: '₹#,##0.00' };
  }

  const percentMatch = text.match(/^(-?[\d,]+(?:\.\d+)?)%$/);
  if (percentMatch) {
    return { value: Number(percentMatch[1].replace(/,/g, '')) / 100, type: 'n' as const, format: '0.00%' };
  }

  const dateValue = parseReportDate(text);
  if (dateValue) {
    const hasTime = /\d{2}:\d{2}\s(?:AM|PM)$/.test(text);
    return {
      value: dateValue,
      type: 'd' as const,
      format: hasTime ? 'dd mmm yyyy, hh:mm AM/PM' : 'dd mmm yyyy',
    };
  }

  const plainNumber = text.match(/^-?\d+(?:\.\d+)?$/);
  if (plainNumber && numericKeyPattern.test(key)) {
    return { value: Number(text), type: 'n' as const, format: '0.00' };
  }

  return { value: text, type: 's' as const, format: 'General' };
};

const createPrintTarget = (element: HTMLElement, title: string) => {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '210mm';
  iframe.style.height = '297mm';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument;
  if (!iframeDoc) {
    throw new Error('Unable to create print surface');
  }

  const stylesheetMarkup = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
    .map((node) => node.outerHTML)
    .join('\n');

  iframeDoc.open();
  iframeDoc.write(`
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>${title}</title>
        ${stylesheetMarkup}
        <style>
          html, body {
            margin: 0;
            padding: 0;
            background: #ffffff;
          }
        </style>
      </head>
      <body class="report-print-body"></body>
    </html>
  `);
  iframeDoc.close();

  const clone = element.cloneNode(true) as HTMLElement;
  iframeDoc.body.appendChild(clone);

  return { iframe, iframeDoc };
};

/**
 * Export tabular data to an Excel file (.xlsx)
 */
export const exportToExcel = (
  data: any[], 
  columns: ReportColumn[], 
  reportTitle: string,
  filename: string
) => {
  if (!data || data.length === 0) return;

  // 1. Map data to header labels instead of raw keys
  const formattedData = data.map((row) => {
    const newRow: any = {};
    columns.forEach((col) => {
      newRow[col.header] = row[col.key];
    });
    return newRow;
  });

  // 2. Create worksheet
  const worksheet = utils.json_to_sheet(formattedData);

  // 2a. Normalize cell types so numeric/date values remain native Excel values.
  data.forEach((row, rowIndex) => {
    columns.forEach((col, colIndex) => {
      const excelValue = toExcelValue(col.key, row[col.key]);
      const address = utils.encode_cell({ r: rowIndex + 1, c: colIndex });
      worksheet[address] = { t: excelValue.type, v: excelValue.value, z: excelValue.format };
    });
  });
  
  // 3. Auto-size columns based on content
  const colWidths = columns.map(col => {
    const maxContentLength = Math.max(
      col.header.length,
      ...data.map(row => {
        const val = row[col.key];
        return val ? val.toString().length : 0;
      })
    );
    return { wch: Math.min(maxContentLength + 5, 50) }; // cap width at 50
  });
  worksheet['!cols'] = colWidths;

  // 4. Create workbook and append sheet
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, worksheet, reportTitle.substring(0, 31)); // Excel sheet name limit

  // 5. Download
  writeFile(workbook, `${filename}.xlsx`);
};

/**
 * Open the browser print dialog for a dedicated report document.
 * Users can print directly or choose "Save as PDF" for vector-sharp output.
 */
export const exportToPDF = async (
  elementId: string, 
  filename: string
) => {
  const element = document.getElementById(elementId);
  if (!element) return;
  const { iframe, iframeDoc } = createPrintTarget(element as HTMLElement, filename);
  
  try {
    await new Promise<void>((resolve) => {
      const images = Array.from(iframeDoc.images);
      if (images.length === 0) {
        resolve();
        return;
      }

      let remaining = images.length;
      const done = () => {
        remaining -= 1;
        if (remaining <= 0) {
          resolve();
        }
      };

      images.forEach((img) => {
        if (img.complete) {
          done();
          return;
        }

        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
      });
    });

    await new Promise((resolve) => window.setTimeout(resolve, 150));

    const printWindow = iframe.contentWindow;
    if (!printWindow) {
      throw new Error('Unable to access print window');
    }

    printWindow.focus();
    printWindow.print();
  } catch (error) {
    console.error("PDF Export failed:", error);
    throw error;
  } finally {
    window.setTimeout(() => iframe.remove(), 1000);
  }
};
