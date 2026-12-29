'use client';

import Link from "next/link";
import LoadingSpinner from "@/components/LoadingSpinner";
import {
    SHIFT_OPTION_LABELS,
    SHIFT_SELECT_OPTIONS,
    formatPhone,
    getInitials,
} from "@/lib/user";
import { FormErrors } from "@/types/form";
import { UserProfile } from "@/types/user";

const ERROR_TEXT_CLASS = "mt-1 text-sm font-medium text-status-rejected dark:text-red-300";

export interface ProfileFormValues {
    name: string;
    email: string;
    phone: string;
    institution: string;
    courseName: string;
    shift: string;
    boardingPoint: string;
}

export interface UserProfileViewProps {
    profile: UserProfile | null;
    formValues: ProfileFormValues;
    isLoading: boolean;
    loadError: string | null;
    isStudentProfileIncomplete?: boolean;
    studentProfileError?: string | null;
    errors: FormErrors;
    isSaving: boolean;
    saveSuccess: boolean;
    isLoggingOut: boolean;
    onFieldChange: (field: keyof ProfileFormValues, value: string) => void;
    onSubmit: (event: React.SubmitEvent<HTMLFormElement>) => void;
    onRetryLoad: () => void;
    onRetryStudentProfile?: () => void;
    onLogout: () => void;
}

export function UserProfileView({
    profile,
    formValues,
    isLoading,
    loadError,
    isStudentProfileIncomplete = false,
    studentProfileError = null,
    errors,
    isSaving,
    saveSuccess,
    isLoggingOut,
    onFieldChange,
    onSubmit,
    onRetryLoad,
    onRetryStudentProfile,
    onLogout,
}: UserProfileViewProps): React.JSX.Element {
    const isBusy = isSaving || isLoggingOut;

    if (isLoading) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
                <LoadingSpinner />
            </div>
        );
    }

    if (loadError || !profile) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
                <div
                    role="alert"
                    className="space-y-4 rounded-base border border-status-rejected/40 bg-status-rejected/15 p-6 text-heading"
                >
                    <h1 className="text-xl font-bold">Erro ao carregar perfil</h1>
                    <p className="text-sm">
                        {loadError ?? "Não foi possível carregar os dados da sua conta."}
                    </p>
                    <button
                        type="button"
                        onClick={onRetryLoad}
                        className="inline-flex min-h-11 items-center justify-center rounded-base bg-brand px-4 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                    >
                        Tentar novamente
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
            <header className="space-y-1.5">
                <h1 className="text-3xl font-bold tracking-tight text-heading">Meu Perfil</h1>
                <p className="text-base text-body">
                    Mantenha seus dados pessoais e do transporte escolar atualizados.
                </p>
            </header>

            <section
                aria-label="Resumo da conta"
                className="flex flex-col gap-4 rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between"
            >
                <div className="flex items-center gap-4">
                    <div
                        aria-hidden="true"
                        className="flex size-14 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-brand-text"
                    >
                        {getInitials(profile.name)}
                    </div>
                    <div className="min-w-0">
                        <h2 className="truncate text-lg font-bold text-heading">{profile.name}</h2>
                        <p className="truncate text-sm text-body">{profile.email}</p>
                        <p className="mt-0.5 text-sm font-medium text-heading">
                            {profile.institution}
                            {profile.courseName.trim() ? ` • ${profile.courseName.trim()}` : ""} •
                            Turno: {SHIFT_OPTION_LABELS[profile.shift]}
                        </p>
                    </div>
                </div>

                <Link
                    href="/documents"
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-default-medium bg-nav-card px-4 py-2.5 text-sm font-semibold text-heading transition-colors hover:bg-nav-card-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                >
                    Ver Meus Documentos
                </Link>
            </section>

            <section className="rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs">
                <h2 className="mb-4 text-xl font-bold text-heading">Dados Pessoais e Escolares</h2>

                <form onSubmit={onSubmit} noValidate className="space-y-4">
                    {studentProfileError && (
                        <div
                            role="alert"
                            className="flex flex-col gap-3 rounded-base border border-status-rejected/40 bg-status-rejected/15 p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                            <p className="font-semibold text-red-700 dark:text-red-300">
                                {studentProfileError}
                            </p>
                            <button
                                type="button"
                                onClick={onRetryStudentProfile}
                                className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-default-medium bg-neutral-primary px-4 py-2 text-sm font-semibold text-heading transition-colors hover:bg-neutral-secondary-medium focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium"
                            >
                                Tentar novamente
                            </button>
                        </div>
                    )}

                    {isStudentProfileIncomplete && !studentProfileError && (
                        <div
                            role="status"
                            className="rounded-base border border-status-pending/40 bg-status-pending/15 p-3.5 text-sm font-medium text-heading"
                        >
                            Complete seus dados escolares para liberar a emissão da carteirinha digital.
                        </div>
                    )}

                    {saveSuccess && (
                        <div
                            role="status"
                            className="rounded-base border border-status-approved/40 bg-status-approved/15 p-3.5 text-sm font-semibold text-heading"
                        >
                            Dados atualizados com sucesso.
                        </div>
                    )}

                    {errors.global && (
                        <div
                            role="alert"
                            className="rounded-base border border-status-rejected/40 bg-status-rejected/15 p-3.5 text-sm font-semibold text-heading"
                        >
                            {errors.global}
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div>
                            <label
                                htmlFor="profile-name"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                Nome completo
                            </label>
                            <input
                                id="profile-name"
                                type="text"
                                autoComplete="name"
                                disabled={isBusy}
                                value={formValues.name}
                                aria-invalid={Boolean(errors.name)}
                                aria-describedby={errors.name ? "profile-name-error" : undefined}
                                onChange={(event) => onFieldChange("name", event.target.value)}
                                className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                    errors.name
                                        ? "border-red-500 focus:border-red-500"
                                        : "border-default-medium focus:border-brand"
                                }`}
                            />
                            {errors.name && (
                                <p id="profile-name-error" className={ERROR_TEXT_CLASS}>
                                    {errors.name}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="profile-cpf"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                CPF
                            </label>
                            <input
                                id="profile-cpf"
                                type="text"
                                value={profile.cpf}
                                disabled
                                readOnly
                                aria-describedby="profile-cpf-helper"
                                className="block min-h-11 w-full cursor-not-allowed rounded-base border border-default bg-neutral-secondary-medium px-3 py-2.5 text-sm text-body opacity-80"
                            />
                            <p id="profile-cpf-helper" className="mt-1 text-xs text-body">
                                Para alterar o CPF, procure a secretaria.
                            </p>
                        </div>

                        <div>
                            <label
                                htmlFor="profile-email"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                E-mail
                            </label>
                            <input
                                id="profile-email"
                                type="email"
                                autoComplete="email"
                                disabled={isBusy}
                                value={formValues.email}
                                aria-invalid={Boolean(errors.email)}
                                aria-describedby={errors.email ? "profile-email-error" : undefined}
                                onChange={(event) => onFieldChange("email", event.target.value)}
                                className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                    errors.email
                                        ? "border-red-500 focus:border-red-500"
                                        : "border-default-medium focus:border-brand"
                                }`}
                            />
                            {errors.email && (
                                <p id="profile-email-error" className={ERROR_TEXT_CLASS}>
                                    {errors.email}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="profile-phone"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                Telefone / WhatsApp
                            </label>
                            <input
                                id="profile-phone"
                                type="tel"
                                inputMode="numeric"
                                autoComplete="tel"
                                disabled={isBusy}
                                placeholder="(00) 00000-0000"
                                value={formValues.phone}
                                aria-invalid={Boolean(errors.phone)}
                                aria-describedby={errors.phone ? "profile-phone-error" : undefined}
                                onChange={(event) =>
                                    onFieldChange("phone", formatPhone(event.target.value))
                                }
                                className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                    errors.phone
                                        ? "border-red-500 focus:border-red-500"
                                        : "border-default-medium focus:border-brand"
                                }`}
                            />
                            {errors.phone && (
                                <p id="profile-phone-error" className={ERROR_TEXT_CLASS}>
                                    {errors.phone}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="profile-institution"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                Instituição de ensino
                            </label>
                            <input
                                id="profile-institution"
                                type="text"
                                disabled={isBusy}
                                value={formValues.institution}
                                aria-invalid={Boolean(errors.institution)}
                                aria-describedby={
                                    errors.institution ? "profile-institution-error" : undefined
                                }
                                onChange={(event) =>
                                    onFieldChange("institution", event.target.value)
                                }
                                className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                    errors.institution
                                        ? "border-red-500 focus:border-red-500"
                                        : "border-default-medium focus:border-brand"
                                }`}
                            />
                            {errors.institution && (
                                <p id="profile-institution-error" className={ERROR_TEXT_CLASS}>
                                    {errors.institution}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="profile-course"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                Curso / Série
                            </label>
                            <input
                                id="profile-course"
                                type="text"
                                disabled={isBusy}
                                placeholder="Ex.: Ensino Médio, Técnico em Informática, Engenharia"
                                value={formValues.courseName}
                                aria-invalid={Boolean(errors.courseName)}
                                aria-describedby={
                                    errors.courseName ? "profile-course-error" : undefined
                                }
                                onChange={(event) =>
                                    onFieldChange("courseName", event.target.value)
                                }
                                className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60 ${
                                    errors.courseName
                                        ? "border-red-500 focus:border-red-500"
                                        : "border-default-medium focus:border-brand"
                                }`}
                            />
                            {errors.courseName && (
                                <p id="profile-course-error" className={ERROR_TEXT_CLASS}>
                                    {errors.courseName}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="profile-shift"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                Turno
                            </label>
                            <select
                                id="profile-shift"
                                disabled={isBusy}
                                value={formValues.shift}
                                aria-invalid={Boolean(errors.shift)}
                                aria-describedby={errors.shift ? "profile-shift-error" : undefined}
                                onChange={(event) => onFieldChange("shift", event.target.value)}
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
                                <p id="profile-shift-error" className={ERROR_TEXT_CLASS}>
                                    {errors.shift}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="profile-boarding-point"
                                className="mb-1.5 block text-sm font-semibold text-heading"
                            >
                                Bairro / Ponto de embarque
                            </label>
                            <input
                                id="profile-boarding-point"
                                type="text"
                                disabled={isBusy}
                                placeholder="Ex.: Centro, em frente à praça"
                                value={formValues.boardingPoint}
                                onChange={(event) =>
                                    onFieldChange("boardingPoint", event.target.value)
                                }
                                className="block min-h-11 w-full rounded-base border border-default-medium bg-neutral-secondary-low px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus:border-brand focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={isBusy}
                            className="inline-flex min-h-11 items-center justify-center rounded-base border border-transparent bg-brand px-5 py-2.5 text-sm font-semibold text-brand-text shadow-xs transition-colors hover:bg-brand-strong focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {isSaving ? "Salvando..." : "Salvar alterações"}
                        </button>
                    </div>
                </form>
            </section>

            <section className="flex flex-col gap-4 rounded-base border border-default bg-neutral-primary-soft p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                    <h2 className="text-lg font-bold text-heading">Sessão</h2>
                    <p className="text-sm text-body">
                        Encerre sua sessão neste dispositivo com segurança.
                    </p>
                </div>

                <button
                    type="button"
                    disabled={isBusy}
                    onClick={onLogout}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-base border border-danger/50 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-heading transition-colors hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-medium disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {isLoggingOut ? "Saindo..." : "Sair da conta"}
                </button>
            </section>
        </div>
    );
}
