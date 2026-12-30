import { getHttpErrorStatus, parseApiError } from "@/lib/api-errors";
import { HOME_STUDENT_PROFILE } from "@/lib/home";
import {
    DEFAULT_DEMO_USER_ID,
    USER_ID_STORAGE_KEY,
    clearCurrentUserId,
} from "@/lib/session";
import {
    applyPersistedStudentProfile,
    computeProfileChanges,
    formatCpf,
    formatPhone,
    isStudyShift,
    mapStudentProfileFieldErrors,
    mapUserFieldErrors,
    normalizeSchoolText,
    normalizeStudyShift,
    stripDigits,
    toProfileSnapshot,
    validateStudentProfileInput,
    validateUserPhoneInput,
} from "@/lib/user";
import api from "@/services/api";
import { FormErrors } from "@/types/form";
import {
    LoginPayload,
    SignUpPayload,
    StudentProfile,
    UpdateUserProfilePayload,
    UpsertStudentProfilePayload,
    UpdateUserPhonePayload,
    User,
    UserProfile,
    CreateUserPayload,
} from "@/types/user";

export const USER_PROFILES_STORAGE_KEY = "bus-pass-users";
export const USER_BOARDING_POINTS_STORAGE_KEY = "bus-pass-boarding-points";

export class UserServiceError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "UserServiceError";
    }
}

interface StoredUserRecord {
    profile: UserProfile;
    passwordDigest?: string;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const DEFAULT_DEMO_PROFILE: UserProfile = {
    id: DEFAULT_DEMO_USER_ID,
    name: HOME_STUDENT_PROFILE.name,
    cpf: "000.000.000-00",
    email: "estudante@escola.edu.br",
    phone: "",
    institution: HOME_STUDENT_PROFILE.institution,
    courseName: "",
    shift: "NOTURNO",
    boardingPoint: "",
};

let fallbackUserRecords: StoredUserRecord[] = [];
let fallbackDirty = false;
let fallbackActiveUserId: number | null = null;

export function resetFallbackUserStore(): void {
    fallbackUserRecords = [];
    fallbackDirty = false;
    fallbackActiveUserId = null;
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
    if (storage !== undefined) {
        return storage;
    }
    return typeof window !== "undefined" ? window.localStorage : null;
}

function cloneRecords(records: StoredUserRecord[]): StoredUserRecord[] {
    return records.map((record) => ({
        ...record,
        profile: { ...record.profile },
    }));
}

/**
 * Computes a deterministic, non-reversible digest so plaintext passwords are
 * never written to localStorage in demo mode. Real authentication must verify
 * passwords exclusively on the Spring Boot backend.
 */
function digestCredential(userId: number, password: string): string {
    const input = `${userId}::buspass::${password}`;
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < input.length; i++) {
        const ch = input.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= ch + i;
        h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

function normalizeStoredProfile(rawProfile: UserProfile): UserProfile {
    const legacyRaw = rawProfile as UserProfile & { courseName?: unknown; shift?: unknown };
    return {
        ...rawProfile,
        courseName: typeof legacyRaw.courseName === "string" ? legacyRaw.courseName : "",
        shift: normalizeStudyShift(legacyRaw.shift) ?? DEFAULT_DEMO_PROFILE.shift,
    };
}

function readRecords(storage?: StorageLike | null): StoredUserRecord[] {
    if (fallbackDirty) {
        return cloneRecords(fallbackUserRecords);
    }

    const resolved = resolveStorage(storage);
    if (!resolved) {
        return cloneRecords(fallbackUserRecords);
    }

    try {
        const raw = resolved.getItem(USER_PROFILES_STORAGE_KEY);
        if (!raw) {
            return [];
        }
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            return [];
        }
        return (parsed as StoredUserRecord[]).map((record) => ({
            ...record,
            profile: normalizeStoredProfile(record.profile),
        }));
    } catch {
        return cloneRecords(fallbackUserRecords);
    }
}

function writeRecords(records: StoredUserRecord[], storage?: StorageLike | null): void {
    const resolved = resolveStorage(storage);
    if (!resolved) {
        fallbackUserRecords = cloneRecords(records);
        fallbackDirty = true;
        return;
    }

    try {
        resolved.setItem(USER_PROFILES_STORAGE_KEY, JSON.stringify(records));
        fallbackDirty = false;
    } catch {
        fallbackUserRecords = cloneRecords(records);
        fallbackDirty = true;
    }
}

function persistSessionUserId(userId: number, storage?: StorageLike | null): void {
    if (!Number.isInteger(userId) || userId <= 0) {
        return;
    }

    const resolved = resolveStorage(storage);
    if (!resolved) {
        fallbackActiveUserId = userId;
        return;
    }

    try {
        resolved.setItem(USER_ID_STORAGE_KEY, String(userId));
        fallbackActiveUserId = null;
    } catch {
        fallbackActiveUserId = userId;
    }
}

function getNextUserId(records: StoredUserRecord[]): number {
    const maxExisting = records.reduce(
        (max, record) => (record.profile.id > max ? record.profile.id : max),
        DEFAULT_DEMO_USER_ID
    );
    return maxExisting + 1;
}

export async function loginUser(
    payload: LoginPayload,
    storage?: StorageLike | null
): Promise<UserProfile> {
    // Future Spring Boot integration:
    // const response = await api.post<UserProfile>("/auth/login", payload);
    // setCurrentUserId(response.data.id);
    // return response.data;
    const normalizedEmail = payload.email.trim().toLowerCase();
    const records = readRecords(storage);

    // Check formally registered accounts (with passwordDigest) first so a
    // passwordless demo seed never shadows or bypasses credential checks.
    const registered = records.find(
        (record) =>
            Boolean(record.passwordDigest) &&
            record.profile.email.trim().toLowerCase() === normalizedEmail
    );

    if (registered && registered.passwordDigest) {
        const candidate = digestCredential(registered.profile.id, payload.password);
        if (candidate !== registered.passwordDigest) {
            throw new UserServiceError("E-mail ou senha incorretos.");
        }
        persistSessionUserId(registered.profile.id, storage);
        return { ...registered.profile };
    }

    // Fresh demo browser: allow login with any valid unregistered credentials
    // so staff/students can immediately explore /home and /user before backend
    // auth endpoints ship.
    const nextId = DEFAULT_DEMO_USER_ID;
    const existingDemo = records.find(
        (record) => record.profile.id === nextId && !record.passwordDigest
    );
    const demoProfile: UserProfile = {
        ...(existingDemo ? existingDemo.profile : DEFAULT_DEMO_PROFILE),
        id: nextId,
        email: normalizedEmail,
    };

    const nextRecords = existingDemo
        ? records.map((record) =>
              record.profile.id === nextId && !record.passwordDigest
                  ? { profile: demoProfile }
                  : record
          )
        : [...records, { profile: demoProfile }];

    writeRecords(nextRecords, storage);
    persistSessionUserId(demoProfile.id, storage);
    return { ...demoProfile };
}

export async function registerUser(
    payload: SignUpPayload,
    storage?: StorageLike | null
): Promise<UserProfile> {
    // Future Spring Boot integration:
    // const response = await api.post<UserProfile>("/users", payload);
    // setCurrentUserId(response.data.id);
    // return response.data;
    const normalizedEmail = payload.email.trim().toLowerCase();
    const cpfDigits = stripDigits(payload.cpf);
    const records = readRecords(storage);

    // Only check duplicates against formally registered records so an earlier
    // passwordless demo login or dummy CPF (000.000.000-00) does not block sign-up.
    const hasDuplicate = records.some(
        (record) =>
            Boolean(record.passwordDigest) &&
            (record.profile.email.trim().toLowerCase() === normalizedEmail ||
                stripDigits(record.profile.cpf) === cpfDigits)
    );
    if (hasDuplicate) {
        throw new UserServiceError("Já existe um cadastro com este e-mail ou CPF.");
    }

    const nextId = getNextUserId(records);
    const profile: UserProfile = {
        id: nextId,
        name: payload.name.trim(),
        cpf: formatCpf(cpfDigits),
        email: normalizedEmail,
        phone: "",
        institution: normalizeSchoolText(payload.institution),
        courseName: normalizeSchoolText(payload.courseName ?? ""),
        shift: payload.shift,
        boardingPoint: "",
    };

    const record: StoredUserRecord = {
        profile,
        passwordDigest: digestCredential(nextId, payload.password),
    };

    writeRecords([...records, record], storage);
    persistSessionUserId(profile.id, storage);
    return { ...profile };
}

export async function getUserProfile(
    userId: number,
    storage?: StorageLike | null
): Promise<UserProfile> {
    // Future Spring Boot integration:
    // const response = await api.get<UserProfile>(`/users/${userId}`);
    // return response.data;
    const records = readRecords(storage);
    const existing = records.find((record) => record.profile.id === userId);
    if (existing) {
        return { ...existing.profile };
    }

    if (fallbackActiveUserId === userId) {
        const fbMatch = fallbackUserRecords.find((record) => record.profile.id === userId);
        if (fbMatch) {
            return { ...fbMatch.profile };
        }
    }

    return { ...DEFAULT_DEMO_PROFILE, id: userId };
}

export async function updateUserProfile(
    userId: number,
    payload: UpdateUserProfilePayload,
    storage?: StorageLike | null
): Promise<UserProfile> {
    // Future Spring Boot integration:
    // const response = await api.put<UserProfile>(`/users/${userId}`, payload);
    // return response.data;
    const normalizedEmail = payload.email.trim().toLowerCase();
    const records = readRecords(storage);

    const hasEmailConflict = records.some(
        (record) =>
            record.profile.id !== userId &&
            Boolean(record.passwordDigest) &&
            record.profile.email.trim().toLowerCase() === normalizedEmail
    );
    if (hasEmailConflict) {
        throw new UserServiceError("Já existe um cadastro com este e-mail.");
    }

    const existing = records.find((record) => record.profile.id === userId);
    const baseProfile = existing ? existing.profile : { ...DEFAULT_DEMO_PROFILE, id: userId };

    // Explicitly preserve immutable id and cpf even if extra fields are passed at runtime.
    const updatedProfile: UserProfile = {
        id: baseProfile.id,
        cpf: baseProfile.cpf,
        name: payload.name.trim(),
        email: normalizedEmail,
        phone: formatPhone(payload.phone),
        institution: normalizeSchoolText(payload.institution),
        courseName: normalizeSchoolText(payload.courseName),
        shift: payload.shift,
        boardingPoint: (payload.boardingPoint ?? "").trim(),
    };

    const nextRecords = existing
        ? records.map((record) =>
              record.profile.id === userId
                  ? { ...record, profile: updatedProfile }
                  : record
          )
        : [...records, { profile: updatedProfile }];

    writeRecords(nextRecords, storage);
    return { ...updatedProfile };
}

export async function logoutUser(storage?: StorageLike | null): Promise<void> {
    // Future Spring Boot integration:
    // await api.post("/auth/logout");
    fallbackActiveUserId = null;
    clearCurrentUserId(storage);
}

/**
 * Fetches the authenticated student's institutional profile, returning null when none exists yet (404).
 */
export async function getStudentProfile(userId: number): Promise<StudentProfile | null> {
    try {
        const response = await api.get<StudentProfile>(`/students/${userId}/profile`);
        return response.data;
    } catch (error: unknown) {
        if (getHttpErrorStatus(error) === 404) {
            return null;
        }
        throw error;
    }
}

/**
 * Creates or updates the student's institutional profile with normalized text fields.
 */
export async function upsertStudentProfile(
    userId: number,
    payload: UpsertStudentProfilePayload
): Promise<StudentProfile> {
    const normalizedPayload: UpsertStudentProfilePayload = {
        instituteName: normalizeSchoolText(payload.instituteName),
        courseName: normalizeSchoolText(payload.courseName),
        shift: payload.shift,
    };
    const response = await api.put<StudentProfile>(`/students/${userId}/profile`, normalizedPayload);
    return response.data;
}

export async function listUsers(): Promise<User[]> {
    const response = await api.get<User[]>("/users");
    return Array.isArray(response.data) ? response.data : [];
}

export async function getUserById(userId: number): Promise<User | null> {
    try {
        const response = await api.get<User>(`/users/${userId}`);
        return response.data;
    } catch (error: unknown) {
        if (getHttpErrorStatus(error) === 404) {
            return null;
        }
        throw error;
    }
}

export async function createUser(payload: CreateUserPayload): Promise<User> {
    const normalizedPayload: CreateUserPayload = {
        name: normalizeSchoolText(payload.name),
        email: payload.email.trim().toLowerCase(),
        phone: stripDigits(payload.phone),
    };
    const response = await api.post<User>("/users", normalizedPayload);
    return response.data;
}

export async function updateUserPhone(
    userId: number,
    payload: UpdateUserPhonePayload
): Promise<User> {
    const normalizedPayload: UpdateUserPhonePayload = {
        phone: stripDigits(payload.phone),
    };
    const response = await api.patch<User>(`/users/${userId}/phone`, normalizedPayload);
    return response.data;
}

export interface SaveProfileChangesInput {
    institution: string;
    courseName: string;
    shift: string;
    phone: string;
    boardingPoint: string;
}

export interface SaveProfileChangesDeps {
    hasStudentProfile?: boolean;
    upsertStudent?: typeof upsertStudentProfile;
    patchPhone?: typeof updateUserPhone;
    persistBoardingPoint?: typeof saveLocalBoardingPoint;
}

export type SaveProfileChangesResult =
    | {
          ok: true;
          noChanges?: boolean;
          schoolSaved: boolean;
          phoneSaved: boolean;
          profile: UserProfile;
      }
    | {
          ok: false;
          schoolSaved: boolean;
          phoneSaved: boolean;
          profile: UserProfile;
          errors: FormErrors;
      };

export async function saveProfileChanges(
    currentProfile: UserProfile,
    input: SaveProfileChangesInput,
    deps?: SaveProfileChangesDeps
): Promise<SaveProfileChangesResult> {
    const hasStudentProfile = deps?.hasStudentProfile ?? true;
    const changes = computeProfileChanges(
        toProfileSnapshot(currentProfile, { hasStudentProfile }),
        input
    );

    if (!changes.hasChanges) {
        return {
            ok: true,
            noChanges: true,
            schoolSaved: false,
            phoneSaved: false,
            profile: currentProfile,
        };
    }

    const validationErrors: FormErrors = {
        ...(changes.schoolChanged
            ? validateStudentProfileInput({
                  instituteName: input.institution,
                  courseName: input.courseName,
                  shift: input.shift,
              })
            : {}),
        ...(changes.phoneChanged ? validateUserPhoneInput(input.phone) : {}),
    };

    if (
        Object.keys(validationErrors).length > 0 ||
        (changes.schoolChanged && !isStudyShift(input.shift))
    ) {
        return {
            ok: false,
            schoolSaved: false,
            phoneSaved: false,
            profile: currentProfile,
            errors: validationErrors,
        };
    }

    const upsertStudent = deps?.upsertStudent ?? upsertStudentProfile;
    const patchPhone = deps?.patchPhone ?? updateUserPhone;
    const persistBoardingPoint = deps?.persistBoardingPoint ?? saveLocalBoardingPoint;

    let schoolSaved = false;
    let phoneSaved = false;
    let workingProfile = currentProfile;

    try {
        if (changes.schoolChanged && isStudyShift(input.shift)) {
            const savedStudent = await upsertStudent(currentProfile.id, {
                instituteName: input.institution,
                courseName: input.courseName,
                shift: input.shift,
            });
            workingProfile = applyPersistedStudentProfile(workingProfile, savedStudent);
            schoolSaved = true;
        }

        if (changes.boardingPointChanged) {
            persistBoardingPoint(currentProfile.id, input.boardingPoint);
            workingProfile = {
                ...workingProfile,
                boardingPoint: input.boardingPoint.trim(),
            };
        }

        if (changes.phoneChanged) {
            const updatedUser = await patchPhone(currentProfile.id, {
                phone: input.phone,
            });
            if (typeof updatedUser.phone === "string") {
                workingProfile = {
                    ...workingProfile,
                    phone: formatPhone(updatedUser.phone),
                };
            }
            phoneSaved = true;
        }

        return {
            ok: true,
            noChanges: false,
            schoolSaved,
            phoneSaved,
            profile: workingProfile,
        };
    } catch (error) {
        const parsed = parseApiError(
            error,
            "Não foi possível salvar suas alterações. Tente novamente."
        );
        const globalMessage = schoolSaved
            ? `Dados escolares salvos, mas não foi possível atualizar o telefone: ${parsed.message}`
            : parsed.message;

        return {
            ok: false,
            schoolSaved,
            phoneSaved,
            profile: workingProfile,
            errors: {
                ...mapStudentProfileFieldErrors(parsed.fields),
                ...mapUserFieldErrors(parsed.fields),
                global: globalMessage,
            },
        };
    }
}

export function getLocalBoardingPoint(
    userId: number,
    storage?: Pick<Storage, "getItem"> | null
): string {
    const resolvedStorage =
        storage === undefined
            ? typeof window !== "undefined"
                ? window.localStorage
                : null
            : storage;
    if (!resolvedStorage) {
        return "";
    }
    try {
        const raw = resolvedStorage.getItem(USER_BOARDING_POINTS_STORAGE_KEY);
        if (!raw) {
            return "";
        }
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return "";
        }
        const value = (parsed as Record<string, unknown>)[String(userId)];
        return typeof value === "string" ? value : "";
    } catch {
        return "";
    }
}

export function saveLocalBoardingPoint(
    userId: number,
    boardingPoint: string,
    storage?: Pick<Storage, "getItem" | "setItem"> | null
): void {
    const resolvedStorage =
        storage === undefined
            ? typeof window !== "undefined"
                ? window.localStorage
                : null
            : storage;
    if (!resolvedStorage) {
        return;
    }
    try {
        const raw = resolvedStorage.getItem(USER_BOARDING_POINTS_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as unknown) : {};
        const map =
            parsed && typeof parsed === "object" && !Array.isArray(parsed)
                ? { ...(parsed as Record<string, string>) }
                : {};
        map[String(userId)] = boardingPoint.trim();
        resolvedStorage.setItem(USER_BOARDING_POINTS_STORAGE_KEY, JSON.stringify(map));
    } catch {
        // Ignore storage write failures (e.g. private browsing quota errors).
    }
}
