import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { createJiti } from "jiti";

const mockRouter = {
    back() {},
    forward() {},
    refresh() {},
    push() {},
    replace() {},
    prefetch() {},
};

function renderWithRouter(element) {
    return renderToStaticMarkup(
        React.createElement(AppRouterContext.Provider, { value: mockRouter }, element)
    );
}

globalThis.React = React;

const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() }, jsx: true });
const {
    SHIFT_OPTION_LABELS,
    SHIFT_SELECT_OPTIONS,
    stripDigits,
    formatCpf,
    formatPhone,
    getInitials,
    isValidEmail,
    validateLoginInput,
    validateSignUpInput,
    validateProfileUpdateInput,
    toStudentPassProfile,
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
    UserServiceError,
    resetFallbackUserStore,
    loginUser,
    registerUser,
    getUserProfile,
    updateUserProfile,
    logoutUser,
} = await jiti.import("../services/users.ts");

function createMemoryStorage() {
    const map = new Map();
    return {
        getItem(key) {
            return map.has(key) ? map.get(key) : null;
        },
        setItem(key, value) {
            map.set(key, String(value));
        },
        removeItem(key) {
            map.delete(key);
        },
        dump() {
            return Array.from(map.values()).join("\n");
        },
    };
}

function createThrowingStorage() {
    return {
        getItem() {
            throw new Error("storage blocked");
        },
        setItem() {
            throw new Error("storage blocked");
        },
        removeItem() {
            throw new Error("storage blocked");
        },
    };
}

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
        shift: "",
    });
    assert.ok(profileErrors.name);
    assert.ok(profileErrors.email);
    assert.ok(profileErrors.phone);
    assert.ok(profileErrors.institution);
    assert.ok(profileErrors.shift);

    const validProfileErrors = validateProfileUpdateInput({
        name: "Ana Beatriz",
        email: "ana@escola.edu.br",
        phone: "",
        institution: "IFRN",
        shift: "NOITE",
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
    const secret = "S3nhaSuperSecreta!";

    const created = await registerUser(
        {
            name: "Lucas Oliveira",
            cpf: "123.456.789-01",
            email: "lucas@escola.edu.br",
            institution: "IFRN",
            shift: "TARDE",
            password: secret,
        },
        storage
    );

    assert.equal(getCurrentUserId(storage), created.id);
    assert.ok(storage.getItem(USER_PROFILES_STORAGE_KEY));
    assert.ok(!storage.dump().includes(secret), "Plaintext password must never be persisted");

    await assert.rejects(
        () =>
            registerUser(
                {
                    name: "Outro Nome",
                    cpf: "999.888.777-66",
                    email: "LUCAS@escola.edu.br",
                    institution: "IFRN",
                    shift: "NOITE",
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
                    shift: "NOITE",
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
            shift: "NOITE",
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
        { email: "lucas.henrique@escola.edu.br", password: secret },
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

    const created = await registerUser(
        {
            name: "Mariana Souza",
            cpf: "111.222.333-44",
            email: "mariana@escola.edu.br",
            institution: "ETEC",
            shift: "MANHA",
            password: "password123",
        },
        broken
    );
    const loaded = await getUserProfile(created.id, broken);
    assert.equal(loaded.name, "Mariana Souza");
    await logoutUser(broken);
    resetFallbackUserStore();
});

test("toStudentPassProfile maps shift labels and preserves validity", () => {
    assert.equal(SHIFT_OPTION_LABELS.MANHA, "Manhã");
    assert.equal(SHIFT_OPTION_LABELS.TARDE, "Tarde");
    assert.equal(SHIFT_OPTION_LABELS.NOITE, "Noite");
    assert.equal(SHIFT_SELECT_OPTIONS.length, 3);

    const pass = toStudentPassProfile({
        id: 7,
        name: "Ana Beatriz",
        cpf: "123.456.789-01",
        email: "ana@escola.edu.br",
        phone: "(84) 98888-7777",
        institution: "IFRN",
        shift: "MANHA",
    });

    assert.equal(pass.name, "Ana Beatriz");
    assert.equal(pass.institution, "IFRN");
    assert.equal(pass.shift, "Manhã");
    assert.equal(pass.validity, HOME_STUDENT_PROFILE.validity);
    assert.match(pass.registrationCode, /^BP-\d{4}-0007$/);
    assert.match(pass.verificationCode, /^BP-\d{4}-0007-OK$/);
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

test("LoginPage renders Entrar no BusPass form, PasswordInput, links, and min-h-11 submit CTA", () => {
    const html = renderWithRouter(React.createElement(LoginPage));

    assert.match(html, /<main[^>]*min-h-screen/);
    assert.match(html, /<h1[^>]*>Entrar no BusPass<\/h1>/);
    assert.ok(html.includes("Acesse sua conta para acompanhar seus documentos e horários."));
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
    const html = renderWithRouter(React.createElement(SignUpPage));

    assert.match(html, /<main[^>]*min-h-screen/);
    assert.match(html, /max-w-lg/);
    assert.match(html, /<h1[^>]*>Criar conta<\/h1>/);
    assert.ok(html.includes("Preencha seus dados para solicitar o passe do transporte escolar."));
    assert.ok(html.includes("Nome completo"));
    assert.ok(html.includes("CPF"));
    assert.ok(html.includes("E-mail"));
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
    shift: "TARDE",
    boardingPoint: "Centro",
};

const makeProfileViewProps = (overrides = {}) => ({
    profile: sampleProfile,
    formValues: {
        name: sampleProfile.name,
        email: sampleProfile.email,
        phone: sampleProfile.phone,
        institution: sampleProfile.institution,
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
    assert.match(userPageSource, /getUserProfile/);
    assert.match(userPageSource, /updateUserProfile/);
    assert.match(userPageSource, /logoutUser/);
    assert.match(userPageSource, /router\.push\("\/login"\)/);
    assert.match(homeSource, /getUserProfile/);
    assert.match(homeSource, /toStudentPassProfile/);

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
            shift: "MANHA",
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
            shift: "TARDE",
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
                    shift: "MANHA",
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
            shift: "MANHA",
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

    const created = await registerUser(
        {
            name: "Quota User",
            cpf: "333.333.333-33",
            email: "quota@escola.edu.br",
            institution: "ETEC",
            shift: "NOITE",
            password: "secretPassword",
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
            shift: "MANHA",
        },
        quotaStorage
    );
    assert.equal(updated.name, "Quota User Updated");
    const reloaded = await getUserProfile(created.id, quotaStorage);
    assert.equal(reloaded.name, "Quota User Updated");
    resetFallbackUserStore();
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
            shift: "NOITE",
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
