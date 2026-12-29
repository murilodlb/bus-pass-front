'use client';

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    CreateUserFormValues,
    ProfileFormValues,
    UserProfileView,
} from "@/components/UserProfileView";
import { parseApiError } from "@/lib/api-errors";
import { getCurrentUserId, setCurrentUserId } from "@/lib/session";
import {
    applyPersistedStudentProfile,
    isStudyShift,
    mapStudentProfileFieldErrors,
    mapUserFieldErrors,
    mergeUserProfile,
    validateCreateUserInput,
    validateStudentProfileInput,
} from "@/lib/user";
import {
    createUser,
    getLocalBoardingPoint,
    getStudentProfile,
    getUserById,
    listUsers,
    logoutUser,
    saveLocalBoardingPoint,
    upsertStudentProfile,
} from "@/services/users";
import { FormErrors } from "@/types/form";
import { User, UserProfile } from "@/types/user";

const EMPTY_FORM_VALUES: ProfileFormValues = {
    name: "",
    email: "",
    phone: "",
    institution: "",
    courseName: "",
    shift: "",
    boardingPoint: "",
};

const EMPTY_CREATE_USER_VALUES: CreateUserFormValues = {
    name: "",
    email: "",
    phone: "",
};

function toFormValues(profile: UserProfile, hasStudentProfile: boolean): ProfileFormValues {
    return {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        institution: profile.institution,
        courseName: profile.courseName,
        shift: hasStudentProfile ? profile.shift : "",
        boardingPoint: profile.boardingPoint ?? "",
    };
}

export default function UserProfilePage(): React.JSX.Element {
    const router = useRouter();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [formValues, setFormValues] = useState<ProfileFormValues>(EMPTY_FORM_VALUES);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [userNotFoundId, setUserNotFoundId] = useState<number | null>(null);
    const [availableUsers, setAvailableUsers] = useState<User[]>([]);
    const [listUsersError, setListUsersError] = useState<string | null>(null);
    const [createUserValues, setCreateUserValues] =
        useState<CreateUserFormValues>(EMPTY_CREATE_USER_VALUES);
    const [createUserErrors, setCreateUserErrors] = useState<FormErrors>({});
    const [isCreatingUser, setIsCreatingUser] = useState<boolean>(false);
    const [isStudentProfileIncomplete, setIsStudentProfileIncomplete] = useState<boolean>(false);
    const [studentProfileError, setStudentProfileError] = useState<string | null>(null);
    const [errors, setErrors] = useState<FormErrors>({});
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
    const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
    const [reloadToken, setReloadToken] = useState<number>(0);

    const mountedRef = useRef<boolean>(true);
    const savingRef = useRef<boolean>(false);
    const creatingRef = useRef<boolean>(false);

    useEffect(() => {
        mountedRef.current = true;
        let cancelled = false;

        const loadProfile = async (): Promise<void> => {
            const userId = getCurrentUserId();
            try {
                const [userResult, studentResult] = await Promise.allSettled([
                    getUserById(userId),
                    getStudentProfile(userId),
                ]);

                if (cancelled) {
                    return;
                }

                if (userResult.status === "rejected") {
                    const parsed = parseApiError(
                        userResult.reason,
                        "Não foi possível carregar os dados da sua conta."
                    );
                    setProfile(null);
                    setUserNotFoundId(null);
                    setAvailableUsers([]);
                    setLoadError(parsed.message);
                    return;
                }

                if (userResult.value === null) {
                    setProfile(null);
                    setLoadError(null);
                    setUserNotFoundId(userId);
                    setListUsersError(null);
                    try {
                        const users = await listUsers();
                        if (!cancelled) {
                            setAvailableUsers(users);
                            setListUsersError(null);
                        }
                    } catch (listError) {
                        if (!cancelled) {
                            setAvailableUsers([]);
                            setListUsersError(
                                parseApiError(
                                    listError,
                                    "Não foi possível listar os cadastros existentes."
                                ).message
                            );
                        }
                    }
                    return;
                }

                let studentValue = null;
                if (studentResult.status === "fulfilled") {
                    studentValue = studentResult.value;
                    setIsStudentProfileIncomplete(studentValue === null);
                    setStudentProfileError(null);
                } else {
                    const parsed = parseApiError(
                        studentResult.reason,
                        "Não foi possível carregar seus dados escolares."
                    );
                    setStudentProfileError(parsed.message);
                    setIsStudentProfileIncomplete(false);
                }

                const merged = mergeUserProfile(userResult.value, studentValue, {
                    boardingPoint: getLocalBoardingPoint(userId),
                });
                setUserNotFoundId(null);
                setAvailableUsers([]);
                setProfile(merged);
                setFormValues(toFormValues(merged, studentValue !== null));
                setLoadError(null);
            } catch {
                if (!cancelled) {
                    setProfile(null);
                    setUserNotFoundId(null);
                    setLoadError("Não foi possível carregar os dados da sua conta.");
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        void loadProfile();

        return () => {
            cancelled = true;
            mountedRef.current = false;
        };
    }, [reloadToken]);

    const handleRetryLoad = (): void => {
        setIsLoading(true);
        setLoadError(null);
        setUserNotFoundId(null);
        setListUsersError(null);
        setStudentProfileError(null);
        setReloadToken((prev) => prev + 1);
    };

    const handleRetryStudentProfile = async (): Promise<void> => {
        const userId = profile?.id ?? getCurrentUserId();
        setStudentProfileError(null);
        try {
            const student = await getStudentProfile(userId);
            if (!mountedRef.current) {
                return;
            }
            if (student === null) {
                setIsStudentProfileIncomplete(true);
                return;
            }
            setIsStudentProfileIncomplete(false);
            setProfile((prev) => (prev ? applyPersistedStudentProfile(prev, student) : prev));
            setFormValues((prev) => ({
                ...prev,
                institution: student.instituteName,
                courseName: student.courseName,
                shift: student.shift,
            }));
        } catch (error) {
            if (!mountedRef.current) {
                return;
            }
            const parsed = parseApiError(
                error,
                "Não foi possível carregar seus dados escolares."
            );
            setStudentProfileError(parsed.message);
        }
    };

    const handleSelectExistingUser = (userId: number): void => {
        setCurrentUserId(userId);
        setIsLoading(true);
        setLoadError(null);
        setUserNotFoundId(null);
        setCreateUserErrors({});
        setReloadToken((prev) => prev + 1);
    };

    const handleCreateUserFieldChange = (
        field: keyof CreateUserFormValues,
        value: string
    ): void => {
        setCreateUserValues((prev) => ({ ...prev, [field]: value }));
        setCreateUserErrors((prev) => ({ ...prev, [field]: undefined, global: undefined }));
    };

    const handleCreateUserSubmit = async (
        event: React.SubmitEvent<HTMLFormElement>
    ): Promise<void> => {
        event.preventDefault();
        if (creatingRef.current) {
            return;
        }

        const validationErrors = validateCreateUserInput(createUserValues);
        if (Object.keys(validationErrors).length > 0) {
            setCreateUserErrors(validationErrors);
            return;
        }

        creatingRef.current = true;
        setIsCreatingUser(true);
        setCreateUserErrors({});

        try {
            const created = await createUser(createUserValues);
            if (!mountedRef.current) {
                return;
            }
            setCurrentUserId(created.id);
            setCreateUserValues(EMPTY_CREATE_USER_VALUES);
            setIsLoading(true);
            setUserNotFoundId(null);
            setLoadError(null);
            setReloadToken((prev) => prev + 1);
        } catch (error) {
            if (!mountedRef.current) {
                return;
            }
            const parsed = parseApiError(
                error,
                "Não foi possível criar o usuário. Tente novamente."
            );
            setCreateUserErrors({
                ...mapUserFieldErrors(parsed.fields),
                global: parsed.message,
            });
        } finally {
            creatingRef.current = false;
            if (mountedRef.current) {
                setIsCreatingUser(false);
            }
        }
    };

    const handleFieldChange = (field: keyof ProfileFormValues, value: string): void => {
        setFormValues((prev) => ({ ...prev, [field]: value }));
        setSaveSuccess(false);
        setErrors((prev) => ({ ...prev, [field]: undefined, global: undefined }));
    };

    const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>): Promise<void> => {
        event.preventDefault();
        if (!profile || savingRef.current) {
            return;
        }

        const validationErrors = validateStudentProfileInput({
            instituteName: formValues.institution,
            courseName: formValues.courseName,
            shift: formValues.shift,
        });
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            setSaveSuccess(false);
            return;
        }

        if (!isStudyShift(formValues.shift)) {
            return;
        }

        savingRef.current = true;
        setIsSaving(true);
        setSaveSuccess(false);
        setErrors({});

        try {
            const savedStudent = await upsertStudentProfile(profile.id, {
                instituteName: formValues.institution,
                courseName: formValues.courseName,
                shift: formValues.shift,
            });
            if (!mountedRef.current) {
                return;
            }
            saveLocalBoardingPoint(profile.id, formValues.boardingPoint);
            const updatedProfile: UserProfile = {
                ...applyPersistedStudentProfile(profile, savedStudent),
                boardingPoint: formValues.boardingPoint.trim(),
            };
            setIsStudentProfileIncomplete(false);
            setStudentProfileError(null);
            setProfile(updatedProfile);
            setFormValues(toFormValues(updatedProfile, true));
            setSaveSuccess(true);
        } catch (error) {
            if (!mountedRef.current) {
                return;
            }
            const parsed = parseApiError(
                error,
                "Não foi possível salvar suas alterações. Tente novamente."
            );
            const fieldErrors = mapStudentProfileFieldErrors(parsed.fields);
            setErrors({
                ...fieldErrors,
                global: parsed.message,
            });
        } finally {
            savingRef.current = false;
            if (mountedRef.current) {
                setIsSaving(false);
            }
        }
    };

    const handleLogout = async (): Promise<void> => {
        if (isLoggingOut) {
            return;
        }
        setIsLoggingOut(true);
        try {
            await logoutUser();
            router.push("/login");
            router.refresh();
        } catch {
            if (mountedRef.current) {
                setErrors({
                    global: "Não foi possível encerrar a sessão. Tente novamente.",
                });
                setIsLoggingOut(false);
            }
        }
    };

    return (
        <UserProfileView
            profile={profile}
            formValues={formValues}
            isLoading={isLoading}
            loadError={loadError}
            isAccountReadOnly={true}
            userNotFoundId={userNotFoundId}
            availableUsers={availableUsers}
            listUsersError={listUsersError}
            isCreatingUser={isCreatingUser}
            createUserValues={createUserValues}
            createUserErrors={createUserErrors}
            isStudentProfileIncomplete={isStudentProfileIncomplete}
            studentProfileError={studentProfileError}
            errors={errors}
            isSaving={isSaving}
            saveSuccess={saveSuccess}
            isLoggingOut={isLoggingOut}
            onFieldChange={handleFieldChange}
            onSubmit={(event) => {
                void handleSubmit(event);
            }}
            onRetryLoad={handleRetryLoad}
            onRetryStudentProfile={() => {
                void handleRetryStudentProfile();
            }}
            onSelectExistingUser={handleSelectExistingUser}
            onCreateUserFieldChange={handleCreateUserFieldChange}
            onCreateUserSubmit={(event) => {
                void handleCreateUserSubmit(event);
            }}
            onLogout={() => {
                void handleLogout();
            }}
        />
    );
}
