"use client";
import React, { useState } from "react";

import { TextField } from "@kleros/ui-components-library";
import { useQueryClient } from "@tanstack/react-query";

import { useSignIn } from "@/hooks/subscription/useSignIn";
import { useSubscribe } from "@/hooks/subscription/useSubscribe";
import {
  SubscriptionStatus,
  useSubscriptionStatus,
} from "@/hooks/subscription/useSubscriptionStatus";
import { useOpenConnect } from "@/hooks/useOpenConnect";

import GnosisAction from "@/components/GnosisAction";
import { KitButton, KitDialog } from "@/components/KitDialog";
import { StateBox, Wait } from "@/components/StateBox";
import { againLabel, TxProgress } from "@/components/TxStatus";

import { txOutcome } from "@/utils/txProblem";
import { WalletStopError } from "@/utils/walletGuard";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

interface IEmailUpdatesModal {
  isOpen: boolean;
  toggleIsOpen: () => void;
}

const EmailUpdatesModal: React.FC<IEmailUpdatesModal> = ({
  isOpen,
  toggleIsOpen,
}) => {
  const { status, user } = useSubscriptionStatus();
  const signIn = useSignIn();
  const { subscribe, unsubscribe, resendVerification } = useSubscribe();
  const queryClient = useQueryClient();
  const { openConnect } = useOpenConnect();

  // null = untouched, so the saved email stays prefilled even if it
  // loads after the modal opened
  const [emailInput, setEmailInput] = useState<string | null>(null);
  const [isEditingEmail, setIsEditingEmail] = useState(false);

  const currentEmail = user?.email ?? null;
  const email = (emailInput ?? currentEmail ?? "").trim();
  const isEmailValid =
    EMAIL_REGEX.test(email) && email.length <= MAX_EMAIL_LENGTH;

  const isMutating =
    subscribe.isPending ||
    unsubscribe.isPending ||
    resendVerification.isPending;

  const handleSubscribe = () => {
    unsubscribe.reset();
    resendVerification.reset();
    // a failure is said by `notSaved`
    subscribe.mutate(
      {
        email,
        currentEmail,
        currentEmailVerified: user?.email_verified ?? false,
      },
      { onSuccess: () => setIsEditingEmail(false) },
    );
  };

  const handleUnsubscribe = () => {
    subscribe.reset();
    resendVerification.reset();
    unsubscribe.mutate(undefined, {
      onSuccess: () => setIsEditingEmail(false),
    });
  };

  const [isReadingAgain, setIsReadingAgain] = useState(false);
  const readAgain = async () => {
    setIsReadingAgain(true);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["seerUser"] }),
      queryClient.invalidateQueries({ queryKey: ["seerFavorites"] }),
    ]);
    setIsReadingAgain(false);
  };

  const failed = [subscribe, unsubscribe, resendVerification].some(
    ({ isError }) => isError,
  );
  const notSaved =
    failed && !isMutating ? (
      <StateBox follow kind="failed" title="That was not saved">
        {resendVerification.isError
          ? "The email was not sent. Please try again."
          : "Nothing was changed. Please try again."}
      </StateBox>
    ) : null;

  const emailForm = (
    <div className="flex flex-col gap-4">
      <TextField
        type="email"
        label="Email"
        placeholder="you@example.com"
        value={emailInput ?? currentEmail ?? ""}
        onChange={setEmailInput}
        variant={email.length > 0 && !isEmailValid ? "error" : undefined}
        message={
          email.length > 0 && !isEmailValid
            ? "Please enter a valid email."
            : undefined
        }
        className="w-full"
      />
      <div className="rl-dialog-foot">
        {isEditingEmail ? (
          <KitButton
            variant="secondary"
            disabled={isMutating}
            onClick={() => {
              setIsEditingEmail(false);
              setEmailInput(null);
            }}
          >
            Cancel
          </KitButton>
        ) : null}
        <KitButton
          disabled={!isEmailValid || isMutating}
          loading={subscribe.isPending}
          onClick={handleSubscribe}
        >
          {isEditingEmail ? "Save" : "Subscribe"}
        </KitButton>
      </div>
      {notSaved}
    </div>
  );

  const manageButtons = (
    <div className="rl-dialog-foot">
      <KitButton
        variant="secondary"
        disabled={isMutating}
        onClick={() => setIsEditingEmail(true)}
      >
        Change email
      </KitButton>
      <KitButton
        variant="secondary"
        disabled={isMutating}
        loading={unsubscribe.isPending}
        onClick={handleUnsubscribe}
      >
        Unsubscribe
      </KitButton>
    </div>
  );

  const renderContent = () => {
    switch (status) {
      case SubscriptionStatus.DISCONNECTED:
        return (
          <div className="flex flex-col items-start gap-4">
            <p className="text-klerosUIComponentsSecondaryText text-sm">
              Connect your wallet to subscribe to email notifications.
            </p>
            <KitButton onClick={openConnect}>Connect wallet</KitButton>
          </div>
        );
      case SubscriptionStatus.NOT_SIGNED_IN:
        return (
          <div className="flex flex-col items-start gap-4">
            <p className="text-klerosUIComponentsSecondaryText text-sm">
              Sign a message with your wallet to manage email notifications.
              It&apos;s free, and no transaction is sent.
            </p>
            {signIn.isPending ? (
              <TxProgress
                preparing="Signing you in"
                note="There is nothing more to do in your wallet."
              />
            ) : signIn.isError && !(signIn.error instanceof WalletStopError) ? (
              <StateBox
                follow
                kind={
                  txOutcome(signIn.error).kind === "stopped"
                    ? "stopped"
                    : "failed"
                }
                title="You are not signed in"
              >
                {txOutcome(signIn.error).kind === "stopped"
                  ? "You rejected the request in your wallet. Nothing was changed."
                  : "Seer did not answer the sign-in. Nothing was changed. Please try again."}
              </StateBox>
            ) : null}
            <GnosisAction busy={signIn.isPending} error={signIn.error}>
              <KitButton
                disabled={signIn.isPending}
                loading={signIn.isPending}
                onClick={() => signIn.mutate()}
              >
                {againLabel("Sign in", signIn.error)}
              </KitButton>
            </GnosisAction>
          </div>
        );
      case SubscriptionStatus.LOADING:
        return (
          <p className="text-klerosUIComponentsSecondaryText text-sm">
            <Wait>Reading your email settings…</Wait>
          </p>
        );
      case SubscriptionStatus.NEEDS_EMAIL:
        return (
          <div className="flex flex-col gap-4">
            <p className="text-klerosUIComponentsSecondaryText text-sm">
              {currentEmail
                ? user?.email_verified
                  ? "Your email is already verified on Seer — just hit Subscribe to follow this market. No new verification needed."
                  : "This is your email on Seer. It is not verified yet. When you subscribe, we send you a new link to verify it."
                : "Enter your email to get notified when this market receives a new answer or is resolved."}
            </p>
            {emailForm}
          </div>
        );
      case SubscriptionStatus.PENDING_VERIFICATION:
        if (isEditingEmail) return emailForm;
        return (
          <div className="flex flex-col gap-4">
            <p className="text-klerosUIComponentsSecondaryText text-sm">
              We sent a link to{" "}
              <span className="text-klerosUIComponentsPrimaryText font-semibold">
                {user?.email}
              </span>
              . Click it to verify your email. It opens a page on Seer
              (app.seer.pm), and after that you get the notifications. Nothing
              there? Use Resend.
            </p>
            {resendVerification.isSuccess ? (
              <StateBox follow kind="done" title="Email sent">
                Click the link in it to verify your address.
              </StateBox>
            ) : null}
            {notSaved}
            <div className="rl-dialog-foot">
              <KitButton
                variant="secondary"
                disabled={isMutating || !user?.email}
                loading={resendVerification.isPending}
                onClick={() => resendVerification.mutate(user!.email!)}
              >
                Resend email
              </KitButton>
              <KitButton
                variant="secondary"
                disabled={isMutating}
                onClick={() => setIsEditingEmail(true)}
              >
                Change email
              </KitButton>
              <KitButton
                variant="secondary"
                disabled={isMutating}
                loading={unsubscribe.isPending}
                onClick={handleUnsubscribe}
              >
                Unsubscribe
              </KitButton>
            </div>
          </div>
        );
      case SubscriptionStatus.SUBSCRIBED:
        if (isEditingEmail) return emailForm;
        return (
          <div className="flex flex-col gap-4">
            <p className="text-klerosUIComponentsSecondaryText text-sm">
              You&apos;re subscribed. We&apos;ll email{" "}
              <span className="text-klerosUIComponentsPrimaryText font-semibold">
                {user?.email}
              </span>{" "}
              when this market receives a new answer or is resolved.
            </p>
            {notSaved}
            {manageButtons}
          </div>
        );
      case SubscriptionStatus.ERROR:
        return (
          <StateBox
            kind="failed"
            title="Could not read your email settings"
            actions={
              <KitButton small loading={isReadingAgain} onClick={readAgain}>
                Try again
              </KitButton>
            }
          >
            Nothing was changed. Seer did not answer.
          </StateBox>
        );
    }
  };

  return (
    <KitDialog
      isOpen={isOpen}
      onClose={toggleIsOpen}
      title="Email notifications"
      className="rl-mail-dialog"
    >
      {renderContent()}
    </KitDialog>
  );
};

export default EmailUpdatesModal;
