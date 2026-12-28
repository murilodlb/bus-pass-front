export type ShiftOption = "MANHA" | "TARDE" | "NOITE";

export interface UserProfile {
    id: number;
    name: string;
    cpf: string;
    email: string;
    phone: string;
    institution: string;
    shift: ShiftOption;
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
    shift: ShiftOption;
    password: string;
}

export interface UpdateUserProfilePayload {
    name: string;
    email: string;
    phone: string;
    institution: string;
    shift: ShiftOption;
    boardingPoint?: string;
}
