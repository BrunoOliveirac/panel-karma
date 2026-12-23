/* eslint-disable @typescript-eslint/no-explicit-any */
import ExcelJS from "exceljs";

const FORMULA_INJECTION_REGEX = /^[=+\-@]/;

/**
 * Neutraliza Formula Injection (CSV/Excel Injection) prefixando com apóstrofo (')
 * qualquer string que comece com =, +, - ou @.
 */
export function sanitizeExcelCell(value: unknown): unknown {
  if (typeof value === "string" && FORMULA_INJECTION_REGEX.test(value)) {
    return `'${value}`;
  }

  return value;
}

function buildWorkbook(
  data: Record<string, any>[],
  sheetName: string,
): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(sheetName);

  if (data.length === 0) {
    return workbook;
  }

  const headers = Object.keys(data[0]);
  worksheet.columns = headers.map((header) => ({
    header: String(sanitizeExcelCell(header)),
    key: header,
  }));

  for (const row of data) {
    const sanitizedRow: Record<string, unknown> = {};

    for (const header of headers) {
      sanitizedRow[header] = sanitizeExcelCell(row[header]);
    }

    worksheet.addRow(sanitizedRow);
  }

  return workbook;
}

/**
 * Transforma dados e faz o download direto no browser (Client-side)
 */
export async function exportToExcel(
  data: Record<string, any>[],
  filename: string,
  sheetName = "Planilha1",
): Promise<void> {
  const workbook = buildWorkbook(data, sheetName);
  const buffer = await workbook.xlsx.writeBuffer();

  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${filename}.xlsx`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Caso precise gerar o buffer para enviar por API/Server Action
 */
export async function generateExcelBuffer(
  data: Record<string, any>[],
  sheetName = "Planilha1",
): Promise<Buffer> {
  const workbook = buildWorkbook(data, sheetName);
  const buffer = await workbook.xlsx.writeBuffer();

  return Buffer.from(buffer);
}
