'use client';

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ProfileFormValues,
    UserProfileView,
} from "@/components/UserProfileView";
import { getCurrentUserId } from "@/lib/session";
import { validateProfileUpdateInput } from "@/lib/user";
import {
    UserServiceError,
    getUserProfile,
    logoutUser,
    updateUserProfile,
} from "@/services/users";
import { FormErrors } from "@/types/form";
import { ShiftOption, UserProfile } from "@/types/user";

const EMPTY_FORM_VALUES: ProfileFormValues = {
    name: "",
    email: "",
    phone: "",
    institution: "",
    shift: "NOITE",
    boardingPoint: "",
};

function isShiftOption(value: string): value is ShiftOption {
    return value === "MANHA" || value === "TARDE" || value === "NOITE";
}

function toFormValues(profile: UserProfile): ProfileFormValues {
    return {
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        institution: profile.institution,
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
            try {
                const loaded = await getUserProfile(getCurrentUserId());
                if (!cancelled) {
                    setProfile(loaded);
                    setFormValues(toFormValues(loaded));
                    setLoadError(null);
                }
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
        setReloadToken((prev) => prev + 1);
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
            shift: formValues.shift,
        });
        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            setSaveSuccess(false);
            return;
        }

        if (!isShiftOption(formValues.shift)) {
            return;
        }

        savingRef.current = true;
        setIsSaving(true);
        setSaveSuccess(false);
        setErrors({});

        try {
            const updated = await updateUserProfile(profile.id, {
                name: formValues.name,
                email: formValues.email,
                phone: formValues.phone,
                institution: formValues.institution,
                shift: formValues.shift,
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
            const message =
                error instanceof UserServiceError
                    ? error.message
                    : "Não foi possível salvar suas alterações. Tente novamente.";
            setErrors({ global: message });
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
            errors={errors}
            isSaving={isSaving}
            saveSuccess={saveSuccess}
            isLoggingOut={isLoggingOut}
            onFieldChange={handleFieldChange}
            onSubmit={(event) => {
                void handleSubmit(event);
            }}
            onRetryLoad={handleRetryLoad}
            onLogout={() => {
                void handleLogout();
            }}
        />
    );
}
