import { HOME_STUDENT_PROFILE } from "@/lib/home";
import { FormErrors } from "@/types/form";
import { StudentPassProfile } from "@/types/home";
import { ShiftOption, UserProfile } from "@/types/user";

export const SHIFT_OPTION_LABELS: Record<ShiftOption, string> = {
    MANHA: "Manhã",
    TARDE: "Tarde",
    NOITE: "Noite",
};

export const SHIFT_SELECT_OPTIONS: ReadonlyArray<{ value: ShiftOption; label: string }> = [
    { value: "MANHA", label: SHIFT_OPTION_LABELS.MANHA },
    { value: "TARDE", label: SHIFT_OPTION_LABELS.TARDE },
    { value: "NOITE", label: SHIFT_OPTION_LABELS.NOITE },
];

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

function isShiftOption(value: string): value is ShiftOption {
    return value === "MANHA" || value === "TARDE" || value === "NOITE";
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
    shift: string;
    password: string;
    confirmPassword: string;
}): FormErrors {
    const errors: FormErrors = {};

    if (input.name.trim().length < 2) {
        errors.name = "Informe seu nome completo.";
    }
    if (stripDigits(input.cpf).length !== 11) {
        errors.cpf = "Informe um CPF válido com 11 dígitos.";
    }
    if (!isValidEmail(input.email)) {
        errors.email = "Informe um e-mail válido.";
    }
    if (!input.institution.trim()) {
        errors.institution = "Informe sua instituição de ensino.";
    }
    if (!isShiftOption(input.shift)) {
        errors.shift = "Selecione um turno.";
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
    shift: string;
}): FormErrors {
    const errors: FormErrors = {};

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
    if (!input.institution.trim()) {
        errors.institution = "Informe sua instituição de ensino.";
    }
    if (!isShiftOption(input.shift)) {
        errors.shift = "Selecione um turno.";
    }

    return errors;
}

export function toStudentPassProfile(user: UserProfile): StudentPassProfile {
    const paddedId = String(user.id).padStart(4, "0");
    const year = HOME_STUDENT_PROFILE.validity.split(".")[0] || "2026";
    const registrationCode = `BP-${year}-${paddedId}`;

    return {
        name: user.name.trim() || HOME_STUDENT_PROFILE.name,
        institution: user.institution.trim() || HOME_STUDENT_PROFILE.institution,
        shift: SHIFT_OPTION_LABELS[user.shift],
        validity: HOME_STUDENT_PROFILE.validity,
        registrationCode,
        verificationCode: `${registrationCode}-OK`,
    };
}
