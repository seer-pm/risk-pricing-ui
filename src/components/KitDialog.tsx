"use client";

import React, { useEffect, useRef } from "react";

import { Sheet } from "@seer-pm/ui-kit";

import { cn } from "@/utils";

import { Spin } from "./StateBox";

/**
 * Every Riskline dialog in the kit's look (the kit's Sheet, as Deep's dialogs are): a centred modal from
 * 768px, a bottom sheet on phones, over a scrim (z-index 70) that also covers the top bar (z-index 30).
 * Escape, the scrim and the close button close it unless `dismissible` is false, e.g. while a transaction
 * waits for the wallet. Focus stays inside while it is open and returns to the trigger after.
 *
 * Escape is caught before it reaches the page: the phone trade sheet (ui.js) also closes on an Escape
 * anywhere, so a dialog opened from it (Predict) used to close the sheet under it as well.
 */
export const KitDialog: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** 640px instead of 440px from 768px */
  wide?: boolean;
  dismissible?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({
  isOpen,
  onClose,
  title,
  description,
  wide,
  dismissible = true,
  className,
  children,
}) => {
  const dismiss = useRef(onClose);
  dismiss.current = dismissible ? onClose : () => {};
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      dismiss.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isOpen]);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={title}
      description={description}
      size={wide ? "wide" : "default"}
      dismissible={dismissible}
      className={cn("rl-dialog", className)}
    >
      <div className="rl-dialog-body">{children}</div>
    </Sheet>
  );
};

/** The dialog's buttons: on the right from 768px, full width and the main one on top below */
export const DialogActions: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className }) => (
  <div className={cn("rl-dialog-foot", className)}>{children}</div>
);

/**
 * The winner's button (.ef-btn) with the Kleros Button's busy state: a spinner before the label, disabled
 * while busy. Labels are sentence case.
 */
export const KitButton: React.FC<
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
    variant?: "primary" | "secondary" | "ghost";
    loading?: boolean;
    small?: boolean;
    children: React.ReactNode;
  }
> = ({
  variant = "primary",
  loading,
  small,
  disabled,
  className,
  type = "button",
  children,
  ...rest
}) => (
  <button
    type={type}
    className={cn(
      "ef-btn",
      `ef-btn--${variant}`,
      small && "ef-btn--sm",
      loading && "rl-btn-busy",
      className,
    )}
    disabled={disabled || loading}
    aria-busy={loading || undefined}
    {...rest}
  >
    {loading ? <Spin className="rl-btn-spin" /> : null}
    {children}
  </button>
);
