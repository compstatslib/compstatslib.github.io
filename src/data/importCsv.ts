import Papa from "papaparse";
import type { DataFrame } from "@compstats/core";

/** How a column's raw strings are parsed into a frame column. */
export type ColumnType = "numeric" | "categorical";

export interface ImportOptions {
  /** Per-column overrides of the inferred type. */
  readonly types?: Partial<Record<string, ColumnType>>;
}

export interface ImportResult {
  readonly frame: DataFrame;
  /** The type each column was parsed as (inferred, then overridden). */
  readonly types: Record<string, ColumnType>;
  /** Rows that made it into the frame. */
  readonly rowCount: number;
  /** 1-based indexes of data rows dropped as malformed. */
  readonly badRows: number[];
}

export function importCsv(text: string, options: ImportOptions = {}): ImportResult {
  if (text.trim() === "") {
    throw new RangeError("importCsv: the text holds no data");
  }
  const parsed = Papa.parse<string[]>(text.trim(), { skipEmptyLines: "greedy" });
  const [header = [], ...allRows] = parsed.data;

  const badRows: number[] = [];
  const rows = allRows.filter((row, index) => {
    const ok = row.length === header.length;
    if (!ok) badRows.push(index + 1);
    return ok;
  });

  const frame: Record<string, number[] | string[]> = {};
  const types: Record<string, ColumnType> = {};
  header.forEach((name, index) => {
    const raw = rows.map((row) => row[index] ?? "");
    const type = options.types?.[name] ?? inferType(raw);
    types[name] = type;
    frame[name] = type === "numeric" ? raw.map(toNumber) : raw;
  });

  return { frame, types, rowCount: rows.length, badRows };
}

/** The tokens read as a missing value, as R's `read.csv` reads them. */
const MISSING = new Set(["", "NA"]);

function isMissing(value: string): boolean {
  return MISSING.has(value.trim());
}

function toNumber(value: string): number {
  return isMissing(value) ? NaN : Number(value);
}

/**
 * Numeric when at least one value is present and every present value parses
 * as a number; a column of nothing but missing tokens offers no evidence, so
 * it stays categorical (mirroring the library's rule for empty columns).
 */
function inferType(raw: readonly string[]): ColumnType {
  const present = raw.filter((value) => !isMissing(value));
  const numeric =
    present.length > 0 && present.every((value) => !Number.isNaN(Number(value)));
  return numeric ? "numeric" : "categorical";
}
