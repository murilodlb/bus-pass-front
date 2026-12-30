import { getHttpErrorStatus, parseApiError } from "@/lib/api-errors";
import {
    CredentialVerificationOutcome,
    CredentialVerificationResponse,
    StudentCredentialStatusResponse,
} from "@/types/credential";
import api from "./api";

const NOT_FOUND_FALLBACK_MESSAGE = "Credencial não encontrada.";

/**
 * Fetches the current student's credential eligibility, document requirements, and active credential.
 */
export async function getStudentCredentialStatus(
    userId: number
): Promise<StudentCredentialStatusResponse> {
    const response = await api.get<StudentCredentialStatusResponse>(`/credentials/user/${userId}`);
    return response.data;
}

/**
 * Verifies a credential code publicly, returning a structured outcome for 200 and 404 responses.
 */
export async function verifyCredentialToken(
    credentialCode: string
): Promise<CredentialVerificationOutcome> {
    try {
        const response = await api.get<CredentialVerificationResponse>(
            `/credentials/verify/${encodeURIComponent(credentialCode)}`
        );
        return {
            kind: "VERIFIED",
            data: response.data,
        };
    } catch (error) {
        if (getHttpErrorStatus(error) === 404) {
            const parsed = parseApiError(error, NOT_FOUND_FALLBACK_MESSAGE);
            return {
                kind: "NOT_FOUND",
                message: parsed.message,
            };
        }
        throw error;
    }
}
