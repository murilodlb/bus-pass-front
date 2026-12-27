'use client';

import { useId, useState } from "react";
import { FaqItem } from "@/types/about";
import { toggleFaqId } from "@/lib/about";

export interface FaqAccordionProps {
    items: readonly FaqItem[];
    defaultOpenId?: string | null;
}

export default function FaqAccordion({ items, defaultOpenId = null }: FaqAccordionProps) {
    const [openId, setOpenId] = useState<string | null>(defaultOpenId);
    const baseId = useId();

    if (items.length === 0) {
        return null;
    }

    return (
        <div className="space-y-3">
            {items.map((item) => {
                const isOpen = openId === item.id;
                const buttonId = `${baseId}-button-${item.id}`;
                const panelId = `${baseId}-panel-${item.id}`;

                return (
                    <div
                        key={item.id}
                        className="bg-neutral-primary-soft border border-default rounded-base shadow-xs overflow-hidden"
                    >
                        <h3>
                            <button
                                type="button"
                                id={buttonId}
                                aria-expanded={isOpen}
                                aria-controls={panelId}
                                onClick={() => setOpenId((prev) => toggleFaqId(prev, item.id))}
                                className="w-full flex items-center justify-between gap-4 p-5 text-left text-base font-semibold text-heading hover:bg-neutral-secondary-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand transition-colors cursor-pointer"
                            >
                                <span>{item.question}</span>
                                <svg
                                    className={`size-5 shrink-0 text-body transition-transform duration-200 ${
                                        isOpen ? "rotate-180" : ""
                                    }`}
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2}
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M19.5 8.25l-7.5 7.5-7.5-7.5"
                                    />
                                </svg>
                            </button>
                        </h3>
                        <div
                            id={panelId}
                            role="region"
                            aria-labelledby={buttonId}
                            hidden={!isOpen}
                            className={
                                isOpen
                                    ? "px-5 pb-5 pt-3 text-sm leading-relaxed text-body border-t border-default"
                                    : "hidden"
                            }
                        >
                            {item.answer}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
