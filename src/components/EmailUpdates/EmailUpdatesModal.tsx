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

  const handleSubscribe = async () => {
    await subscribe.mutateAsync({
      email,
      currentEmail,
      currentEmailVerified: user?.email_verified ?? false,
    });
    setIsEditingEmail(false);
  };

  const handleUnsubscribe = async () => {
    await unsubscribe.mutateAsync();
    setIsEditingEmail(false);
  };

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
      {subscribe.isError ? (
        <p className="text-klerosUIComponentsError text-sm">
          Failed to subscribe. Please try again.
        </p>
      ) : null}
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
              It&apos;s free — no transaction is sent.
            </p>
            <GnosisAction busy={signIn.isPending} error={signIn.error}>
              <KitButton
                disabled={signIn.isPending}
                loading={signIn.isPending}
                onClick={() => signIn.mutate()}
              >
                Sign in
              </KitButton>
            </GnosisAction>
            {signIn.isError && !(signIn.error instanceof WalletStopError) ? (
              <p className="text-klerosUIComponentsError text-sm">
                Sign-in failed. Please try again.
              </p>
            ) : null}
          </div>
        );
      case SubscriptionStatus.LOADING:
        return (
          <p className="text-klerosUIComponentsSecondaryText text-sm">
            Loading your subscription status…
          </p>
        );
      case SubscriptionStatus.NEEDS_EMAIL:
        return (
          <div className="flex flex-col gap-4">
            <p className="text-klerosUIComponentsSecondaryText text-sm">
              {currentEmail
                ? user?.email_verified
                  ? "Your email is already verified on Seer — just hit Subscribe to follow this market. No new verification needed."
                  : "Your saved Seer email is prefilled below, but it hasn't been verified yet — we'll send you a new verification link when you subscribe."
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
              Your email{" "}
              <span className="text-klerosUIComponentsPrimaryText font-semibold">
                {user?.email}
              </span>{" "}
              hasn&apos;t been verified yet. A verification link was sent to
              your inbox — the confirmation page opens on Seer (app.seer.pm).
              You&apos;ll start receiving notifications once verified. No email
              in sight? Use Resend.
            </p>
            {resendVerification.isSuccess ? (
              <p className="text-klerosUIComponentsSuccess text-sm">
                Verification email sent.
              </p>
            ) : null}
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
            {manageButtons}
          </div>
        );
      case SubscriptionStatus.ERROR:
        return (
          <div className="flex flex-col items-start gap-4">
            <p className="text-klerosUIComponentsError text-sm">
              Something went wrong while loading your subscription.
            </p>
            <KitButton
              variant="secondary"
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: ["seerUser"] });
                queryClient.invalidateQueries({ queryKey: ["seerFavorites"] });
              }}
            >
              Retry
            </KitButton>
          </div>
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
