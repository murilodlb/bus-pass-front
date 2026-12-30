'use client';

import { useState } from "react";

export interface SearchInputProps {
    type: string;
    onSearch: (text: string) => void;
}

export function normalizeSearchQuery(raw: string): string {
    return raw.trim();
}

const SearchInput = ({ type, onSearch }: SearchInputProps) => {
    const [text, setText] = useState("");

    const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>): void => {
        event.preventDefault();
        onSearch(normalizeSearchQuery(text));
    };

    return (
        <form onSubmit={handleSubmit} noValidate className="max-w-md mx-auto">
            <label
                htmlFor="search"
                className="block mb-2.5 text-sm font-medium text-heading sr-only"
            >
                Pesquisar
            </label>
            <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none">
                    <svg
                        className="w-4 h-4 text-body"
                        aria-hidden="true"
                        width="24"
                        height="24"
                        fill="none"
                        viewBox="0 0 24 24"
                    >
                        <path
                            stroke="currentColor"
                            strokeLinecap="round"
                            strokeWidth="2"
                            d="m21 21-3.5-3.5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
                        />
                    </svg>
                </div>
                <input
                    type="search"
                    id="search"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    className="block w-full p-3 ps-9 pe-24 bg-neutral-secondary-medium border border-neutral-secondary-medium text-heading text-sm rounded-base focus:ring-brand focus:border-brand shadow-xs placeholder:text-body"
                    placeholder={`Pesquisar ${type}`}
                />
                <button
                    type="submit"
                    className="text-brand-text absolute end-1.5 bottom-1.5 bg-brand hover:bg-brand-strong box-border border border-transparent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium shadow-xs font-medium leading-5 rounded-base text-xs px-3 py-1.5 cursor-pointer"
                >
                    Pesquisar
                </button>
            </div>
        </form>
    );
};

export default SearchInput;
