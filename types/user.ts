export type StudyShift = "MATUTINO" | "VESPERTINO" | "NOTURNO";

export type CredentialStatus = "ATIVA" | "REVOGADA" | "EXPIRADA";

export interface StudentProfile {
    id: number;
    userId: number;
    instituteName: string;
    courseName: string;
    shift: StudyShift;
    createdAt: string;
    updatedAt: string;
}

export interface UpsertStudentProfilePayload {
    instituteName: string;
    courseName: string;
    shift: StudyShift;
}

export interface User {
    id: number;
    name: string;
    email: string;
    phone: string;
}

export interface CreateUserPayload {
    name: string;
    email: string;
    phone: string;
}

export interface UpdateUserPhonePayload {
    phone: string;
}

export interface UserProfile {
    id: number;
    name: string;
    cpf: string;
    email: string;
    phone: string;
    institution: string;
    courseName: string;
    shift: StudyShift;
    boardingPoint?: string;
}

export interface LoginPayload {
    email: string;
    password: string;
}

export interface SignUpPayload {
    name: string;
    cpf: string;
    email: string;
    institution: string;
    courseName?: string;
    shift: StudyShift;
    password: string;
}

export interface UpdateUserProfilePayload {
    name: string;
    email: string;
    phone: string;
    institution: string;
    courseName: string;
    shift: StudyShift;
    boardingPoint?: string;
}
