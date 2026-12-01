"use client";

import { forwardRef, useState } from "react";

interface OtpCodeInputProps {
    value: string;
    onChange: (value: string) => void;
    onComplete?: (value: string) => void;
    length: number;
    label: string;
    disabled?: boolean;
}

// A single real <input> laid over a row of digit boxes. Keeping one input
// (instead of one per digit) lets paste, iOS/Android "From Mail" suggestions
// and password managers fill the whole code at once.
const OtpCodeInput = forwardRef<HTMLInputElement, OtpCodeInputProps>(
    function OtpCodeInput(
        { value, onChange, onComplete, length, label, disabled },
        ref,
    ) {
        const [focused, setFocused] = useState(false);
        const activeIndex = Math.min(value.length, length - 1);

        const handleChange = (raw: string) => {
            const digits = raw.replace(/\D/g, "").slice(0, length);
            onChange(digits);
            if (digits.length === length) {
                onComplete?.(digits);
            }
        };

        const moveCaretToEnd = (input: HTMLInputElement) => {
            const end = input.value.length;
            input.setSelectionRange(end, end);
        };

        return (
            <div className="ff-otp">
                <input
                    ref={ref}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern={`\\d{${length}}`}
                    aria-label={label}
                    required
                    disabled={disabled}
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="off"
                    value={value}
                    onChange={(e) => handleChange(e.target.value)}
                    onFocus={(e) => {
                        setFocused(true);
                        moveCaretToEnd(e.currentTarget);
                    }}
                    onBlur={() => setFocused(false)}
                    onSelect={(e) => moveCaretToEnd(e.currentTarget)}
                    className="ff-otp-input"
                />
                <div className="ff-otp-slots" aria-hidden="true">
                    {Array.from({ length }, (_, i) => {
                        const isActive =
                            focused && !disabled && i === activeIndex;
                        return (
                            <div
                                key={i}
                                className={[
                                    "ff-otp-slot",
                                    value[i] ? "is-filled" : "",
                                    isActive ? "is-active" : "",
                                ]
                                    .filter(Boolean)
                                    .join(" ")}
                            >
                                {value[i] ||
                                    (isActive ? (
                                        <span className="ff-otp-caret" />
                                    ) : null)}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    },
);

export default OtpCodeInput;
