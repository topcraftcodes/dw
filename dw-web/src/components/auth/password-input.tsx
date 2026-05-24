"use client";

import * as React from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { InputWithIcon } from "@/components/auth/input-with-icon";

// Omit "type" — this component controls it internally (password | text).
type PasswordInputProps = Omit<React.ComponentProps<"input">, "type">;

/**
 * PasswordInput — composes InputWithIcon with:
 * - Leading icon: <Lock /> (always visible, non-interactive)
 * - Trailing action: eye toggle button to show/hide the password
 *
 * The `shown` state is managed internally so callers don't need to track it.
 * The eye toggle is a <button type="button"> (not div/span) for a11y.
 */
const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(props, ref) {
    const [shown, setShown] = React.useState(false);

    const eyeToggle = (
      <button
        type="button"
        onClick={() => setShown((prev) => !prev)}
        aria-label={shown ? "Hide password" : "Show password"}
        className="flex items-center text-muted-foreground transition-colors hover:text-foreground"
      >
        {shown ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
      </button>
    );

    return (
      <InputWithIcon
        ref={ref}
        type={shown ? "text" : "password"}
        leadingIcon={<Lock className="size-4" />}
        trailingAction={eyeToggle}
        {...props}
      />
    );
  },
);

PasswordInput.displayName = "PasswordInput";

export { PasswordInput };
