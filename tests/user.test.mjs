import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
    createMemoryStorage,
    createTestJiti,
    createThrowingStorage,
    renderWithNavigation,
} from "./helpers/render.mjs";

const jiti = createTestJiti(import.meta.url);
const {
    STUDENT_PROFILE_TEXT_MAX_LENGTH,
    SHIFT_OPTION_LABELS,
    SHIFT_SELECT_OPTIONS,
    stripDigits,
    formatCpf,
    formatPhone,
    getInitials,
    isValidEmail,
    isStudyShift,
    normalizeStudyShift,
    normalizeSchoolText,
    validateLoginInput,
    validateSignUpInput,
    validateStudentProfileInput,
    validateProfileUpdateInput,
    mapStudentProfileFieldErrors,
    mergeUserProfile,
    validateCreateUserInput,
    mapUserFieldErrors,
    validateUserPhoneInput,
    hasPhoneChanged,
    toProfileSnapshot,
    computeProfileChanges,
    toStudentPassProfile,
    applyPersistedStudentProfile,
} = await jiti.import("../lib/user.ts");
const { HOME_STUDENT_PROFILE } = await jiti.import("../lib/home.ts");
const {
    USER_ID_STORAGE_KEY,
    DEFAULT_DEMO_USER_ID,
    getCurrentUserId,
    setCurrentUserId,
    clearCurrentUserId,
} = await jiti.import("../lib/session.ts");
const {
    USER_PROFILES_STORAGE_KEY,
    USER_BOARDING_POINTS_STORAGE_KEY,
    UserServiceError,
    resetFallbackUserStore,
    loginUser,
    registerUser,
    getUserProfile,
    updateUserProfile,
    logoutUser,
    getStudentProfile,
    upsertStudentProfile,
    listUsers,
    getUserById,
    createUser,
    updateUserPhone,
    saveProfileChanges,
    getLocalBoardingPoint,
    saveLocalBoardingPoint,
} = await jiti.import("../services/users.ts");
const apiModule = await jiti.import("../services/api.ts");
const api = apiModule.default ?? apiModule;

test("stripDigits, formatCpf, and formatPhone handle partial, punctuated, and overflowing inputs", () => {
    assert.equal(stripDigits("123.456.789-01"), "12345678901");
    assert.equal(formatCpf("12345"), "123.45");
    assert.equal(formatCpf("12345678901"), "123.456.789-01");
    assert.equal(formatCpf("123.456.789-0199"), "123.456.789-01");
    assert.equal(formatPhone("8432109876"), "(84) 3210-9876");
    assert.equal(formatPhone("84999998888"), "(84) 99999-8888");
    assert.equal(formatPhone("(84) 99999-888899"), "(84) 99999-8888");
});

test("getInitials ignores Portuguese prepositions and falls back cleanly", () => {
    assert.equal(getInitials("Ana Beatriz Ferreira"), "AF");
    assert.equal(getInitials("Maria da Silva"), "MS");
    assert.equal(getInitials("João"), "JO");
    assert.equal(getInitials("   "), "ES");
});

test("validateLoginInput, validateSignUpInput, and validateProfileUpdateInput accumulate all field errors simultaneously", () => {
    assert.equal(isValidEmail("estudante@escola.edu.br"), true);
    assert.equal(isValidEmail("invalido"), false);

    const loginErrors = validateLoginInput({ email: "invalido", password: "" });
    assert.ok(loginErrors.email);
    assert.ok(loginErrors.password);

    const signUpErrors = validateSignUpInput({
        name: " ",
        cpf: "12345",
        email: "bad-email",
        institution: "",
        shift: "",
        password: "123",
        confirmPassword: "456",
    });
    assert.ok(signUpErrors.name);
    assert.ok(signUpErrors.cpf);
    assert.ok(signUpErrors.email);
    assert.ok(signUpErrors.institution);
    assert.ok(signUpErrors.shift);
    assert.ok(signUpErrors.password);
    assert.ok(signUpErrors.confirmPassword);

    const profileErrors = validateProfileUpdateInput({
        name: "",
        email: "bad",
        phone: "84999",
        institution: "",
        courseName: "",
        shift: "",
    });
    assert.ok(profileErrors.name);
    assert.ok(profileErrors.email);
    assert.ok(profileErrors.phone);
    assert.ok(profileErrors.institution);
    assert.ok(profileErrors.courseName);
    assert.ok(profileErrors.shift);

    const validProfileErrors = validateProfileUpdateInput({
        name: "Ana Beatriz",
        email: "ana@escola.edu.br",
        phone: "",
        institution: "IFRN",
        courseName: "Técnico em Informática",
        shift: "NOTURNO",
    });
    assert.deepEqual(validProfileErrors, {});
});

test("session helpers persist, read, and clear active user ID safely", () => {
    const storage = createMemoryStorage();
    assert.equal(getCurrentUserId(storage), DEFAULT_DEMO_USER_ID);
    setCurrentUserId(42, storage);
    assert.equal(storage.getItem(USER_ID_STORAGE_KEY), "42");
    assert.equal(getCurrentUserId(storage), 42);
    clearCurrentUserId(storage);
    assert.equal(storage.getItem(USER_ID_STORAGE_KEY), null);
    assert.equal(getCurrentUserId(storage), DEFAULT_DEMO_USER_ID);
});

test("users service persists profiles without plaintext passwords, keeps CPF immutable, and checks registered credentials", async () => {
    const storage = createMemoryStorage();
    const demoPassword = "senha-teste-demo";

    const created = await registerUser(
        {
            name: "Lucas Oliveira",
            cpf: "123.456.789-01",
            email: "lucas@escola.edu.br",
            institution: "IFRN",
            courseName: "Técnico em TI",
            shift: "VESPERTINO",
            password: demoPassword,
        },
        storage
    );

    assert.equal(getCurrentUserId(storage), created.id);
    assert.ok(storage.getItem(USER_PROFILES_STORAGE_KEY));
    assert.ok(!storage.dump().includes(demoPassword), "Plaintext password must never be persisted");

    await assert.rejects(
        () =>
            registerUser(
                {
                    name: "Outro Nome",
                    cpf: "999.888.777-66",
                    email: "LUCAS@escola.edu.br",
                    institution: "IFRN",
                    shift: "NOTURNO",
                    password: "other-password",
                },
                storage
            ),
        (err) => err instanceof UserServiceError && err.message === "Já existe um cadastro com este e-mail ou CPF."
    );

    await assert.rejects(
        () =>
            registerUser(
                {
                    name: "Outro Nome",
                    cpf: "12345678901",
                    email: "outro@escola.edu.br",
                    institution: "IFRN",
                    shift: "NOTURNO",
                    password: "other-password",
                },
                storage
            ),
        (err) => err instanceof UserServiceError && err.message === "Já existe um cadastro com este e-mail ou CPF."
    );

    const fetched = await getUserProfile(created.id, storage);
    assert.equal(fetched.email, "lucas@escola.edu.br");
    assert.equal(fetched.cpf, "123.456.789-01");

    const updated = await updateUserProfile(
        created.id,
        {
            name: "Lucas Henrique Oliveira",
            email: "lucas.henrique@escola.edu.br",
            phone: "(84) 99999-8888",
            institution: "UFRN",
            courseName: "Técnico em Redes",
            shift: "NOTURNO",
            boardingPoint: "Praça Central",
            cpf: "000.000.000-00",
        },
        storage
    );
    assert.equal(updated.cpf, "123.456.789-01");
    assert.equal(updated.phone, "(84) 99999-8888");
    assert.equal(updated.boardingPoint, "Praça Central");

    await logoutUser(storage);
    assert.equal(storage.getItem(USER_ID_STORAGE_KEY), null);

    await assert.rejects(
        () => loginUser({ email: "lucas.henrique@escola.edu.br", password: "wrong-password" }, storage),
        (err) => err instanceof UserServiceError && err.message === "E-mail ou senha incorretos."
    );

    const loggedIn = await loginUser(
        { email: "lucas.henrique@escola.edu.br", password: demoPassword },
        storage
    );
    assert.equal(loggedIn.id, created.id);
    assert.equal(getCurrentUserId(storage), created.id);

    const freshStorage = createMemoryStorage();
    const demoUser = await loginUser(
        { email: "visitante@escola.edu.br", password: "any-password" },
        freshStorage
    );
    assert.equal(demoUser.email, "visitante@escola.edu.br");
    assert.equal(getCurrentUserId(freshStorage), demoUser.id);
});

test("users service falls back to in-memory store when storage throws", async () => {
    resetFallbackUserStore();
    const broken = createThrowingStorage();

    try {
        const created = await registerUser(
            {
                name: "Mariana Souza",
                cpf: "111.222.333-44",
                email: "mariana@escola.edu.br",
                institution: "ETEC",
                shift: "MATUTINO",
                password: "password123",
            },
            broken
        );
        const loaded = await getUserProfile(created.id, broken);
        assert.equal(loaded.name, "Mariana Souza");
        await logoutUser(broken);
    } finally {
        resetFallbackUserStore();
    }
});

test("toStudentPassProfile maps shift labels and preserves validity", () => {
    assert.equal(SHIFT_OPTION_LABELS.MATUTINO, "Manhã");
    assert.equal(SHIFT_OPTION_LABELS.VESPERTINO, "Tarde");
    assert.equal(SHIFT_OPTION_LABELS.NOTURNO, "Noite");
    assert.equal(SHIFT_SELECT_OPTIONS.length, 3);

    const pass = toStudentPassProfile({
        id: 7,
        name: "Ana Beatriz",
        cpf: "123.456.789-01",
        email: "ana@escola.edu.br",
        phone: "(84) 98888-7777",
        institution: "IFRN",
        courseName: "Técnico em Informática",
        shift: "MATUTINO",
    });

    assert.equal(pass.name, "Ana Beatriz");
    assert.equal(pass.institution, "IFRN");
    assert.equal(pass.courseName, "Técnico em Informática");
    assert.equal(pass.shift, "Manhã");
    assert.equal(pass.validity, HOME_STUDENT_PROFILE.validity);
    assert.match(pass.registrationCode, /^BP-\d{4}-0007$/);
    assert.match(pass.verificationCode, /^BP-\d{4}-0007-OK$/);

    const blankCoursePass = toStudentPassProfile({
        id: 8,
        name: "Carlos Eduardo",
        cpf: "123.456.789-01",
        email: "carlos@escola.edu.br",
        phone: "",
        institution: "IFRN",
        courseName: "   ",
        shift: "NOTURNO",
    });
    assert.equal(blankCoursePass.courseName, undefined);
});

const AuthCardShellModule = await jiti.import("../components/AuthCardShell.tsx");
const AuthCardShell = AuthCardShellModule.default ?? AuthCardShellModule;
const PasswordInputModule = await jiti.import("../components/PasswordInput.tsx");
const PasswordInput = PasswordInputModule.default ?? PasswordInputModule;

test("AuthCardShell renders public min-h-screen main, BrandLogo, card surface, switch link, and home back link", () => {
    const defaultHtml = renderToStaticMarkup(
        React.createElement(
            AuthCardShell,
            {
                title: "Entrar no BusPass",
                subtitle: "Acesse sua conta.",
                footerPrompt: "Ainda não tem conta?",
                footerLinkLabel: "Criar cadastro",
                footerLinkHref: "/user/sign-up",
            },
            React.createElement("p", null, "form content")
        )
    );

    assert.match(defaultHtml, /<main[^>]*class="[^"]*min-h-screen[^"]*bg-neutral-primary/);
    assert.match(defaultHtml, /href="\/"/);
    assert.match(defaultHtml, /bg-neutral-primary-soft/);
    assert.match(defaultHtml, /border-default/);
    assert.match(defaultHtml, /rounded-base/);
    assert.match(defaultHtml, /max-w-md/);
    assert.match(defaultHtml, /<h1[^>]*>Entrar no BusPass<\/h1>/);
    assert.match(defaultHtml, /href="\/user\/sign-up"/);
    assert.ok(defaultHtml.includes("Voltar para o início"));
    assert.match(defaultHtml, /hover:text-brand-accent/);

    const wideHtml = renderToStaticMarkup(
        React.createElement(
            AuthCardShell,
            {
                title: "Criar conta",
                subtitle: "Preencha seus dados.",
                footerPrompt: "Já possui cadastro?",
                footerLinkLabel: "Entrar",
                footerLinkHref: "/login",
                maxWidth: "lg",
            },
            React.createElement("p", null, "wide content")
        )
    );
    assert.match(wideHtml, /max-w-lg/);
});

test("PasswordInput renders accessible toggle button and WCAG AA error wiring", () => {
    const normalHtml = renderToStaticMarkup(
        React.createElement(PasswordInput, {
            id: "login-password",
            label: "Senha",
            value: "",
            onChange: () => {},
            autoComplete: "current-password",
        })
    );
    assert.match(normalHtml, /<label[^>]*for="login-password"[^>]*>Senha<\/label>/);
    assert.match(normalHtml, /<input[^>]*id="login-password"[^>]*type="password"/);
    assert.match(normalHtml, /<button[^>]*type="button"[^>]*aria-label="Mostrar senha"[^>]*aria-pressed="false"/);
    assert.match(normalHtml, /min-h-11/);
    assert.doesNotMatch(normalHtml, /\brequired=""/);

    const errorHtml = renderToStaticMarkup(
        React.createElement(PasswordInput, {
            id: "signup-password",
            label: "Senha",
            value: "123",
            onChange: () => {},
            error: "A senha deve ter pelo menos 6 caracteres.",
        })
    );
    assert.match(errorHtml, /aria-invalid="true"/);
    assert.match(errorHtml, /aria-describedby="signup-password-error"/);
    assert.match(errorHtml, /id="signup-password-error"/);
    assert.match(errorHtml, /text-status-rejected dark:text-red-300/);
    assert.match(errorHtml, /border-red-500/);
    assert.match(errorHtml, /text-heading/);
});

const LoginPageModule = await jiti.import("../app/login/page.tsx");
const LoginPage = LoginPageModule.default ?? LoginPageModule;
const SignUpPageModule = await jiti.import("../app/user/sign-up/page.tsx");
const SignUpPage = SignUpPageModule.default ?? SignUpPageModule;

test("LoginPage renders login form, PasswordInput, links, and min-h-11 submit CTA", () => {
    const html = renderWithNavigation(React.createElement(LoginPage), { pathname: "/login" });

    assert.match(html, /<main[^>]*min-h-screen/);
    assert.ok(html.includes("E-mail"));
    assert.ok(html.includes("Senha"));
    assert.match(html, /<button[^>]*type="submit"[^>]*min-h-11[^>]*>Entrar<\/button>|<button[^>]*min-h-11[^>]*type="submit"[^>]*>Entrar<\/button>/);
    assert.match(html, /href="\/user\/sign-up"/);
    assert.ok(html.includes("Criar cadastro"));
    assert.match(html, /href="\/"/);
    assert.ok(html.includes("Voltar para o início"));
    assert.doesNotMatch(html, /\brequired=""/);
});

test("SignUpPage renders Criar conta wide card with all 7 fields, shift options, and /login switch link", () => {
    const html = renderWithNavigation(React.createElement(SignUpPage), { pathname: "/user/sign-up" });

    assert.match(html, /<main[^>]*min-h-screen/);
    assert.match(html, /max-w-lg/);
    assert.match(html, /<h1[^>]*>Criar conta<\/h1>/);
    assert.ok(html.includes("Preencha seus dados para solicitar o passe do transporte escolar."));
    assert.ok(html.includes("Nome completo"));
    assert.ok(html.includes("CPF"));
    assert.ok(html.includes("E-mail"));
    assert.ok(html.includes("Telefone / WhatsApp"));
    assert.match(html, /id="signup-phone"/);
    assert.ok(html.includes("Instituição de ensino"));
    assert.ok(html.includes("Ex.: Escola Estadual, IFRN, UFRN"));
    assert.ok(html.includes("Turno"));
    assert.ok(html.includes("Manhã"));
    assert.ok(html.includes("Tarde"));
    assert.ok(html.includes("Noite"));
    assert.ok(html.includes("Senha"));
    assert.ok(html.includes("Confirmar senha"));
    assert.match(html, /href="\/login"/);
    assert.doesNotMatch(html, /\brequired=""/);
});

test("LoginPage and SignUpPage satisfy event typing, validation, contrast, and terminology contracts", () => {
    for (const file of ["app/login/page.tsx", "app/user/sign-up/page.tsx"]) {
        const source = fs.readFileSync(file, "utf8");
        assert.match(source, /React\.SubmitEvent<HTMLFormElement>/, `${file} missing SubmitEvent`);
        assert.doesNotMatch(source, /FormEvent/, `${file} must not use deprecated FormEvent`);
        assert.doesNotMatch(source, /\brequired\b/, `${file} must not use native required attribute`);
        assert.match(source, /role="alert"/, `${file} missing role="alert" banner`);
        assert.match(source, /text-status-rejected dark:text-red-300/, `${file} missing AA error text`);
        assert.doesNotMatch(source, /universit|faculdade/i, `${file} contains restricted term`);
        assert.doesNotMatch(source, /:\s*any\b|\bas\s+any\b/, `${file} contains any`);
    }
});

const UserProfileViewModule = await jiti.import("../components/UserProfileView.tsx");
const { UserProfileView } = UserProfileViewModule;
const HomePageModule = await jiti.import("../app/home/page.tsx");
const { HomeDashboardView } = HomePageModule;

const sampleProfile = {
    id: 2,
    name: "Maria da Silva",
    cpf: "123.456.789-01",
    email: "maria@escola.edu.br",
    phone: "(84) 99999-8888",
    institution: "IFRN",
    courseName: "Técnico em Informática",
    shift: "VESPERTINO",
    boardingPoint: "Centro",
};

const makeProfileViewProps = (overrides = {}) => ({
    profile: sampleProfile,
    formValues: {
        name: sampleProfile.name,
        email: sampleProfile.email,
        phone: sampleProfile.phone,
        institution: sampleProfile.institution,
        courseName: sampleProfile.courseName,
        shift: sampleProfile.shift,
        boardingPoint: sampleProfile.boardingPoint,
    },
    isLoading: false,
    loadError: null,
    errors: {},
    isSaving: false,
    saveSuccess: false,
    isLoggingOut: false,
    onFieldChange: () => {},
    onSubmit: () => {},
    onRetryLoad: () => {},
    onLogout: () => {},
    ...overrides,
});

test("UserProfileView renders loading spinner and load-error recovery states", () => {
    const loadingHtml = renderToStaticMarkup(
        React.createElement(UserProfileView, makeProfileViewProps({ isLoading: true, profile: null }))
    );
    assert.match(loadingHtml, /role="status"/);

    const errorHtml = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                profile: null,
                loadError: "Não foi possível carregar seu perfil.",
            })
        )
    );
    assert.match(errorHtml, /role="alert"/);
    assert.ok(errorHtml.includes("Tentar novamente"));
});

test("UserProfileView renders header avatar, readonly CPF, form fields, feedback banners, and sign-out card", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                saveSuccess: true,
                errors: {
                    global: "Não foi possível salvar.",
                    phone: "Informe um telefone válido com DDD.",
                },
            })
        )
    );

    assert.match(html, /<h1[^>]*>Meu Perfil<\/h1>/);
    assert.ok(html.includes("Mantenha seus dados pessoais e do transporte escolar atualizados."));
    assert.ok(html.includes(">MS<"));
    assert.match(html, /href="\/documents"/);
    assert.ok(html.includes("Ver Meus Documentos"));
    assert.ok(html.includes("Dados Pessoais e Escolares"));
    assert.match(html, /<input[^>]*id="profile-cpf"[^>]*disabled=""/);
    assert.ok(html.includes("Para alterar o CPF, procure a secretaria."));
    assert.ok(html.includes("Telefone / WhatsApp"));
    assert.ok(html.includes("Instituição de ensino"));
    assert.ok(html.includes("Turno"));
    assert.ok(html.includes("Bairro / Ponto de embarque"));
    assert.ok(html.includes("Ex.: Centro, em frente à praça"));
    assert.ok(html.includes("Salvar alterações"));
    assert.ok(html.includes("Sessão"));
    assert.ok(html.includes("Sair da conta"));
    assert.match(html, /role="status"[^>]*>[\s\S]*?Dados atualizados com sucesso\./);
    assert.match(html, /role="alert"[^>]*>[\s\S]*?Não foi possível salvar\./);
    assert.match(html, /text-status-rejected dark:text-red-300/);
    assert.doesNotMatch(html, /\brequired=""/);
});

test("HomeDashboardView renders custom profile greeting and defaults to HOME_STUDENT_PROFILE", () => {
    const baseHomeProps = {
        documents: [],
        isDocsLoading: false,
        docsError: null,
        trips: [],
        isTripsLoading: false,
        tripsError: null,
        selectedShift: "ALL",
        isPassModalOpen: false,
        onSelectShift: () => {},
        onOpenPassModal: () => {},
        onClosePassModal: () => {},
        onRetryDocuments: () => {},
        onRetryTrips: () => {},
    };

    const customHtml = renderToStaticMarkup(
        React.createElement(HomeDashboardView, {
            ...baseHomeProps,
            profile: toStudentPassProfile(sampleProfile),
        })
    );
    assert.ok(customHtml.includes("Olá, Maria da Silva"));

    const defaultHtml = renderToStaticMarkup(
        React.createElement(HomeDashboardView, baseHomeProps)
    );
    assert.ok(defaultHtml.includes(`Olá, ${HOME_STUDENT_PROFILE.name}`));
});

test("user profile and home sync satisfy event typing, session, and terminology contracts", () => {
    const userViewSource = fs.readFileSync("components/UserProfileView.tsx", "utf8");
    const userPageSource = fs.readFileSync("app/user/page.tsx", "utf8");
    const homeSource = fs.readFileSync("app/home/page.tsx", "utf8");

    assert.match(userViewSource, /React\.SubmitEvent<HTMLFormElement>/);
    assert.match(userPageSource, /React\.SubmitEvent<HTMLFormElement>/);
    assert.match(userPageSource, /getUserById/);
    assert.match(userPageSource, /listUsers/);
    assert.match(userPageSource, /createUser/);
    assert.match(userPageSource, /setCurrentUserId/);
    assert.match(userPageSource, /saveProfileChanges/);
    assert.match(userPageSource, /mergeUserProfile/);
    assert.match(userPageSource, /logoutUser/);
    assert.match(userPageSource, /router\.push\("\/login"\)/);
    assert.doesNotMatch(userPageSource, /\bgetUserProfile\b/);
    assert.doesNotMatch(userPageSource, /\bupdateUserProfile\b/);
    assert.match(homeSource, /getUserById/);
    assert.match(homeSource, /mergeUserProfile/);
    assert.match(homeSource, /toStudentPassProfile/);
    assert.doesNotMatch(homeSource, /\bgetUserProfile\b/);

    for (const [name, source] of [
        ["components/UserProfileView.tsx", userViewSource],
        ["app/user/page.tsx", userPageSource],
        ["app/home/page.tsx", homeSource],
    ]) {
        assert.doesNotMatch(source, /FormEvent/, `${name} must not use deprecated FormEvent`);
        assert.doesNotMatch(source, /universit|faculdade/i, `${name} contains restricted term`);
        assert.doesNotMatch(source, /:\s*any\b|\bas\s+any\b/, `${name} contains any`);
    }
});

test("updateUserProfile rejects duplicate email owned by another user while allowing own email casing changes", async () => {
    const storage = createMemoryStorage();
    const userA = await registerUser(
        {
            name: "User A",
            cpf: "111.111.111-11",
            email: "a@escola.edu.br",
            institution: "IFRN",
            shift: "MATUTINO",
            password: "passwordA",
        },
        storage
    );
    await registerUser(
        {
            name: "User B",
            cpf: "222.222.222-22",
            email: "b@escola.edu.br",
            institution: "IFRN",
            shift: "VESPERTINO",
            password: "passwordB",
        },
        storage
    );

    await assert.rejects(
        () =>
            updateUserProfile(
                userA.id,
                {
                    name: "User A",
                    email: "B@escola.edu.br",
                    phone: "",
                    institution: "IFRN",
                    courseName: "Técnico em TI",
                    shift: "MATUTINO",
                },
                storage
            ),
        (err) => err instanceof UserServiceError && err.message === "Já existe um cadastro com este e-mail."
    );

    const ownCasing = await updateUserProfile(
        userA.id,
        {
            name: "User A",
            email: "A@escola.edu.br",
            phone: "",
            institution: "IFRN",
            courseName: "Técnico em TI",
            shift: "MATUTINO",
        },
        storage
    );
    assert.equal(ownCasing.email, "a@escola.edu.br");
});

test("users service preserves registered and updated profiles when only setItem throws", async () => {
    resetFallbackUserStore();
    const quotaStorage = {
        getItem() {
            return null;
        },
        setItem() {
            throw new Error("QuotaExceededError");
        },
        removeItem() {},
    };

    try {
        const created = await registerUser(
            {
                name: "Quota User",
                cpf: "333.333.333-33",
                email: "quota@escola.edu.br",
                institution: "ETEC",
                shift: "NOTURNO",
                password: "senha-quota-demo",
            },
            quotaStorage
        );
        const loaded = await getUserProfile(created.id, quotaStorage);
        assert.equal(loaded.name, "Quota User");
        assert.equal(loaded.email, "quota@escola.edu.br");

        const updated = await updateUserProfile(
            created.id,
            {
                name: "Quota User Updated",
                email: "quota@escola.edu.br",
                phone: "(84) 98888-7777",
                institution: "ETEC",
                courseName: "Técnico em Administração",
                shift: "MATUTINO",
            },
            quotaStorage
        );
        assert.equal(updated.name, "Quota User Updated");
        const reloaded = await getUserProfile(created.id, quotaStorage);
        assert.equal(reloaded.name, "Quota User Updated");
    } finally {
        resetFallbackUserStore();
    }
});

test("demo login with unregistered email or dummy CPF does not block subsequent sign-up", async () => {
    const storage = createMemoryStorage();
    await loginUser({ email: "teste@escola.edu.br", password: "any" }, storage);

    const registered = await registerUser(
        {
            name: "Teste Real",
            cpf: "000.000.000-00",
            email: "teste@escola.edu.br",
            institution: "IFRN",
            shift: "NOTURNO",
            password: "realPassword123",
        },
        storage
    );
    assert.equal(registered.email, "teste@escola.edu.br");
    assert.equal(registered.cpf, "000.000.000-00");

    await logoutUser(storage);
    await assert.rejects(
        () => loginUser({ email: "teste@escola.edu.br", password: "wrongPassword" }, storage),
        (err) => err instanceof UserServiceError && err.message === "E-mail ou senha incorretos."
    );
    const loggedIn = await loginUser(
        { email: "teste@escola.edu.br", password: "realPassword123" },
        storage
    );
    assert.equal(loggedIn.id, registered.id);
});

const UserProfilePageModule = await jiti.import("../app/user/page.tsx");
const UserProfilePage = UserProfilePageModule.default ?? UserProfilePageModule;

test("UserProfilePage renders initial loading state within App Router navigation context", () => {
    const html = renderWithNavigation(React.createElement(UserProfilePage), { pathname: "/user" });
    assert.match(html, /role="status"/);
});

test("StudyShift helpers normalize legacy shift values and reject invalid strings", () => {
    assert.equal(isStudyShift("MATUTINO"), true);
    assert.equal(isStudyShift("VESPERTINO"), true);
    assert.equal(isStudyShift("NOTURNO"), true);
    assert.equal(isStudyShift("MANHA"), false);

    assert.equal(normalizeStudyShift("MATUTINO"), "MATUTINO");
    assert.equal(normalizeStudyShift("vespertino"), "VESPERTINO");
    assert.equal(normalizeStudyShift("  noturno "), "NOTURNO");
    assert.equal(normalizeStudyShift("MANHA"), "MATUTINO");
    assert.equal(normalizeStudyShift("manhã"), "MATUTINO");
    assert.equal(normalizeStudyShift("TARDE"), "VESPERTINO");
    assert.equal(normalizeStudyShift("noite"), "NOTURNO");
    assert.equal(normalizeStudyShift("INTEGRAL"), null);
    assert.equal(normalizeStudyShift(""), null);
    assert.equal(normalizeStudyShift(null), null);
});

test("normalizeSchoolText collapses repeated whitespace and trims edges", () => {
    assert.equal(normalizeSchoolText("  IFRN   Campus   Central  "), "IFRN Campus Central");
    assert.equal(normalizeSchoolText("   "), "");
});

test("validateStudentProfileInput and validateProfileUpdateInput enforce required, 160-char max, and pt-BR messages", () => {
    assert.equal(STUDENT_PROFILE_TEXT_MAX_LENGTH, 160);

    const blankErrors = validateStudentProfileInput({
        instituteName: "   ",
        courseName: " \t ",
        shift: "",
    });
    assert.ok(blankErrors.institution);
    assert.ok(blankErrors.courseName);
    assert.ok(blankErrors.shift);

    const exact160 = "A".repeat(160);
    const padded160 = `  ${"A".repeat(80)}   ${"B".repeat(79)}  `;
    assert.equal(normalizeSchoolText(padded160).length, 160);
    assert.deepEqual(
        validateStudentProfileInput({
            instituteName: padded160,
            courseName: exact160,
            shift: "MATUTINO",
        }),
        {}
    );

    const over160 = "A".repeat(161);
    const studentOverErrors = validateStudentProfileInput({
        instituteName: over160,
        courseName: over160,
        shift: "VESPERTINO",
    });
    assert.ok(studentOverErrors.institution);
    assert.ok(studentOverErrors.courseName);
    assert.match(studentOverErrors.institution, /160/);
    assert.match(studentOverErrors.courseName, /160/);

    const profileOverErrors = validateProfileUpdateInput({
        name: "Ana Beatriz",
        email: "ana@escola.edu.br",
        phone: "",
        institution: over160,
        courseName: over160,
        shift: "NOTURNO",
    });
    assert.ok(profileOverErrors.institution);
    assert.ok(profileOverErrors.courseName);

    const signUpOverErrors = validateSignUpInput({
        name: "Ana Beatriz",
        cpf: "123.456.789-01",
        email: "ana@escola.edu.br",
        institution: over160,
        courseName: over160,
        shift: "MATUTINO",
        password: "password123",
        confirmPassword: "password123",
    });
    assert.ok(signUpOverErrors.institution);
    assert.ok(signUpOverErrors.courseName);
});

test("mapStudentProfileFieldErrors maps backend field keys to form keys", () => {
    assert.deepEqual(
        mapStudentProfileFieldErrors({
            instituteName: "Err1",
            courseName: "Err2",
            shift: "Err3",
        }),
        {
            institution: "Err1",
            courseName: "Err2",
            shift: "Err3",
        }
    );
});

test("getUserProfile transparently migrates legacy localStorage shift and missing courseName", async () => {
    const storage = createMemoryStorage();
    storage.setItem(
        USER_PROFILES_STORAGE_KEY,
        JSON.stringify([
            {
                profile: {
                    id: 99,
                    name: "Estudante Legado",
                    cpf: "123.456.789-01",
                    email: "legado@escola.edu.br",
                    phone: "",
                    institution: "IFRN",
                    shift: "TARDE",
                },
            },
        ])
    );

    const loaded = await getUserProfile(99, storage);
    assert.equal(loaded.shift, "VESPERTINO");
    assert.equal(loaded.courseName, "");
});

test("getStudentProfile handles 200, 404 without console.error, and rethrows 500/offline errors", async () => {
    const originalGet = api.get;
    const originalConsoleError = console.error;
    const consoleErrors = [];
    console.error = (...args) => consoleErrors.push(args);

    try {
        const sampleStudent = {
            id: 10,
            userId: 1,
            instituteName: "IFRN",
            courseName: "Técnico em TI",
            shift: "MATUTINO",
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
        };
        let requestedUrl = "";
        api.get = async (url) => {
            requestedUrl = url;
            return { data: sampleStudent };
        };

        const found = await getStudentProfile(1);
        assert.equal(requestedUrl, "/students/1/profile");
        assert.deepEqual(found, sampleStudent);

        api.get = async () => {
            throw { isAxiosError: true, response: { status: 404, data: {} } };
        };
        const notFound = await getStudentProfile(1);
        assert.equal(notFound, null);
        assert.equal(consoleErrors.length, 0);

        api.get = async () => {
            throw { isAxiosError: true, response: { status: 500, data: { error: "Erro interno" } } };
        };
        await assert.rejects(() => getStudentProfile(1));

        api.get = async () => {
            throw { isAxiosError: true, message: "Network Error" };
        };
        await assert.rejects(() => getStudentProfile(1));
    } finally {
        api.get = originalGet;
        console.error = originalConsoleError;
    }
});

test("upsertStudentProfile normalizes payload and sends PUT /students/:id/profile", async () => {
    const originalPut = api.put;

    try {
        let calledUrl = "";
        let sentPayload = null;
        const expectedResponse = {
            id: 10,
            userId: 1,
            instituteName: "IFRN Central",
            courseName: "Técnico em TI",
            shift: "MATUTINO",
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-02T00:00:00Z",
        };

        api.put = async (url, payload) => {
            calledUrl = url;
            sentPayload = payload;
            return { data: expectedResponse };
        };

        const result = await upsertStudentProfile(1, {
            instituteName: "  IFRN   Central ",
            courseName: "  Técnico  em  TI ",
            shift: "MATUTINO",
        });

        assert.equal(calledUrl, "/students/1/profile");
        assert.deepEqual(sentPayload, {
            instituteName: "IFRN Central",
            courseName: "Técnico em TI",
            shift: "MATUTINO",
        });
        assert.deepEqual(result, expectedResponse);
    } finally {
        api.put = originalPut;
    }
});

test("consolidation guard: no standalone student(s) routes or modules exist", () => {
    const forbiddenPaths = [
        "app/students",
        "services/student.ts",
        "services/students.ts",
        "types/student.ts",
        "types/students.ts",
        "lib/student.ts",
        "lib/students.ts",
    ];
    for (const target of forbiddenPaths) {
        assert.equal(fs.existsSync(target), false, `Forbidden path exists: ${target}`);
    }
});

test("UserProfileView renders Curso / Série input, summary courseName, error wiring, incomplete guidance, and non-blocking studentProfileError", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                errors: {
                    courseName: "Informe seu curso ou série.",
                },
            })
        )
    );

    assert.ok(html.includes("Curso / Série"));
    assert.match(html, /id="profile-course"/);
    assert.ok(html.includes("Ex.: Ensino Médio, Técnico em Informática, Engenharia"));
    assert.ok(html.includes("Técnico em Informática"));
    assert.match(
        html,
        /<input[^>]*id="profile-course"[^>]*aria-invalid="true"[^>]*aria-describedby="profile-course-error"/
    );
    assert.match(html, /id="profile-course-error"[^>]*>Informe seu curso ou série\.</);

    const incompleteHtml = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                isStudentProfileIncomplete: true,
            })
        )
    );
    assert.match(
        incompleteHtml,
        /role="status"[^>]*>[\s\S]*?Complete seus dados escolares para liberar a emissão da carteirinha digital\./
    );
    assert.match(incompleteHtml, /<form[\s\S]*id="profile-course"/);

    const studentErrorHtml = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                isStudentProfileIncomplete: true,
                studentProfileError: "Não foi possível carregar seus dados escolares.",
            })
        )
    );
    assert.match(
        studentErrorHtml,
        /role="alert"[^>]*>[\s\S]*?Não foi possível carregar seus dados escolares\.[\s\S]*?Tentar novamente/
    );
    assert.doesNotMatch(
        studentErrorHtml,
        /Complete seus dados escolares para liberar a emissão da carteirinha digital\./
    );
    assert.match(studentErrorHtml, /<form[\s\S]*id="profile-course"/);
});

test("SignUpPage renders StudyShift options and optional Curso / Série field", () => {
    const html = renderWithNavigation(React.createElement(SignUpPage), { pathname: "/user/sign-up" });

    assert.match(html, /<option value="MATUTINO">Manhã<\/option>/);
    assert.match(html, /<option value="VESPERTINO">Tarde<\/option>/);
    assert.match(html, /<option value="NOTURNO">Noite<\/option>/);
    assert.ok(html.includes("Curso / Série"));
    assert.match(html, /id="signup-course"/);
});

test("app/user/page.tsx and app/home/page.tsx satisfy Student Profile API integration contracts", () => {
    const userPageSource = fs.readFileSync("app/user/page.tsx", "utf8");
    const homePageSource = fs.readFileSync("app/home/page.tsx", "utf8");

    assert.match(userPageSource, /getStudentProfile/);
    assert.match(userPageSource, /saveProfileChanges/);
    assert.match(userPageSource, /parseApiError/);
    assert.match(userPageSource, /React\.SubmitEvent<HTMLFormElement>/);
    assert.doesNotMatch(userPageSource, /FormEvent/);
    assert.doesNotMatch(userPageSource, /universit|faculdade/i);
    assert.doesNotMatch(userPageSource, /:\s*any\b|\bas\s+any\b/);

    assert.match(homePageSource, /Promise\.allSettled\([\s\S]*?getStudentProfile/);
});

test("applyPersistedStudentProfile reconciles school fields while preserving account fields, and app/user/page.tsx saves school profile via upsertStudentProfile", () => {
    const baseProfile = {
        id: 7,
        name: "Ana Beatriz",
        cpf: "123.456.789-01",
        email: "ana@escola.edu.br",
        phone: "(84) 99999-8888",
        institution: "Escola Antiga",
        courseName: "Curso Antigo",
        shift: "MATUTINO",
        boardingPoint: "Praça Central",
    };

    const persistedStudent = {
        id: 99,
        userId: 7,
        instituteName: "IFRN Campus Natal",
        courseName: "Técnico em Informática",
        shift: "NOTURNO",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-02T00:00:00Z",
    };

    const reconciled = applyPersistedStudentProfile(baseProfile, persistedStudent);
    assert.deepEqual(reconciled, {
        ...baseProfile,
        institution: "IFRN Campus Natal",
        courseName: "Técnico em Informática",
        shift: "NOTURNO",
    });
    assert.notEqual(reconciled, baseProfile);

    const userPageSource = fs.readFileSync("app/user/page.tsx", "utf8");
    const submitStart = userPageSource.indexOf("const handleSubmit");
    const submitEnd = userPageSource.indexOf("const handleLogout");
    assert.ok(submitStart !== -1 && submitEnd !== -1);
    const submitBlock = userPageSource.slice(submitStart, submitEnd);

    assert.match(submitBlock, /await saveProfileChanges\(/);
    assert.match(submitBlock, /if\s*\(\s*!mountedRef\.current\s*\)/);
    assert.match(submitBlock, /setIsStudentProfileIncomplete\(false\)/);
    assert.match(submitBlock, /setStudentProfileError\(null\)/);
    assert.match(submitBlock, /setHasStudentProfile\(true\)/);
    assert.match(userPageSource, /useState<boolean>\(false\)/);
    assert.match(userPageSource, /setHasStudentProfile\(studentValue !== null\)/);
    assert.doesNotMatch(userPageSource, /const hasStudentProfile\s*=\s*!isStudentProfileIncomplete/);
    assert.doesNotMatch(submitBlock, /updateUserProfile/);
});

test("mergeUserProfile maps real user data without demo fallbacks and formats phone", () => {
    const base = mergeUserProfile(
        {
            id: 1,
            name: "João Silva",
            email: "joao@email.com",
            phone: "84911111111",
        },
        null
    );
    assert.deepEqual(base, {
        id: 1,
        name: "João Silva",
        cpf: "",
        email: "joao@email.com",
        phone: "(84) 91111-1111",
        institution: "",
        courseName: "",
        shift: "NOTURNO",
        boardingPoint: "",
    });

    const withSchool = mergeUserProfile(
        {
            id: 1,
            name: "João Silva",
            email: "joao@email.com",
            phone: "84911111111",
        },
        {
            id: 10,
            userId: 1,
            instituteName: "IFRN Campus Central",
            courseName: "Técnico em Informática",
            shift: "MATUTINO",
            createdAt: "2026-01-01T00:00:00Z",
            updatedAt: "2026-01-01T00:00:00Z",
        },
        { boardingPoint: "Centro" }
    );
    assert.equal(withSchool.institution, "IFRN Campus Central");
    assert.equal(withSchool.courseName, "Técnico em Informática");
    assert.equal(withSchool.shift, "MATUTINO");
    assert.equal(withSchool.boardingPoint, "Centro");
});

test("validateCreateUserInput, mapUserFieldErrors, and validateSignUpInput optional phone work cleanly", () => {
    const invalid = validateCreateUserInput({
        name: " ",
        email: "invalido",
        phone: "8499",
    });
    assert.ok(invalid.name);
    assert.ok(invalid.email);
    assert.ok(invalid.phone);

    assert.deepEqual(
        validateCreateUserInput({
            name: "João Silva",
            email: "joao@email.com",
            phone: "(84) 91111-1111",
        }),
        {}
    );
    assert.deepEqual(
        validateCreateUserInput({
            name: "João Silva",
            email: "joao@email.com",
            phone: "84911111111",
        }),
        {}
    );

    assert.deepEqual(
        mapUserFieldErrors({
            name: "Nome inválido",
            email: "E-mail já cadastrado",
            phone: "Telefone inválido",
            other: "Ignorado",
        }),
        {
            name: "Nome inválido",
            email: "E-mail já cadastrado",
            phone: "Telefone inválido",
        }
    );

    const signUpBadPhone = validateSignUpInput({
        name: "João Silva",
        cpf: "123.456.789-01",
        email: "joao@email.com",
        phone: "8499",
        institution: "IFRN",
        shift: "MATUTINO",
        password: "password123",
        confirmPassword: "password123",
    });
    assert.ok(signUpBadPhone.phone);

    const signUpValidPhone = validateSignUpInput({
        name: "João Silva",
        cpf: "123.456.789-01",
        email: "joao@email.com",
        phone: "(84) 91111-1111",
        institution: "IFRN",
        shift: "MATUTINO",
        password: "password123",
        confirmPassword: "password123",
    });
    assert.deepEqual(signUpValidPhone, {});
});

test("listUsers, getUserById, and createUser call /users endpoints and handle 404/errors safely", async () => {
    const originalGet = api.get;
    const originalPost = api.post;
    const originalConsoleError = console.error;
    const consoleErrors = [];
    console.error = (...args) => consoleErrors.push(args);

    try {
        const joao = {
            id: 1,
            name: "João Silva",
            email: "joao@email.com",
            phone: "84911111111",
        };
        let requestedUrl = "";
        api.get = async (url) => {
            requestedUrl = url;
            if (url === "/users") {
                return { data: [joao] };
            }
            return { data: joao };
        };

        const users = await listUsers();
        assert.equal(requestedUrl, "/users");
        assert.deepEqual(users, [joao]);

        const fetched = await getUserById(1);
        assert.equal(requestedUrl, "/users/1");
        assert.deepEqual(fetched, joao);

        api.get = async () => {
            throw { isAxiosError: true, response: { status: 404, data: { error: "Usuário não encontrado" } } };
        };
        const notFound = await getUserById(1);
        assert.equal(notFound, null);
        assert.equal(consoleErrors.length, 0);

        api.get = async () => {
            throw { isAxiosError: true, response: { status: 500, data: { error: "Erro interno" } } };
        };
        await assert.rejects(() => getUserById(1));

        api.get = async () => {
            throw { isAxiosError: true, message: "Network Error" };
        };
        await assert.rejects(() => getUserById(1));

        let postUrl = "";
        let postPayload = null;
        api.post = async (url, payload) => {
            postUrl = url;
            postPayload = payload;
            return { data: joao };
        };
        const created = await createUser({
            name: "  João   Silva ",
            email: " JOAO@Email.com ",
            phone: "(84) 91111-1111",
        });
        assert.equal(postUrl, "/users");
        assert.deepEqual(postPayload, {
            name: "João Silva",
            email: "joao@email.com",
            phone: "84911111111",
        });
        assert.deepEqual(created, joao);
    } finally {
        api.get = originalGet;
        api.post = originalPost;
        console.error = originalConsoleError;
    }
});

test("saveLocalBoardingPoint and getLocalBoardingPoint persist per userId and tolerate storage errors", () => {
    const storage = createMemoryStorage();
    assert.equal(getLocalBoardingPoint(1, storage), "");
    saveLocalBoardingPoint(1, "  Praça Central  ", storage);
    saveLocalBoardingPoint(2, "Rodoviária", storage);
    assert.ok(storage.getItem(USER_BOARDING_POINTS_STORAGE_KEY));
    assert.equal(getLocalBoardingPoint(1, storage), "Praça Central");
    assert.equal(getLocalBoardingPoint(2, storage), "Rodoviária");

    const broken = createThrowingStorage();
    assert.doesNotThrow(() => saveLocalBoardingPoint(1, "Centro", broken));
    assert.equal(getLocalBoardingPoint(1, broken), "");
});

test("validateUserPhoneInput and hasPhoneChanged validate 10-11 digits and compare digits only", () => {
    assert.deepEqual(validateUserPhoneInput(""), {
        phone: "Informe um telefone válido com DDD.",
    });
    assert.deepEqual(validateUserPhoneInput("   "), {
        phone: "Informe um telefone válido com DDD.",
    });
    assert.deepEqual(validateUserPhoneInput("8499"), {
        phone: "Informe um telefone válido com DDD.",
    });
    assert.deepEqual(validateUserPhoneInput("849111111119"), {
        phone: "Informe um telefone válido com DDD.",
    });
    assert.deepEqual(validateUserPhoneInput("8432109876"), {});
    assert.deepEqual(validateUserPhoneInput("(84) 91111-1111"), {});
    assert.deepEqual(validateUserPhoneInput("84911111111"), {});

    assert.equal(hasPhoneChanged("(84) 91111-1111", "84911111111"), false);
    assert.equal(hasPhoneChanged("(84) 91111-1111", "(84) 92222-2222"), true);
    assert.equal(hasPhoneChanged("(84) 91111-1111", ""), true);
});

test("updateUserPhone sends PATCH /users/{id}/phone with digits and rethrows errors", async () => {
    const originalPatch = api.patch;
    try {
        let calledUrl = "";
        let sentPayload = null;
        const expected = {
            id: 1,
            name: "João Silva",
            email: "joao@email.com",
            phone: "84922222222",
        };
        api.patch = async (url, payload) => {
            calledUrl = url;
            sentPayload = payload;
            return { data: expected };
        };

        const updated = await updateUserPhone(1, { phone: "(84) 92222-2222" });
        assert.equal(calledUrl, "/users/1/phone");
        assert.deepEqual(sentPayload, { phone: "84922222222" });
        assert.deepEqual(updated, expected);

        api.patch = async () => {
            throw { isAxiosError: true, response: { status: 404, data: { error: "Usuário não encontrado" } } };
        };
        await assert.rejects(() => updateUserPhone(1, { phone: "84922222222" }));
    } finally {
        api.patch = originalPatch;
    }
});

test("saveProfileChanges skips PATCH when phone is unchanged, handles partial failure, and fails fast on invalid phone", async () => {
    const baseProfile = {
        id: 1,
        name: "João Silva",
        cpf: "",
        email: "joao@email.com",
        phone: "(84) 91111-1111",
        institution: "IFRN",
        courseName: "Técnico em TI",
        shift: "MATUTINO",
        boardingPoint: "",
    };

    const savedStudent = {
        id: 10,
        userId: 1,
        instituteName: "UFRN",
        courseName: "Engenharia",
        shift: "NOTURNO",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-02T00:00:00Z",
    };

    // 1. Invalid phone fails fast before calling PUT or PATCH
    let putCalls = 0;
    let patchCalls = 0;
    const invalidResult = await saveProfileChanges(
        baseProfile,
        {
            institution: "UFRN",
            courseName: "Engenharia",
            shift: "NOTURNO",
            phone: "8499",
            boardingPoint: "Centro",
        },
        {
            upsertStudent: async () => {
                putCalls++;
                return savedStudent;
            },
            patchPhone: async () => {
                patchCalls++;
                return { id: 1, name: "João Silva", email: "joao@email.com", phone: "8499" };
            },
            persistBoardingPoint: () => {},
        }
    );
    assert.equal(putCalls, 0);
    assert.equal(patchCalls, 0);
    assert.equal(invalidResult.ok, false);
    assert.equal(invalidResult.errors.phone, "Informe um telefone válido com DDD.");

    // 2. Unchanged phone skips PATCH
    putCalls = 0;
    patchCalls = 0;
    const unchangedResult = await saveProfileChanges(
        baseProfile,
        {
            institution: "UFRN",
            courseName: "Engenharia",
            shift: "NOTURNO",
            phone: "84911111111",
            boardingPoint: "Centro",
        },
        {
            upsertStudent: async () => {
                putCalls++;
                return savedStudent;
            },
            patchPhone: async () => {
                patchCalls++;
                return { id: 1, name: "João Silva", email: "joao@email.com", phone: "84911111111" };
            },
            persistBoardingPoint: () => {},
        }
    );
    assert.equal(putCalls, 1);
    assert.equal(patchCalls, 0);
    assert.equal(unchangedResult.ok, true);
    assert.equal(unchangedResult.profile.institution, "UFRN");
    assert.equal(unchangedResult.profile.phone, "(84) 91111-1111");

    // 3. Partial failure: PUT succeeds, PATCH fails -> school fields reconciled + clear message
    const partialResult = await saveProfileChanges(
        baseProfile,
        {
            institution: "UFRN",
            courseName: "Engenharia",
            shift: "NOTURNO",
            phone: "(84) 92222-2222",
            boardingPoint: "Centro",
        },
        {
            upsertStudent: async () => savedStudent,
            patchPhone: async () => {
                throw {
                    isAxiosError: true,
                    response: {
                        status: 400,
                        data: {
                            error: "Telefone inválido.",
                            fields: { phone: "DDD não aceito." },
                        },
                    },
                };
            },
            persistBoardingPoint: () => {},
        }
    );
    assert.equal(partialResult.ok, false);
    assert.equal(partialResult.schoolSaved, true);
    assert.equal(partialResult.profile.institution, "UFRN");
    assert.equal(partialResult.profile.phone, "(84) 91111-1111");
    assert.equal(partialResult.errors.phone, "DDD não aceito.");
    assert.match(partialResult.errors.global, /Dados escolares salvos/);
    assert.match(partialResult.errors.global, /Telefone inválido\./);
});

test("toProfileSnapshot and computeProfileChanges detect unchanged and per-slice edits", () => {
    const profileWithSchool = {
        id: 1,
        name: "João Silva",
        cpf: "",
        email: "joao@email.com",
        phone: "(84) 91111-1111",
        institution: "IFRN",
        courseName: "Técnico em TI",
        shift: "MATUTINO",
        boardingPoint: "Centro",
    };

    const initial = toProfileSnapshot(profileWithSchool);
    assert.deepEqual(
        computeProfileChanges(initial, {
            institution: "  IFRN  ",
            courseName: "Técnico   em TI",
            shift: "MATUTINO",
            phone: "84911111111",
            boardingPoint: "  Centro ",
        }),
        {
            hasChanges: false,
            schoolChanged: false,
            phoneChanged: false,
            boardingPointChanged: false,
        }
    );

    assert.deepEqual(
        computeProfileChanges(initial, {
            ...initial,
            phone: "(84) 92222-2222",
        }),
        {
            hasChanges: true,
            schoolChanged: false,
            phoneChanged: true,
            boardingPointChanged: false,
        }
    );

    assert.deepEqual(
        computeProfileChanges(initial, {
            ...initial,
            boardingPoint: "Praça Central",
        }),
        {
            hasChanges: true,
            schoolChanged: false,
            phoneChanged: false,
            boardingPointChanged: true,
        }
    );

    const incompleteSnapshot = toProfileSnapshot(
        {
            ...profileWithSchool,
            institution: "",
            courseName: "",
            shift: "NOTURNO",
        },
        { hasStudentProfile: false }
    );
    assert.equal(incompleteSnapshot.shift, "");
});

test("saveProfileChanges skips all calls when unchanged, skips PUT on phone-only edits, and skips HTTP on boarding-only edits", async () => {
    const baseProfile = {
        id: 1,
        name: "João Silva",
        cpf: "",
        email: "joao@email.com",
        phone: "(84) 91111-1111",
        institution: "IFRN",
        courseName: "Técnico em TI",
        shift: "MATUTINO",
        boardingPoint: "Centro",
    };
    const savedStudent = {
        id: 10,
        userId: 1,
        instituteName: "IFRN",
        courseName: "Técnico em TI",
        shift: "MATUTINO",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-02T00:00:00Z",
    };

    // 1. Zero changes -> zero calls
    let putCalls = 0;
    let patchCalls = 0;
    let boardingCalls = 0;
    const noOpResult = await saveProfileChanges(
        baseProfile,
        {
            institution: "  IFRN  ",
            courseName: "Técnico   em TI",
            shift: "MATUTINO",
            phone: "84911111111",
            boardingPoint: " Centro ",
        },
        {
            upsertStudent: async () => {
                putCalls++;
                return savedStudent;
            },
            patchPhone: async () => {
                patchCalls++;
                return { id: 1, name: "João Silva", email: "joao@email.com", phone: "84911111111" };
            },
            persistBoardingPoint: () => {
                boardingCalls++;
            },
        }
    );
    assert.equal(putCalls, 0);
    assert.equal(patchCalls, 0);
    assert.equal(boardingCalls, 0);
    assert.equal(noOpResult.ok, true);
    assert.equal(noOpResult.noChanges, true);

    // 2. Phone-only edit with incomplete school profile -> PATCH only, 0 PUTs
    putCalls = 0;
    patchCalls = 0;
    boardingCalls = 0;
    const incompleteProfile = {
        ...baseProfile,
        institution: "",
        courseName: "",
        shift: "NOTURNO",
    };
    const phoneOnlyResult = await saveProfileChanges(
        incompleteProfile,
        {
            institution: "",
            courseName: "",
            shift: "",
            phone: "(84) 93333-4444",
            boardingPoint: "Centro",
        },
        {
            hasStudentProfile: false,
            upsertStudent: async () => {
                putCalls++;
                return savedStudent;
            },
            patchPhone: async () => {
                patchCalls++;
                return { id: 1, name: "João Silva", email: "joao@email.com", phone: "84933334444" };
            },
            persistBoardingPoint: () => {
                boardingCalls++;
            },
        }
    );
    assert.equal(putCalls, 0);
    assert.equal(patchCalls, 1);
    assert.equal(boardingCalls, 0);
    assert.equal(phoneOnlyResult.ok, true);
    assert.equal(phoneOnlyResult.schoolSaved, false);
    assert.equal(phoneOnlyResult.phoneSaved, true);
    assert.equal(phoneOnlyResult.profile.phone, "(84) 93333-4444");

    // 3. Boarding-point-only edit -> local storage only, 0 HTTP calls
    putCalls = 0;
    patchCalls = 0;
    boardingCalls = 0;
    const boardingOnlyResult = await saveProfileChanges(
        baseProfile,
        {
            institution: "IFRN",
            courseName: "Técnico em TI",
            shift: "MATUTINO",
            phone: "(84) 91111-1111",
            boardingPoint: "Praça Central",
        },
        {
            upsertStudent: async () => {
                putCalls++;
                return savedStudent;
            },
            patchPhone: async () => {
                patchCalls++;
                return { id: 1, name: "João Silva", email: "joao@email.com", phone: "84911111111" };
            },
            persistBoardingPoint: () => {
                boardingCalls++;
            },
        }
    );
    assert.equal(putCalls, 0);
    assert.equal(patchCalls, 0);
    assert.equal(boardingCalls, 1);
    assert.equal(boardingOnlyResult.ok, true);
    assert.equal(boardingOnlyResult.profile.boardingPoint, "Praça Central");
});

test("UserProfileView disables Salvar alterações via SaveChangesButton when isDirty=false and enables when isDirty=true", () => {
    const cleanHtml = renderToStaticMarkup(
        React.createElement(UserProfileView, makeProfileViewProps({ isDirty: false }))
    );
    assert.match(cleanHtml, /<button[^>]*type="submit"[^>]*disabled=""[^>]*>Salvar alterações<\/button>/);
    assert.ok(cleanHtml.includes("Nenhuma alteração realizada"));

    const dirtyHtml = renderToStaticMarkup(
        React.createElement(UserProfileView, makeProfileViewProps({ isDirty: true }))
    );
    assert.match(dirtyHtml, /<button[^>]*type="submit"(?![^>]*disabled="")[^>]*>Salvar alterações<\/button>/);
    assert.ok(!dirtyHtml.includes("Nenhuma alteração realizada"));
});

test("toStudentPassProfile never leaks UFRN or Noite when school profile is absent", () => {
    const mergedWithoutSchool = mergeUserProfile(
        {
            id: 1,
            name: "João Silva",
            email: "joao@email.com",
            phone: "84911111111",
        },
        null
    );
    const pass = toStudentPassProfile(mergedWithoutSchool, { hasStudentProfile: false });
    assert.equal(pass.name, "João Silva");
    assert.notEqual(pass.institution, "UFRN");
    assert.equal(pass.institution, "");
    assert.equal(pass.shift, "Não informado");
});

test("session helpers fall back to in-memory userId when browser storage throws", () => {
    const originalWindow = globalThis.window;
    const throwingStorage = createThrowingStorage();
    globalThis.window = { localStorage: throwingStorage };

    try {
        clearCurrentUserId();
        assert.equal(getCurrentUserId(), DEFAULT_DEMO_USER_ID);
        setCurrentUserId(77);
        assert.equal(getCurrentUserId(), 77);
        clearCurrentUserId();
        assert.equal(getCurrentUserId(), DEFAULT_DEMO_USER_ID);
    } finally {
        if (originalWindow === undefined) {
            delete globalThis.window;
        } else {
            globalThis.window = originalWindow;
        }
    }
});

test("UserProfileView renders listUsersError alert in 404 recovery view when listing fails", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                profile: null,
                loadError: null,
                userNotFoundId: 999,
                availableUsers: [],
                listUsersError: "Não foi possível listar os cadastros existentes.",
            })
        )
    );
    assert.ok(html.includes("Usuário #999 não encontrado"));
    assert.match(html, /role="alert"[^>]*>[\s\S]*?Não foi possível listar os cadastros existentes\./);
    assert.ok(html.includes("Tentar novamente"));
});

test("UserProfileView renders read-only backend user fields, omits empty CPF, and shows school incomplete summary", () => {
    const backendMerged = mergeUserProfile(
        {
            id: 1,
            name: "João Silva",
            email: "joao@email.com",
            phone: "84911111111",
        },
        null
    );

    const html = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                profile: backendMerged,
                formValues: {
                    name: backendMerged.name,
                    email: backendMerged.email,
                    phone: backendMerged.phone,
                    institution: backendMerged.institution,
                    courseName: backendMerged.courseName,
                    shift: "",
                    boardingPoint: "",
                },
                isStudentProfileIncomplete: true,
            })
        )
    );

    assert.ok(html.includes(">JS<"));
    assert.ok(html.includes("João Silva"));
    assert.ok(html.includes("joao@email.com"));
    assert.ok(html.includes("(84) 91111-1111"));
    assert.ok(html.includes("Dados escolares ainda não cadastrados"));
    assert.match(html, /<input[^>]*id="profile-name"[^>]*disabled=""[^>]*readonly=""/i);
    assert.match(html, /<input[^>]*id="profile-email"[^>]*disabled=""[^>]*readonly=""/i);
    const phoneInputMatch = html.match(/<input[^>]*id="profile-phone"[^>]*>/i);
    assert.ok(phoneInputMatch);
    assert.doesNotMatch(phoneInputMatch[0], /\bdisabled=""/i);
    assert.doesNotMatch(phoneInputMatch[0], /\breadonly=""/i);
    assert.match(phoneInputMatch[0], /value="\(84\) 91111-1111"/);
    assert.ok(
        html.includes(
            "Nome e e-mail vêm do cadastro da secretaria e ainda não podem ser editados por esta tela."
        )
    );
    assert.doesNotMatch(html, /id="profile-cpf"/);

    const phoneErrorHtml = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                profile: backendMerged,
                formValues: {
                    name: backendMerged.name,
                    email: backendMerged.email,
                    phone: "8499",
                    institution: backendMerged.institution,
                    courseName: backendMerged.courseName,
                    shift: "MATUTINO",
                    boardingPoint: "",
                },
                errors: {
                    phone: "Informe um telefone válido com DDD.",
                },
            })
        )
    );
    assert.match(
        phoneErrorHtml,
        /<input[^>]*id="profile-phone"[^>]*aria-invalid="true"[^>]*aria-describedby="profile-phone-error"/
    );
    assert.match(phoneErrorHtml, /border-red-500/);
    assert.match(
        phoneErrorHtml,
        /id="profile-phone-error"[^>]*class="[^"]*text-status-rejected dark:text-red-300[^"]*"[^>]*>Informe um telefone válido com DDD\.</
    );
});

test("app/user/sign-up/page.tsx wires createUser (POST /users), session sync, and optional upsertStudentProfile", () => {
    const signUpSource = fs.readFileSync("app/user/sign-up/page.tsx", "utf8");
    assert.match(signUpSource, /createUser/);
    assert.match(signUpSource, /setCurrentUserId/);
    assert.match(signUpSource, /parseApiError/);
    assert.match(signUpSource, /mapUserFieldErrors/);
    assert.match(signUpSource, /upsertStudentProfile/);
    assert.match(signUpSource, /formatPhone/);
});

test("UserProfileView renders 404 recovery UI with existing users picker and inline create user form", () => {
    const html = renderToStaticMarkup(
        React.createElement(
            UserProfileView,
            makeProfileViewProps({
                profile: null,
                loadError: null,
                userNotFoundId: 999,
                availableUsers: [
                    {
                        id: 1,
                        name: "João Silva",
                        email: "joao@email.com",
                        phone: "84911111111",
                    },
                ],
                createUserValues: {
                    name: "",
                    email: "",
                    phone: "",
                },
                createUserErrors: {},
            })
        )
    );

    assert.ok(html.includes("Usuário #999 não encontrado"));
    assert.ok(html.includes("João Silva"));
    assert.ok(html.includes("(84) 91111-1111"));
    assert.ok(html.includes("Selecionar"));
    assert.ok(html.includes("Criar cadastro no servidor"));
    assert.match(html, /id="create-user-name"/);
    assert.match(html, /id="create-user-email"/);
    assert.match(html, /id="create-user-phone"/);
    assert.match(html, /href="\/user\/sign-up"/);
    assert.doesNotMatch(html, /\brequired=""/);
});
