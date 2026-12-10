import React, { useCallback, useId, useRef, useState } from "react";

import { useToggle } from "react-use";

import { WinnerIcon } from "@/infofi/WinnerIcon";
import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { isTwoStringsEqual } from "@/hooks/liquidity/utils";

import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";

import { isUndefined } from "@/utils";
import { parseRiskCSV } from "@/utils/csv";

import PredictionsCsvButton from "./PredictionsCsvButton";

interface ICsvUploadPopup {
  isOpen: boolean;
  toggleIsOpen: () => void;
}

const CsvUploadPopup: React.FC<ICsvUploadPopup> = ({
  isOpen,
  toggleIsOpen,
}) => {
  const [file, setFile] = useState<File>();
  const [parseError, setParseError] = useState<string>();
  const setRiskPredictions = useRiskPredictionStore(
    (state) => state.setRiskPredictions,
  );
  const outcomes = useRiskPredictionStore((state) => state.outcomes);

  const handleLoad = useCallback(async () => {
    try {
      if (isUndefined(file)) return;

      const csvText = await file.text();
      const records = parseRiskCSV(csvText);
      const predictions: { [key: string]: number } = {};
      // assets only: "No To All" (-2) is derived from these, and "Invalid" (-1)
      // is never predicted, so a row for either is ignored rather than written
      // into the store where it would contradict the asset predictions.
      const assets = outcomes.slice(0, -2);
      const derived = outcomes.slice(-2);
      const unknown: string[] = [];
      Object.entries(records).map(([asset, probability]) => {
        const outcomeId = assets.find((outcome) =>
          isTwoStringsEqual(outcome.outcome, asset),
        )?.outcomeId;
        if (outcomeId) {
          predictions[outcomeId] = probability;
        } else if (
          !derived.some((outcome) => isTwoStringsEqual(outcome.outcome, asset))
        ) {
          unknown.push(asset);
        }
      });
      // a misspelt asset used to be dropped without a word, so the file
      // looked loaded while part of it was not
      if (unknown.length > 0) {
        throw new Error(`Unknown asset: ${unknown.join(", ")}`);
      }
      setRiskPredictions(predictions);
      toggleIsOpen();
    } catch (err) {
      if (err instanceof Error) setParseError(err.message);
    }
  }, [file, outcomes, setRiskPredictions, toggleIsOpen]);

  const pick = (f: File | undefined) => {
    if (!f) return;
    setParseError(undefined);
    setFile(f);
  };

  return (
    <KitDialog
      isOpen={isOpen}
      onClose={toggleIsOpen}
      title="Upload CSV predictions"
      description="Each row is your yearly probability of default for one asset."
      wide
    >
      <div className="rl-csv-sample">
        <p className="rl-csv-k">Required columns</p>
        <pre>
          <span>asset,probability</span>
          {"\nLBTC,55%\nUSDF,30%\n"}
          <span>…</span>
        </pre>
      </div>
      <PredictionsCsvButton text="Download CSV template" />
      <CsvDropZone file={file} error={parseError} onFile={pick} />
      <DialogActions>
        <KitButton variant="secondary" onClick={toggleIsOpen}>
          Close
        </KitButton>
        <KitButton onClick={handleLoad} disabled={!file}>
          Load predictions
        </KitButton>
      </DialogActions>
    </KitDialog>
  );
};

/**
 * The drop zone, in Deep's look on the kit's tokens: a dashed panel that takes a dropped .csv or opens the
 * file picker; it names the chosen file, and says what went wrong in the error colour.
 */
const CsvDropZone: React.FC<{
  file?: File;
  error?: string;
  onFile: (f: File | undefined) => void;
}> = ({ file, error, onFile }) => {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hint = useId();
  return (
    <div className="rl-drop-wrap">
      <button
        type="button"
        className="rl-drop"
        data-dragging={dragging || undefined}
        data-error={error ? "" : undefined}
        aria-describedby={hint}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFile(e.dataTransfer.files?.[0]);
        }}
      >
        <WinnerIcon name="upload" size={20} />
        <b>{file ? file.name : "Drop a CSV file here"}</b>
        <span>
          {file ? "Drop another file to replace it" : "or choose one"}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept=".csv"
        hidden
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <p id={hint} className="rl-drop-msg" data-error={error ? "" : undefined}>
        {error ?? "A .csv file with the columns above."}
      </p>
    </div>
  );
};

const CsvUpload: React.FC = () => {
  const [isOpen, toggleIsOpen] = useToggle(false);
  return (
    <>
      {/* The winner's secondary button (core.css .ef-btn) */}
      <button
        type="button"
        className="ef-btn ef-btn--secondary ef-btn--sm"
        onClick={toggleIsOpen}
      >
        Upload CSV predictions
      </button>
      {isOpen ? <CsvUploadPopup {...{ isOpen, toggleIsOpen }} /> : null}
    </>
  );
};
export default CsvUpload;
