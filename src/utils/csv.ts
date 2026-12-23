import Papa from "papaparse";

import { PredictionMarket } from "@/store/markets";

import marketFromName from "./marketIdFromName";

import { formatWithPrecision } from ".";

export const parseMarketCSV = (csvText: string): Record<string, number> => {
  const parsed = Papa.parse<{ marketName: string; score: string }>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    const firstError = parsed.errors[0];
    throw new Error(unreadable(firstError?.row));
  }

  const rows = parsed.data;
  const fields = parsed.meta.fields;

  if (rows.length === 0) {
    throw new Error("CSV must have at least a header row and one data row");
  }

  // Check for required columns (matches original strict validation)
  if (!fields || fields.length !== 2) {
    throw new Error("CSV must have exactly 2 columns: marketName, score");
  }

  if (!fields.includes("marketName") || !fields.includes("score")) {
    throw new Error("CSV must have columns: marketName, score");
  }

  const result: Record<string, number> = {};

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;

    const marketName = String(row.marketName ?? "").trim();
    const scoreStr = String(row.score ?? "").trim();

    if (!marketName || !scoreStr) {
      throw new Error(`Row ${i + 2}: All columns must have values`);
    }
    const market = marketFromName(marketName);

    if (!market) {
      throw new Error(`Row ${i + 2}: No market found named: ${marketName}`);
    }

    const marketId = market.marketId;

    // Validate score
    const score = parseFloat(scoreStr);
    if (isNaN(score)) {
      throw new Error(
        `Row ${i + 2}: Score "${scoreStr}" is not a valid number`,
      );
    }

    if (score < 0) {
      throw new Error(`Row ${i + 2}: Score cannot be negative`);
    }

    const maxScore = formatWithPrecision(
      market.maxValue * market.precision,
      market.precision,
    );
    if (score > +maxScore) {
      throw new Error(
        `Row ${i + 2}: Score cannot be greater than the max value of ${maxScore}`,
      );
    }

    result[marketId] = Math.round(score * market.precision);
  }

  if (Object.values(result).length === 0) {
    throw new Error("CSV contains no valid data rows");
  }

  return result;
};

/** The CSV reader's own message is technical: the row is what helps */
const unreadable = (row?: number) =>
  `${row != null ? `Row ${row + 1} of the file` : "The file"} could not be read. Compare it with the template and try again.`;

export const parseRiskCSV = (csvText: string): Record<string, number> => {
  const parsed = Papa.parse<{ asset: string; probability: string }>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  if (parsed.errors.length > 0) {
    const firstError = parsed.errors[0];
    throw new Error(unreadable(firstError?.row));
  }

  const rows = parsed.data;
  const fields = parsed.meta.fields;

  if (rows.length === 0) {
    throw new Error("CSV must have at least a header row and one data row");
  }

  // Check for required columns (matches original strict validation)
  if (!fields || fields.length !== 2) {
    throw new Error("CSV must have exactly 2 columns: asset, probability");
  }

  if (!fields.includes("asset") || !fields.includes("probability")) {
    throw new Error("CSV must have columns: asset, probability");
  }

  const result: Record<string, number> = {};

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;

    const asset = String(row.asset ?? "").trim();
    const probabilityStr = String(row.probability ?? "").trim();

    if (!asset || !probabilityStr) {
      throw new Error(`Row ${i + 2}: All columns must have values`);
    }
    // Validate probability. "55%" is a percentage, a bare number is a
    // fraction of 1 (which is what the export writes). parseFloat used to
    // drop the "%" silently, turning "0.5%" into a 50% prediction.
    const isPercent = probabilityStr.endsWith("%");
    const numberStr = isPercent
      ? probabilityStr.slice(0, -1).trim()
      : probabilityStr;
    const parsedNumber = numberStr === "" ? NaN : Number(numberStr);
    if (isNaN(parsedNumber)) {
      throw new Error(
        `Row ${i + 2}: Probability "${probabilityStr}" is not a valid number`,
      );
    }
    const probability = isPercent ? parsedNumber / 100 : parsedNumber;

    if (probability < 0) {
      throw new Error(`Row ${i + 2}: Probability cannot be negative`);
    }

    const maxProbability = 1;
    if (probability > maxProbability) {
      throw new Error(
        `Row ${i + 2}: Probability cannot be greater than ${maxProbability} (or 100%)`,
      );
    }

    result[asset] = probability;
  }

  if (Object.values(result).length === 0) {
    throw new Error("CSV contains no valid data rows");
  }

  return result;
};

export function generateMarketCsv(markets: Record<string, PredictionMarket>) {
  const data = Object.values(markets).map((market) => ({
    marketName: market.name,
    score: formatWithPrecision(
      market.prediction ?? market.marketEstimate ?? 0,
      market.precision,
    ),
  }));

  return Papa.unparse(data, {
    columns: ["marketName", "score"],
  });
}

export function downloadCsvFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
