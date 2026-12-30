import { BackendDocumentCode } from "@/types/document";
import { CredentialStatus, StudyShift } from "@/types/user";

export interface CredentialDocumentRequirement {
    type: BackendDocumentCode | string;
    status: string;
    rejectionReason?: string | null;
}

export interface DigitalCredential {
    id: number;
    userId: number;
    qrCodeToken: string;
    status: CredentialStatus;
    issuedAt: string;
    validUntil: string;
    revocationReason?: string | null;
}

export interface StudentCredentialStatusResponse {
    userId: number;
    eligible: boolean;
    profileCompleted: boolean;
    documentRequirements: CredentialDocumentRequirement[];
    missingRequirements: string[];
    credential: DigitalCredential | null;
}

export interface CredentialVerificationResponse {
    valid: boolean;
    status: CredentialStatus | string;
    studentName: string;
    instituteName: string;
    courseName: string;
    shift: StudyShift | string;
    validUntil: string;
    message: string;
}

export type CredentialVerificationOutcome =
    | { kind: "VERIFIED"; data: CredentialVerificationResponse }
    | { kind: "NOT_FOUND"; message: string };
