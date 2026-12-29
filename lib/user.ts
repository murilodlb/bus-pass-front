import { HOME_STUDENT_PROFILE } from "@/lib/home";
import { FormErrors } from "@/types/form";
import { StudentPassProfile } from "@/types/home";
import { StudentProfile, StudyShift, UserProfile } from "@/types/user";

export const STUDENT_PROFILE_TEXT_MAX_LENGTH = 160;

export const SHIFT_OPTION_LABELS: Record<StudyShift, string> = {
    MATUTINO: "Manhã",
    VESPERTINO: "Tarde",
    NOTURNO: "Noite",
};

export const SHIFT_SELECT_OPTIONS: ReadonlyArray<{ value: StudyShift; label: string }> = [
    { value: "MATUTINO", label: SHIFT_OPTION_LABELS.MATUTINO },
    { value: "VESPERTINO", label: SHIFT_OPTION_LABELS.VESPERTINO },
    { value: "NOTURNO", label: SHIFT_OPTION_LABELS.NOTURNO },
];

const LEGACY_SHIFT_MAP: Record<string, StudyShift> = {
    MATUTINO: "MATUTINO",
    MANHA: "MATUTINO",
    "MANHÃ": "MATUTINO",
    VESPERTINO: "VESPERTINO",
    TARDE: "VESPERTINO",
    NOTURNO: "NOTURNO",
    NOITE: "NOTURNO",
};

const STUDENT_PROFILE_FIELD_MAP: Record<string, string> = {
    instituteName: "institution",
    courseName: "courseName",
    shift: "shift",
};

const PORTUGUESE_PREPOSITIONS = new Set(["de", "da", "do", "das", "dos", "e"]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function stripDigits(value: string): string {
    return value.replace(/\D/g, "");
}

export function formatCpf(value: string): string {
    const digits = stripDigits(value).slice(0, 11);
    if (digits.length <= 3) {
        return digits;
    }
    if (digits.length <= 6) {
        return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    }
    if (digits.length <= 9) {
        return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    }
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function formatPhone(value: string): string {
    const digits = stripDigits(value).slice(0, 11);
    if (digits.length === 0) {
        return "";
    }
    if (digits.length <= 2) {
        return `(${digits}`;
    }
    if (digits.length <= 6) {
        return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    if (digits.length <= 10) {
        return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function getInitials(name: string): string {
    const rawWords = name.trim().split(/\s+/).filter(Boolean);
    if (rawWords.length === 0) {
        return "ES";
    }

    const meaningful = rawWords.filter(
        (word) => !PORTUGUESE_PREPOSITIONS.has(word.toLowerCase())
    );
    const words = meaningful.length > 0 ? meaningful : rawWords;

    if (words.length >= 2) {
        const first = Array.from(words[0])[0] ?? "";
        const last = Array.from(words[words.length - 1])[0] ?? "";
        return `${first}${last}`.toUpperCase();
    }

    return Array.from(words[0]).slice(0, 2).join("").toUpperCase();
}

export function isValidEmail(email: string): boolean {
    return EMAIL_PATTERN.test(email.trim());
}

export function isStudyShift(value: string): value is StudyShift {
    return value === "MATUTINO" || value === "VESPERTINO" || value === "NOTURNO";
}

export function normalizeStudyShift(raw: unknown): StudyShift | null {
    if (typeof raw !== "string") {
        return null;
    }
    const key = raw.trim().toUpperCase();
    return LEGACY_SHIFT_MAP[key] ?? null;
}

export function normalizeSchoolText(value: string): string {
    return value.trim().replace(/\s+/g, " ");
}

function validateSchoolFields(
    input: { institution: string; courseName?: string; shift: string },
    options: { requireCourseName: boolean }
): FormErrors {
    const errors: FormErrors = {};
    const normalizedInstitution = normalizeSchoolText(input.institution);

    if (!normalizedInstitution) {
        errors.institution = "Informe sua instituição de ensino.";
    } else if (normalizedInstitution.length > STUDENT_PROFILE_TEXT_MAX_LENGTH) {
        errors.institution = `A instituição de ensino deve ter no máximo ${STUDENT_PROFILE_TEXT_MAX_LENGTH} caracteres.`;
    }

    if (input.courseName !== undefined) {
        const normalizedCourse = normalizeSchoolText(input.courseName);
        if (options.requireCourseName && !normalizedCourse) {
            errors.courseName = "Informe seu curso ou série.";
        } else if (normalizedCourse.length > STUDENT_PROFILE_TEXT_MAX_LENGTH) {
            errors.courseName = `O curso deve ter no máximo ${STUDENT_PROFILE_TEXT_MAX_LENGTH} caracteres.`;
        }
    } else if (options.requireCourseName) {
        errors.courseName = "Informe seu curso ou série.";
    }

    if (!isStudyShift(input.shift)) {
        errors.shift = "Selecione um turno.";
    }

    return errors;
}

export function validateStudentProfileInput(input: {
    instituteName: string;
    courseName: string;
    shift: string;
}): FormErrors {
    return validateSchoolFields(
        {
            institution: input.instituteName,
            courseName: input.courseName,
            shift: input.shift,
        },
        { requireCourseName: true }
    );
}

export function mapStudentProfileFieldErrors(fields: Record<string, string>): FormErrors {
    const mapped: FormErrors = {};
    for (const [key, message] of Object.entries(fields)) {
        const targetKey = STUDENT_PROFILE_FIELD_MAP[key];
        if (targetKey && message) {
            mapped[targetKey] = message;
        }
    }
    return mapped;
}

export function validateLoginInput(input: { email: string; password: string }): FormErrors {
    const errors: FormErrors = {};

    if (!isValidEmail(input.email)) {
        errors.email = "Informe um e-mail válido.";
    }
    if (!input.password) {
        errors.password = "Informe sua senha.";
    }

    return errors;
}

export function validateSignUpInput(input: {
    name: string;
    cpf: string;
    email: string;
    institution: string;
    courseName?: string;
    shift: string;
    password: string;
    confirmPassword: string;
}): FormErrors {
    const errors: FormErrors = {
        ...validateSchoolFields(
            {
                institution: input.institution,
                courseName: input.courseName,
                shift: input.shift,
            },
            { requireCourseName: false }
        ),
    };

    if (input.name.trim().length < 2) {
        errors.name = "Informe seu nome completo.";
    }
    if (stripDigits(input.cpf).length !== 11) {
        errors.cpf = "Informe um CPF válido com 11 dígitos.";
    }
    if (!isValidEmail(input.email)) {
        errors.email = "Informe um e-mail válido.";
    }
    if (input.password.length < 6) {
        errors.password = "A senha deve ter pelo menos 6 caracteres.";
    }
    if (!input.confirmPassword || input.confirmPassword !== input.password) {
        errors.confirmPassword = "As senhas não coincidem.";
    }

    return errors;
}

export function validateProfileUpdateInput(input: {
    name: string;
    email: string;
    phone: string;
    institution: string;
    courseName: string;
    shift: string;
}): FormErrors {
    const errors: FormErrors = {
        ...validateSchoolFields(
            {
                institution: input.institution,
                courseName: input.courseName,
                shift: input.shift,
            },
            { requireCourseName: true }
        ),
    };

    if (input.name.trim().length < 2) {
        errors.name = "Informe seu nome completo.";
    }
    if (!isValidEmail(input.email)) {
        errors.email = "Informe um e-mail válido.";
    }
    if (input.phone.trim()) {
        const phoneDigits = stripDigits(input.phone);
        if (phoneDigits.length < 10 || phoneDigits.length > 11) {
            errors.phone = "Informe um telefone válido com DDD.";
        }
    }

    return errors;
}

export function applyPersistedStudentProfile(
    user: UserProfile,
    student: StudentProfile
): UserProfile {
    return {
        ...user,
        institution: student.instituteName,
        courseName: student.courseName,
        shift: student.shift,
    };
}

export function toStudentPassProfile(user: UserProfile): StudentPassProfile {
    const paddedId = String(user.id).padStart(4, "0");
    const year = HOME_STUDENT_PROFILE.validity.split(".")[0] || "2026";
    const registrationCode = `BP-${year}-${paddedId}`;

    return {
        name: user.name.trim() || HOME_STUDENT_PROFILE.name,
        institution: user.institution.trim() || HOME_STUDENT_PROFILE.institution,
        courseName: user.courseName?.trim() || undefined,
        shift: SHIFT_OPTION_LABELS[user.shift],
        validity: HOME_STUDENT_PROFILE.validity,
        registrationCode,
        verificationCode: `${registrationCode}-OK`,
    };
}
