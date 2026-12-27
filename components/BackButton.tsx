'use client';

import { useRouter } from 'next/navigation';

const BackButton = () => {
    const router = useRouter();

    return (
        <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 min-h-11 px-4 py-2.5 mb-5 rounded-base border border-default-medium bg-nav-card hover:bg-nav-card-hover text-base font-semibold text-heading shadow-xs transition-colors cursor-pointer"
        >
            <svg
                className="size-5 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
            >
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
            Voltar
        </button>
    );
};

export default BackButton;
