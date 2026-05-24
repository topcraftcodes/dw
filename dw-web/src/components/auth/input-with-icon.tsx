"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

interface InputWithIconProps extends React.ComponentProps<"input"> {
  /** Leading icon rendered on the left of the input. e.g. <User className="size-4" /> */
  leadingIcon: React.ReactNode;
  /** Optional trailing element (e.g. the eye toggle button for passwords). */
  trailingAction?: React.ReactNode;
}

/**
 * InputWithIcon — a styled input container with a leading icon and optional
 * trailing action.
 *
 * Design pattern: The outer <div> is the visual container (border, ring,
 * focus-within). The inner <Input> has its own border/ring stripped so there
 * is no double-border on focus.
 *
 * aria-invalid propagation: FormControl (via Slot.Root) merges its props onto
 * the first child element — which is this <div>. We read aria-invalid off
 * inputProps and pass it to the container so the
 * `aria-[invalid=true]:border-destructive` selector fires on the wrapper div,
 * not just the inner input.
 *
 * id forwarding: FormControl sets `id={formItemId}` on the slot target (this
 * div). We peel that id off and pass it to the inner <Input> so the
 * FormLabel's `htmlFor={formItemId}` association is correct for screen readers.
 */
const InputWithIcon = React.forwardRef<HTMLInputElement, InputWithIconProps>(
  function InputWithIcon({ leadingIcon, trailingAction, id, ...inputProps }, ref) {
    return (
      <div
        // FormControl merges aria-invalid onto this element; the Tailwind
        // variant `aria-[invalid=true]:border-destructive` responds to it.
        aria-invalid={inputProps["aria-invalid"]}
        className="flex h-12 items-center gap-3 rounded-lg border border-input bg-transparent px-3 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-3 aria-[invalid=true]:ring-destructive/20"
      >
        <span className="flex shrink-0 items-center text-muted-foreground">
          {leadingIcon}
        </span>

        <Input
          id={id}
          ref={ref}
          {...inputProps}
          // Strip the inner input's own border and ring — the outer div handles them.
          className="h-auto flex-1 border-none px-0 focus-visible:ring-0 focus-visible:border-transparent"
        />

        {trailingAction && (
          <span className="flex shrink-0 items-center">
            {trailingAction}
          </span>
        )}
      </div>
    );
  },
);

InputWithIcon.displayName = "InputWithIcon";

export { InputWithIcon };
