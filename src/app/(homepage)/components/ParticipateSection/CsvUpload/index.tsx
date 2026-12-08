import React, { useCallback, useState } from "react";

import { Button, FileUploader, Modal } from "@kleros/ui-components-library";
import clsx from "clsx";
import { useToggle } from "react-use";

import { useRiskPredictionStore } from "@/store/riskMarketStore";

import { isTwoStringsEqual } from "@/hooks/liquidity/utils";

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

  return (
    <Modal
      className="relative h-fit w-full overflow-x-hidden p-8 md:w-162.5"
      onOpenChange={toggleIsOpen}
      {...{ isOpen }}
    >
      <div className="flex size-full flex-col justify-center gap-6">
        <h2 className="text-klerosUIComponentsPrimaryText w-full text-center text-2xl font-semibold">
          Upload CSV predictions
        </h2>
        <div
          className={clsx(
            "bg-klerosUIComponentsMediumBlue rounded-base w-full px-4 pt-3 pb-4.5",
            "flex flex-col gap-2",
          )}
        >
          <h3 className="text-klerosUIComponentsPrimaryText text-sm font-medium">
            Required CSV File
          </h3>
          <div
            className={clsx(
              "border-klerosUIComponentsPrimaryText rounded-base bg-klerosUIComponentsLightBlue border p-4 pb-5",
              "flex w-full flex-1 flex-col",
            )}
          >
            <span className="text-klerosUIComponentsSecondaryText text-sm">
              asset,probability
            </span>
            <span className="text-klerosUIComponentsPrimaryText text-sm">
              LBTC,55%
            </span>
            <span className="text-klerosUIComponentsPrimaryText text-sm">
              USDF,30%
            </span>
            <span className="text-klerosUIComponentsSecondaryText text-sm">
              ...
            </span>
          </div>
          <span className="text-klerosUIComponentsPrimaryText text-sm">
            {"Each row is your yearly probability of default for one asset."}
          </span>
        </div>
        <PredictionsCsvButton text="Download CSV Template" />
        <FileUploader
          className="w-full [&_small]:top-0 [&_small]:text-sm"
          callback={(file) => {
            setParseError(undefined);
            setFile(file);
          }}
          acceptedFileTypes={[".csv"]}
          selectedFile={file}
          msg={parseError ?? "Required CSV File"}
          variant={parseError ? "error" : "info"}
        />
        <div className="mt-7.5 flex w-full flex-row justify-center gap-3.5 max-md:flex-col-reverse">
          <Button text="Close" variant="secondary" onPress={toggleIsOpen} />
          <Button text="Load Predictions" onPress={handleLoad} />
        </div>
      </div>
    </Modal>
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
