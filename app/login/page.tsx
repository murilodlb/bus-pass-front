'use client';

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AuthCardShell from "@/components/AuthCardShell";
import PasswordInput from "@/components/PasswordInput";
import { validateLoginInput } from "@/lib/user";
import { UserServiceError, loginUser } from "@/services/users";
import { FormErrors } from "@/types/form";

const ERROR_TEXT_CLASS = "mt-1 text-sm font-medium text-status-rejected dark:text-red-300";

export default function LoginPage(): React.JSX.Element {
    const router = useRouter();
    const [email, setEmail] = useState<string>("");
    const [password, setPassword] = useState<string>("");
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

        const validationErrors = validateLoginInput({ email, password });
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        submittingRef.current = true;
        setIsSubmitting(true);
        setErrors({});

        try {
            await loginUser({ email, password });
            router.push("/home");
            router.refresh();
        } catch (error) {
            const message =
                error instanceof UserServiceError
                    ? error.message
                    : "Não foi possível entrar. Tente novamente.";
            setErrors({ global: message });
        } finally {
            submittingRef.current = false;
            setIsSubmitting(false);
        }
    };

    return (
        <AuthCardShell
            //title="Entrar no BusPass"
            //subtitle="Acesse sua conta para acompanhar seus documentos e horários."
            title=""
            subtitle=""
            footerPrompt="Ainda não tem conta?"
            footerLinkLabel="Criar cadastro"
            footerLinkHref="/user/sign-up"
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

                <div>
                    <label
                        htmlFor="login-email"
                        className="mb-1.5 block text-sm font-semibold text-heading"
                    >
                        E-mail
                    </label>
                    <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        disabled={isSubmitting}
                        placeholder="estudante@escola.edu.br"
                        value={email}
                        aria-invalid={Boolean(errors.email)}
                        aria-describedby={errors.email ? "login-email-error" : undefined}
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
                        <p id="login-email-error" className={ERROR_TEXT_CLASS}>
                            {errors.email}
                        </p>
                    )}
                </div>

                <PasswordInput
                    id="login-password"
                    label="Senha"
                    value={password}
                    autoComplete="current-password"
                    placeholder="Digite sua senha"
                    disabled={isSubmitting}
                    error={errors.password}
                    onChange={(nextValue) => {
                        setPassword(nextValue);
                        clearFieldError("password");
                    }}
                />

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-base border border-transparent bg-brand px-5 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isSubmitting ? "Entrando..." : "Entrar"}
                </button>
            </form>
        </AuthCardShell>
    );
}
