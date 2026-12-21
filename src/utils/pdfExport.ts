import type { University } from '../types/index.ts';
import { formatCurrency, getExpectedNepaliFeeSummary } from './matching.ts';

export const DEFAULT_COMPARISON_PDF_FILENAME = 'UniKhoj-University-Comparison-2026.pdf';

export interface ComparisonPdfRowData {
  category: string;
  values: string[];
}

export interface ComparisonPdfReportData {
  filename: string;
  title: string;
  subtitle: string;
  generatedAt: string;
  helpline: string;
  email: string;
  office: string;
  currency: 'INR' | 'NPR';
  universities: {
    id: string;
    name: string;
    shortName: string;
    location: string;
    naacGrade: string;
    nirfRanking: string;
    tuitionRangeINR: string;
    tuitionRangeNPR: string;
    hostelSummary: string;
    placementSummary: string;
  }[];
  comparisonRows: ComparisonPdfRowData[];
}

/**
 * Builds structured, deterministic comparison report data for PDF generation and print views.
 */
export function buildComparisonReportData(
  comparedUnis: University[],
  currency: 'INR' | 'NPR' = 'INR'
): ComparisonPdfReportData {
  const safeUnis = comparedUnis.slice(0, 3);

  const universities = safeUnis.map((u) => {
    const feeSummary = getExpectedNepaliFeeSummary(u);

    return {
      id: u.id,
      name: u.name,
      shortName: u.shortName || u.name,
      location: `${u.city}, ${u.state}`,
      naacGrade: `NAAC ${u.naacGrade}`,
      nirfRanking: u.nirfRanking ? `NIRF #${u.nirfRanking}` : 'UGC Approved',
      tuitionRangeINR: feeSummary.expectedAnnualTuitionText.replace(/₹/g, 'Rs. '),
      tuitionRangeNPR: feeSummary.expectedAnnualTuitionText.replace(/₹/g, 'Rs. '),
      hostelSummary: feeSummary.singleLinePackagePillText.replace(/₹/g, 'Rs. '),
      placementSummary: `Avg: Rs. ${u.placementStats.averagePackageLPA} LPA | Highest: Rs. ${u.placementStats.highestDomesticPackageLPA || u.placementStats.highestPackageLPA} LPA`,
    };
  });

  const comparisonRows: ComparisonPdfRowData[] = [
    {
      category: '1. Accreditation & Rank',
      values: safeUnis.map(
        (u) =>
          `NAAC ${u.naacGrade} | ${u.nirfRanking ? `NIRF #${u.nirfRanking}` : 'UGC Approved'} (${u.type})`
      ),
    },
    {
      category: '2. Expected Annual Fee (INR)',
      values: safeUnis.map((u) => {
        const feeSummary = getExpectedNepaliFeeSummary(u);
        return feeSummary.expectedAnnualTuitionText.replace(/₹/g, 'Rs. ');
      }),
    },
    {
      category: '3. Expected 4-Yr Package (with Hostel)',
      values: safeUnis.map((u) => {
        const feeSummary = getExpectedNepaliFeeSummary(u);
        return feeSummary.singleLinePackagePillText.replace(/₹/g, 'Rs. ');
      }),
    },
    {
      category: '4. Expected Hostel & Mess (Annual)',
      values: safeUnis.map(
        (u) =>
          `Non-AC: ~${formatCurrency(u.hostelFeesAnnualINR.nonAc, currency)}/yr | AC: ~${formatCurrency(u.hostelFeesAnnualINR.ac, currency)}/yr`
      ),
    },
    {
      category: '5. Nepali Students & Equivalence',
      values: safeUnis.map(
        (u) =>
          `${u.nepalSupport.nepaliStudentCount}+ Nepali Students | ${
            u.nepalSupport.equivalenceSupport ? 'TU Equivalence Verified' : 'Equivalence Support'
          }`
      ),
    },
    {
      category: '6. Placements & Highest CTC',
      values: safeUnis.map(
        (u) =>
          `Avg: Rs. ${u.placementStats.averagePackageLPA} LPA | Highest: Rs. ${
            u.placementStats.highestDomesticPackageLPA || u.placementStats.highestPackageLPA
          } LPA`
      ),
    },
    {
      category: '7. Key Courses & Scholarships',
      values: safeUnis.map((u) => {
        const degrees = u.courses.slice(0, 4).map((c) => c.degree).join(', ');
        const sch = u.scholarshipsAvailable[0] || 'Up to 50% SAARC Merit Waiver';
        return `${degrees} | ${sch}`;
      }),
    },
  ];

  return {
    filename: DEFAULT_COMPARISON_PDF_FILENAME,
    title: 'UniKhoj — Official Indian University Comparison Report',
    subtitle: 'One Dream | One Journey | One Khoj • Verified Nepali Student Admissions & SAARC Scholarship Desk',
    generatedAt: new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    helpline: '+977 980-5007407',
    email: 'unikhoj.hq@gmail.com',
    office: 'Birgunj Head Office, Nepal',
    currency,
    universities,
    comparisonRows,
  };
}

/**
 * Generates a high-resolution vector + table PDF using jsPDF and triggers download of
 * `UniKhoj-University-Comparison.pdf`. Works reliably even when external images have CORS
 * restrictions or CSS uses modern color spaces.
 */
async function generateStructuredVectorComparisonPdf(
  report: ComparisonPdfReportData
): Promise<boolean> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const margin = 12;

  // 1. Branded Navy Header Banner (#0B2545)
  doc.setFillColor(10, 25, 47);
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Orange Brand Accent Pill (#F97316)
  doc.setFillColor(249, 115, 22);
  doc.roundedRect(margin, 6, 34, 8, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('UniKhoj NP', margin + 4, 11.5);

  // Main Report Title & Subtitle
  doc.setFontSize(14);
  doc.text(report.title, margin + 38, 11.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(report.subtitle, margin + 38, 17);
  doc.text(
    `All Fees in Indian Rupees (INR)  |  Generated: ${report.generatedAt}`,
    margin + 38,
    22.5
  );

  // Right-side Contact Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Helpline: ${report.helpline}`, pageWidth - margin, 10, { align: 'right' });
  doc.text(`Email: ${report.email}`, pageWidth - margin, 15.5, { align: 'right' });
  doc.text(report.office, pageWidth - margin, 21, { align: 'right' });

  // 2. University Column Headers
  let y = 34;
  const labelColWidth = 58;
  const colCount = Math.max(1, report.universities.length);
  const uniColWidth = (pageWidth - margin * 2 - labelColWidth) / colCount;

  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, labelColWidth, 18, 'FD');
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('EVALUATION PARAMETER', margin + 4, y + 10.5);

  report.universities.forEach((uni, idx) => {
    const colX = margin + labelColWidth + idx * uniColWidth;
    doc.setFillColor(238, 242, 255);
    doc.setDrawColor(199, 210, 254);
    doc.rect(colX, y, uniColWidth, 18, 'FD');

    doc.setTextColor(10, 25, 47);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const titleLines = doc.splitTextToSize(uni.name, uniColWidth - 6);
    doc.text(titleLines[0] || uni.shortName, colX + 3, y + 7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`${uni.location} • ${uni.naacGrade} • ${uni.nirfRanking}`, colX + 3, y + 13.5);
  });

  y += 18;

  // 3. Comparison Rows
  report.comparisonRows.forEach((row, rowIdx) => {
    const rowHeight = 17;
    if (y + rowHeight > pageHeight - 18) {
      doc.addPage();
      y = 16;
    }

    // Alternating row fill
    const isEven = rowIdx % 2 === 0;
    doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, labelColWidth, rowHeight, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    const catLines = doc.splitTextToSize(row.category.replace(/₹/g, 'Rs. '), labelColWidth - 6);
    doc.text(catLines.slice(0, 2), margin + 3, y + 7);

    row.values.forEach((val, colIdx) => {
      const colX = margin + labelColWidth + colIdx * uniColWidth;
      doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
      doc.setDrawColor(226, 232, 240);
      doc.rect(colX, y, uniColWidth, rowHeight, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(15, 23, 42);
      const cleanVal = val.replace(/₹/g, 'Rs. ').replace(/✓/g, 'Verified:');
      const valLines = doc.splitTextToSize(cleanVal, uniColWidth - 6);
      doc.text(valLines.slice(0, 3), colX + 3, y + 6.5);
    });

    y += rowHeight;
  });

  // 4. Footer Bar
  doc.setFillColor(10, 25, 47);
  doc.rect(0, pageHeight - 12, pageWidth, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(
    `UniKhoj Official Comparison Report • Birgunj Head Office (${report.helpline}) • ${report.email} • https://unikhoj.com`,
    pageWidth / 2,
    pageHeight - 4.5,
    { align: 'center' }
  );

  doc.save(report.filename);
  return true;
}

/**
 * Exports `#comparison-capture-area` and comparison data to `UniKhoj-University-Comparison.pdf`.
 * Uses html2canvas + jsPDF when available, falls back seamlessly to structured vector jsPDF
 * generation, and finally to `window.print()` if file downloads are blocked.
 */
export async function exportUniversityComparisonPdf(options: {
  captureElementId?: string;
  comparedUnis: University[];
  currency: 'INR' | 'NPR';
}): Promise<{ method: 'pdf-download' | 'print-fallback'; filename: string }> {
  const {
    captureElementId = 'comparison-capture-area',
    comparedUnis,
    currency,
  } = options;

  const report = buildComparisonReportData(comparedUnis, currency);

  try {
    const captureEl =
      typeof document !== 'undefined' ? document.getElementById(captureElementId) : null;

    if (captureEl) {
      try {
        const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
          import('html2canvas'),
          import('jspdf'),
        ]);

        const canvas = await html2canvas(captureEl, {
          scale: 2,
          useCORS: true,
          allowTaint: false,
          backgroundColor: '#ffffff',
          logging: false,
          ignoreElements: (el) => el.classList?.contains('no-print') ?? false,
          onclone: (clonedDoc, clonedNode) => {
            // Unhide print-only report header inside the cloned capture node
            const printHeaders = clonedNode.querySelectorAll('[data-testid="compare-print-report-header"]');
            printHeaders.forEach((h) => {
              (h as HTMLElement).style.display = 'block';
              h.classList.remove('hidden');
            });
            // Sanitize any oklch/oklab/color-mix functions in <style> tags so html2canvas never fails
            const styleTags = clonedDoc.querySelectorAll('style');
            styleTags.forEach((styleTag) => {
              if (styleTag.textContent) {
                styleTag.textContent = styleTag.textContent
                  .replace(/oklch\([^)]+\)/g, '#1e293b')
                  .replace(/oklab\([^)]+\)/g, '#1e293b')
                  .replace(/color-mix\([^)]+\)/g, '#f8fafc');
              }
            });
          },
        });

        if (canvas && canvas.width > 0 && canvas.height > 0) {
          const imgData = canvas.toDataURL('image/png');
          const pdf = new jsPDF({
            orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
            unit: 'mm',
            format: 'a4',
          });

          const pageWidth = pdf.internal.pageSize.getWidth();
          const pageHeight = pdf.internal.pageSize.getHeight();
          const margin = 8;
          const usableWidth = pageWidth - margin * 2;
          const renderedHeight = (canvas.height * usableWidth) / canvas.width;

          if (renderedHeight <= pageHeight - margin * 2) {
            pdf.addImage(imgData, 'PNG', margin, margin, usableWidth, renderedHeight);
          } else {
            // Fit proportionally onto page or span pages cleanly
            let heightLeft = renderedHeight;
            let position = margin;
            pdf.addImage(imgData, 'PNG', margin, position, usableWidth, renderedHeight);
            heightLeft -= pageHeight - margin * 2;
            while (heightLeft > 5) {
              position = heightLeft - renderedHeight + margin;
              pdf.addPage();
              pdf.addImage(imgData, 'PNG', margin, position, usableWidth, renderedHeight);
              heightLeft -= pageHeight - margin * 2;
            }
          }

          pdf.save(report.filename);
          return { method: 'pdf-download', filename: report.filename };
        }
      } catch {
        // Fall through to structured vector jsPDF generator below
      }
    }

    // Reliable structured vector jsPDF download (never fails on CORS or CSS color functions)
    await generateStructuredVectorComparisonPdf(report);
    return { method: 'pdf-download', filename: report.filename };
  } catch {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
    return { method: 'print-fallback', filename: report.filename };
  }
}
