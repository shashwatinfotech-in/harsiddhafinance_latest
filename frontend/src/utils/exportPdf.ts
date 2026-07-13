import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

interface ExportPDFOptions {
  elementId: string;
  filename: string;
  orientation?: 'portrait' | 'landscape';
  paperSize?: 'a4';
  margin?: number; // in mm
}

/**
 * Helper to dynamically convert unsupported CSS Color Level 4 (oklch, oklab)
 * to RGBA using the browser's native 2D canvas API. html2canvas will crash otherwise.
 */
const colorToRgba = (colorStr: string): string => {
  if (!colorStr || (!colorStr.includes('oklch') && !colorStr.includes('oklab') && !colorStr.includes('color('))) {
    return colorStr;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return colorStr;
  
  ctx.fillStyle = colorStr;
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  return `rgba(${data[0]}, ${data[1]}, ${data[2]}, ${data[3] / 255})`;
};

/**
 * Iterates through all elements in the target and forces their computed unsupported
 * colors into inline RGBA styles. Returns a cleanup function to restore the DOM.
 */
const sanitizeColorsForHtml2Canvas = (element: HTMLElement): (() => void) => {
  const originalStyles = new Map<HTMLElement, string | null>();
  const elements = [element, ...Array.from(element.querySelectorAll('*'))] as HTMLElement[];
  
  const propertiesToCheck = [
    'color',
    'backgroundColor',
    'borderColor',
    'borderTopColor',
    'borderRightColor',
    'borderBottomColor',
    'borderLeftColor',
    'outlineColor',
    'textDecorationColor',
    'fill',
    'stroke'
  ];

  elements.forEach((el) => {
    const computed = window.getComputedStyle(el);
    let needsUpdate = false;
    
    for (const prop of propertiesToCheck) {
      const val = computed[prop as any];
      if (val && (val.includes('oklch') || val.includes('oklab') || val.includes('color('))) {
        needsUpdate = true;
        break;
      }
    }

    if (needsUpdate) {
      originalStyles.set(el, el.getAttribute('style'));
      
      for (const prop of propertiesToCheck) {
        const val = computed[prop as any];
        if (val && (val.includes('oklch') || val.includes('oklab') || val.includes('color('))) {
           el.style[prop as any] = colorToRgba(val);
        }
      }
    }
  });

  return () => {
    // Restore original inline styles
    originalStyles.forEach((origStyle, el) => {
      if (origStyle !== null) {
        el.setAttribute('style', origStyle);
      } else {
        el.removeAttribute('style');
      }
    });
  };
};
/**
 * Reusable utility to export any DOM element to a multi-page PDF.
 */
export const exportElementToPDF = async ({
  elementId,
  filename,
  orientation = 'portrait',
  paperSize = 'a4',
  margin = 15,
}: ExportPDFOptions) => {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Element with id ${elementId} not found`);
  }

  // Temporarily add a class to ensure it's rendered optimally for PDF
  element.classList.add('is-pdf-export-target');

  // Convert all computed oklch/oklab colors in the DOM tree to RGB inline styles 
  // because html2canvas does not support CSS Color Level 4
  const cleanupColors = sanitizeColorsForHtml2Canvas(element);

  try {
    console.log(`Printable element found: ${elementId}`);
    console.log(`offsetWidth: ${element.offsetWidth}, offsetHeight: ${element.offsetHeight}`);

    const canvas = await html2canvas(element, {
      scale: 3,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });

    console.log(`canvas width: ${canvas.width}, canvas height: ${canvas.height}`);
    
    if (canvas.width === 0 || canvas.height === 0) {
      throw new Error(`Canvas generated with 0 dimension. Element offsetWidth: ${element.offsetWidth}, offsetHeight: ${element.offsetHeight}`);
    }

    const imgData = canvas.toDataURL('image/jpeg', 1.0);
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: paperSize,
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    
    // Calculate usable width and height accounting for margins
    const usableWidth = pdfWidth - (margin * 2);
    const usableHeight = pdfHeight - (margin * 2);

    const imgWidth = usableWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let yOffset = margin;
    let heightLeft = imgHeight;

    // First page
    pdf.addImage(imgData, 'JPEG', margin, yOffset, imgWidth, imgHeight);
    heightLeft -= usableHeight;

    // Additional pages
    while (heightLeft > 0) {
      pdf.addPage();
      yOffset -= usableHeight;
      pdf.addImage(imgData, 'JPEG', margin, yOffset, imgWidth, imgHeight);
      heightLeft -= usableHeight;
    }

    // Add page numbers
    const totalPages = pdf.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.setFontSize(10);
      pdf.setTextColor(100);
      const text = `Page ${i} of ${totalPages}`;
      pdf.text(text, pdfWidth - margin, pdfHeight - 10, { align: 'right' });
    }

    pdf.save(filename);
  } finally {
    cleanupColors();
    element.classList.remove('is-pdf-export-target');
  }
};
