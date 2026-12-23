import ExcelJS from "exceljs";
import {
  exportToExcel,
  generateExcelBuffer,
  sanitizeExcelCell,
} from "./base-xlsx.service";

describe("base-xlsx.service", () => {
  describe("sanitizeExcelCell", () => {
    it("prefixes strings starting with formula triggers (=, +, -, @)", () => {
      expect(sanitizeExcelCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
      expect(sanitizeExcelCell("+1+1")).toBe("'+1+1");
      expect(sanitizeExcelCell("-2+3")).toBe("'-2+3");
      expect(sanitizeExcelCell("@SUM(1+1)")).toBe("'@SUM(1+1)");
    });

    it("leaves safe strings and non-string values unchanged", () => {
      expect(sanitizeExcelCell("Acme Corp")).toBe("Acme Corp");
      expect(sanitizeExcelCell("a=b")).toBe("a=b");
      expect(sanitizeExcelCell(42)).toBe(42);
      expect(sanitizeExcelCell(true)).toBe(true);
      expect(sanitizeExcelCell(null)).toBeNull();
      expect(sanitizeExcelCell(undefined)).toBeUndefined();
    });
  });

  describe("generateExcelBuffer", () => {
    it("generates a valid xlsx buffer with sanitized formula cells", async () => {
      const buffer = await generateExcelBuffer(
        [
          { Name: "=CMD|' /C calc'!A0", Notes: "+1+1", Safe: "Normal" },
          { Name: "-danger", Notes: "@HYPERLINK()", Safe: "Ok" },
        ],
        "Clients",
      );

      expect(Buffer.isBuffer(buffer)).toBe(true);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

      const sheet = workbook.getWorksheet("Clients");
      expect(sheet).toBeDefined();
      expect(sheet?.getRow(1).values).toEqual([undefined, "Name", "Notes", "Safe"]);
      expect(sheet?.getRow(2).values).toEqual([
        undefined,
        "'=CMD|' /C calc'!A0",
        "'+1+1",
        "Normal",
      ]);
      expect(sheet?.getRow(3).values).toEqual([
        undefined,
        "'-danger",
        "'@HYPERLINK()",
        "Ok",
      ]);
    });
  });

  describe("exportToExcel", () => {
    it("creates a download link and revokes the object URL", async () => {
      const createObjectURL = jest.fn().mockReturnValue("blob:mock-url");
      const revokeObjectURL = jest.fn();
      const clickSpy = jest
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(() => {});

      Object.defineProperty(URL, "createObjectURL", {
        value: createObjectURL,
        writable: true,
      });
      Object.defineProperty(URL, "revokeObjectURL", {
        value: revokeObjectURL,
        writable: true,
      });

      await exportToExcel([{ Name: "=1+1" }], "clients");

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");

      clickSpy.mockRestore();
    });
  });
});

