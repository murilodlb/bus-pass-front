'use client';

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ProfileFormValues,
    UserProfileView,
} from "@/components/UserProfileView";
import { parseApiError } from "@/lib/api-errors";
import { getCurrentUserId } from "@/lib/session";
import {
    applyPersistedStudentProfile,
    isStudyShift,
    mapStudentProfileFieldErrors,
    validateProfileUpdateInput,
} from "@/lib/user";
import {
    UserServiceError,
    getStudentProfile,
    getUserProfile,
    logoutUser,
    updateUserProfile,
    upsertStudentProfile,
} from "@/services/users";
import { FormErrors } from "@/types/form";
import { UserProfile } from "@/types/user";

const EMPTY_FORM_VALUES: ProfileFormValues = {
    name: "",
    email: "",
    phone: "",
    institution: "",
    courseName: "",
    shift: "NOTURNO",
    boardingPoint: "",
};

function toFormValues(profile: UserProfile): ProfileFormValues {
    return {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        institution: profile.institution,
        courseName: profile.courseName,
        shift: profile.shift,
        boardingPoint: profile.boardingPoint ?? "",
    };
}

export default function UserProfilePage(): React.JSX.Element {
    const router = useRouter();
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [formValues, setFormValues] = useState<ProfileFormValues>(EMPTY_FORM_VALUES);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isStudentProfileIncomplete, setIsStudentProfileIncomplete] = useState<boolean>(false);
    const [studentProfileError, setStudentProfileError] = useState<string | null>(null);
    const [errors, setErrors] = useState<FormErrors>({});
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
    const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
    const [reloadToken, setReloadToken] = useState<number>(0);

    const mountedRef = useRef<boolean>(true);
    const savingRef = useRef<boolean>(false);

    useEffect(() => {
        mountedRef.current = true;
        let cancelled = false;

        const loadProfile = async (): Promise<void> => {
            const userId = getCurrentUserId();
            try {
                const [userResult, studentResult] = await Promise.allSettled([
                    getUserProfile(userId),
                    getStudentProfile(userId),
                ]);

                if (cancelled) {
                    return;
                }

                if (userResult.status === "rejected") {
                    setProfile(null);
                    setLoadError("Não foi possível carregar os dados da sua conta.");
                    return;
                }

                let merged = userResult.value;
                if (studentResult.status === "fulfilled") {
                    if (studentResult.value === null) {
                        setIsStudentProfileIncomplete(true);
                        setStudentProfileError(null);
                    } else {
                        merged = applyPersistedStudentProfile(merged, studentResult.value);
                        setIsStudentProfileIncomplete(false);
                        setStudentProfileError(null);
                    }
                } else {
                    const parsed = parseApiError(
                        studentResult.reason,
                        "Não foi possível carregar seus dados escolares."
                    );
                    setStudentProfileError(parsed.message);
                    setIsStudentProfileIncomplete(false);
                }

                setProfile(merged);
                setFormValues(toFormValues(merged));
                setLoadError(null);
            } catch {
                if (!cancelled) {
                    setProfile(null);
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

        const validationErrors = validateProfileUpdateInput({
            name: formValues.name,
            email: formValues.email,
            phone: formValues.phone,
            institution: formValues.institution,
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
            setIsStudentProfileIncomplete(false);
            setStudentProfileError(null);
            setProfile((prev) => (prev ? applyPersistedStudentProfile(prev, savedStudent) : prev));
            setFormValues((prev) => ({
                ...prev,
                institution: savedStudent.instituteName,
                courseName: savedStudent.courseName,
                shift: savedStudent.shift,
            }));

            const updated = await updateUserProfile(profile.id, {
                name: formValues.name,
                email: formValues.email,
                phone: formValues.phone,
                institution: savedStudent.instituteName,
                courseName: savedStudent.courseName,
                shift: savedStudent.shift,
                boardingPoint: formValues.boardingPoint,
            });
            if (!mountedRef.current) {
                return;
            }
            setProfile(updated);
            setFormValues(toFormValues(updated));
            setSaveSuccess(true);
        } catch (error) {
            if (!mountedRef.current) {
                return;
            }
            if (error instanceof UserServiceError) {
                setErrors({ global: error.message });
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
            onLogout={() => {
                void handleLogout();
            }}
        />
    );
}
