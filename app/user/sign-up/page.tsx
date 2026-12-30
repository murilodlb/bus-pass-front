'use client';

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AuthCardShell from "@/components/AuthCardShell";
import PasswordInput from "@/components/PasswordInput";
import { parseApiError } from "@/lib/api-errors";
import { setCurrentUserId } from "@/lib/session";
import {
    SHIFT_SELECT_OPTIONS,
    formatCpf,
    formatPhone,
    isStudyShift,
    mapUserFieldErrors,
    validateSignUpInput,
} from "@/lib/user";
import { createUser, upsertStudentProfile } from "@/services/users";
import { FormErrors } from "@/types/form";

const ERROR_TEXT_CLASS = "mt-1 text-sm font-medium text-status-rejected dark:text-red-300";

export default function SignUpPage(): React.JSX.Element {
    const router = useRouter();
    const [name, setName] = useState<string>("");
    const [cpf, setCpf] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [phone, setPhone] = useState<string>("");
    const [institution, setInstitution] = useState<string>("");
    const [courseName, setCourseName] = useState<string>("");
    const [shift, setShift] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [confirmPassword, setConfirmPassword] = useState<string>("");
    const [errors, setErrors] = useState<FormErrors>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const submittingRef = useRef<boolean>(false);

    const clearFieldError = (field: string): void => {
        setErrors((prev) => ({ ...prev, [field]: undefined, global: undefined }));
    };

    const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>): Promise<void> => {
        event.preventDefault();
        if (submittingRef.current) {
            return;
        }

        const validationErrors = validateSignUpInput({
            name,
            cpf,
            email,
            phone,
            institution,
            courseName,
            shift,
            password,
            confirmPassword,
        });
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        if (!isStudyShift(shift)) {
            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        setErrors({});

        try {
            const created = await createUser({
                name,
                email,
                phone,
            });
            setCurrentUserId(created.id);

            let studentSaved = false;
            if (courseName.trim()) {
                try {
                    await upsertStudentProfile(created.id, {
                        instituteName: institution,
                        courseName,
                        shift,
                    });
                    studentSaved = true;
                } catch {
                    studentSaved = false;
                }
            }

            router.push(studentSaved ? "/home" : "/user");
            router.refresh();
        } catch (error) {
            const parsed = parseApiError(
                error,
                "Não foi possível concluir seu cadastro. Tente novamente."
            );
            setErrors({
                ...mapUserFieldErrors(parsed.fields),
                global: parsed.message,
            });
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    return (
        <AuthCardShell
            title="Criar conta"
            subtitle="Preencha seus dados para solicitar o passe do transporte escolar."
            footerPrompt="Já possui cadastro?"
            footerLinkLabel="Entrar"
            footerLinkHref="/login"
            maxWidth="lg"
        >
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {errors.global && (
                    <div
                        role="alert"
                        className="rounded-base border border-status-rejected/40 bg-status-rejected/15 p-3.5 text-sm font-semibold text-heading"
                    >
                        {errors.global}
                    </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                        <label
                            htmlFor="signup-name"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            Nome completo
                        </label>
                        <input
                            id="signup-name"
                            type="text"
                            autoComplete="name"
                            disabled={isSubmitting}
                            placeholder="Seu nome completo"
                            value={name}
                            aria-invalid={Boolean(errors.name)}
                            aria-describedby={errors.name ? "signup-name-error" : undefined}
                            onChange={(event) => {
                                setName(event.target.value);
                                clearFieldError("name");
                            }}
                            className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                errors.name
                                    ? "border-red-500 focus:border-red-500"
                                    : "border-default-medium focus:border-brand"
                            }`}
                        />
                        {errors.name && (
                            <p id="signup-name-error" className={ERROR_TEXT_CLASS}>
                                {errors.name}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="signup-cpf"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            CPF
                        </label>
                        <input
                            id="signup-cpf"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            disabled={isSubmitting}
                            placeholder="000.000.000-00"
                            value={cpf}
                            aria-invalid={Boolean(errors.cpf)}
                            aria-describedby={errors.cpf ? "signup-cpf-error" : undefined}
                            onChange={(event) => {
                                setCpf(formatCpf(event.target.value));
                                clearFieldError("cpf");
                            }}
                            className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                errors.cpf
                                    ? "border-red-500 focus:border-red-500"
                                    : "border-default-medium focus:border-brand"
                            }`}
                        />
                        {errors.cpf && (
                            <p id="signup-cpf-error" className={ERROR_TEXT_CLASS}>
                                {errors.cpf}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="signup-email"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            E-mail
                        </label>
                        <input
                            id="signup-email"
                            type="email"
                            autoComplete="email"
                            disabled={isSubmitting}
                            placeholder="estudante@escola.edu.br"
                            value={email}
                            aria-invalid={Boolean(errors.email)}
                            aria-describedby={errors.email ? "signup-email-error" : undefined}
                            onChange={(event) => {
                                setEmail(event.target.value);
                                clearFieldError("email");
                            }}
                            className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                errors.email
                                    ? "border-red-500 focus:border-red-500"
                                    : "border-default-medium focus:border-brand"
                            }`}
                        />
                        {errors.email && (
                            <p id="signup-email-error" className={ERROR_TEXT_CLASS}>
                                {errors.email}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="signup-phone"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            Telefone / WhatsApp
                        </label>
                        <input
                            id="signup-phone"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel"
                            disabled={isSubmitting}
                            placeholder="(00) 00000-0000"
                            value={phone}
                            aria-invalid={Boolean(errors.phone)}
                            aria-describedby={errors.phone ? "signup-phone-error" : undefined}
                            onChange={(event) => {
                                setPhone(formatPhone(event.target.value));
                                clearFieldError("phone");
                            }}
                            className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                errors.phone
                                    ? "border-red-500 focus:border-red-500"
                                    : "border-default-medium focus:border-brand"
                            }`}
                        />
                        {errors.phone && (
                            <p id="signup-phone-error" className={ERROR_TEXT_CLASS}>
                                {errors.phone}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="signup-institution"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            Instituição de ensino
                        </label>
                        <input
                            id="signup-institution"
                            type="text"
                            disabled={isSubmitting}
                            placeholder="Ex.: Escola Estadual, IFRN, UFRN"
                            value={institution}
                            aria-invalid={Boolean(errors.institution)}
                            aria-describedby={
                                errors.institution ? "signup-institution-error" : undefined
                            }
                            onChange={(event) => {
                                setInstitution(event.target.value);
                                clearFieldError("institution");
                            }}
                            className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                errors.institution
                                    ? "border-red-500 focus:border-red-500"
                                    : "border-default-medium focus:border-brand"
                            }`}
                        />
                        {errors.institution && (
                            <p id="signup-institution-error" className={ERROR_TEXT_CLASS}>
                                {errors.institution}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="signup-course"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            Curso / Série (opcional)
                        </label>
                        <input
                            id="signup-course"
                            type="text"
                            disabled={isSubmitting}
                            placeholder="Ex.: Ensino Médio, Técnico em Informática, Engenharia"
                            value={courseName}
                            aria-invalid={Boolean(errors.courseName)}
                            aria-describedby={
                                errors.courseName ? "signup-course-error" : undefined
                            }
                            onChange={(event) => {
                                setCourseName(event.target.value);
                                clearFieldError("courseName");
                            }}
                            className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                errors.courseName
                                    ? "border-red-500 focus:border-red-500"
                                    : "border-default-medium focus:border-brand"
                            }`}
                        />
                        {errors.courseName && (
                            <p id="signup-course-error" className={ERROR_TEXT_CLASS}>
                                {errors.courseName}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="signup-shift"
                            className="mb-1.5 block text-sm font-semibold text-heading"
                        >
                            Turno
                        </label>
                        <select
                            id="signup-shift"
                            disabled={isSubmitting}
                            value={shift}
                            aria-invalid={Boolean(errors.shift)}
                            aria-describedby={errors.shift ? "signup-shift-error" : undefined}
                            onChange={(event) => {
                                setShift(event.target.value);
                                clearFieldError("shift");
                            }}
                            className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                errors.shift
                                    ? "border-red-500 focus:border-red-500"
                                    : "border-default-medium focus:border-brand"
                            }`}
                        >
                            <option value="">Selecione o turno</option>
                            {SHIFT_SELECT_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                        {errors.shift && (
                            <p id="signup-shift-error" className={ERROR_TEXT_CLASS}>
                                {errors.shift}
                            </p>
                        )}
                    </div>

                    <PasswordInput
                        id="signup-password"
                        label="Senha"
                        value={password}
                        autoComplete="new-password"
                        placeholder="Mínimo de 6 caracteres"
                        disabled={isSubmitting}
                        error={errors.password}
                        onChange={(nextValue) => {
                            setPassword(nextValue);
                            clearFieldError("password");
                        }}
                    />

                    <PasswordInput
                        id="signup-confirm-password"
                        label="Confirmar senha"
                        value={confirmPassword}
                        autoComplete="new-password"
                        placeholder="Repita a senha"
                        disabled={isSubmitting}
                        error={errors.confirmPassword}
                        onChange={(nextValue) => {
                            setConfirmPassword(nextValue);
                            clearFieldError("confirmPassword");
                        }}
                    />
                </div>

                <p className="text-xs text-body">
                    Nesta versão sem autenticação, nome, e-mail, telefone e dados escolares
                    (quando o curso ou série for informado) são salvos no servidor.
                </p>

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-base border border-transparent bg-brand px-5 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isSubmitting ? "Cadastrando..." : "Criar conta"}
                </button>
            </form>
        </AuthCardShell>
    );
}
