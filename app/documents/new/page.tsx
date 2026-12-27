'use client';

import { Suspense } from "react";
import DocumentForm from "@/components/DocumentForm";
import LoadingSpinner from "@/components/LoadingSpinner";

const NewDocument = () => {
    return (
        <Suspense fallback={<LoadingSpinner />}>
            <DocumentForm />
        </Suspense>
    );
};

export default NewDocument;
