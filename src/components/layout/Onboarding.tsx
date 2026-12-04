"use client";

import { useEffect } from "react";

import { useLocalStorage, useToggle } from "react-use";

import FirstVisitGuide from "@/components/Guides/FirstVisit";

import { isUndefined } from "@/utils";

/**
 * The first-visit guide, opened once per browser on whichever page someone
 * lands on (it used to live on the single home page). Same storage key as
 * before, so anyone who has already closed it is not shown it again.
 */
const Onboarding: React.FC = () => {
  const [isOpen, toggleGuide] = useToggle(false);
  const [isOnboardingDone, setOnboardingDone] = useLocalStorage<boolean>(
    "onboarding-done",
    false,
  );

  useEffect(() => {
    if (!isOnboardingDone || isUndefined(isOnboardingDone)) {
      toggleGuide(true);
    }
  }, [isOnboardingDone, toggleGuide]);

  return (
    <FirstVisitGuide
      isVisible={isOpen}
      closeGuide={() => {
        setOnboardingDone(true);
        toggleGuide(false);
      }}
    />
  );
};

export default Onboarding;
