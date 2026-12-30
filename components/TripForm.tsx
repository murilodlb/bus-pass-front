'use client';

import { useState } from "react";
import SaveChangesButton from "@/components/SaveChangesButton";
import {
    hasFormChanges,
    normalizeDateTimeMinute,
    normalizeTrimmedText,
} from "@/lib/forms";
import { FormErrors } from "@/types/form";
import { TripType } from "@/types/trip";

export function hasTripChanges(
    initialTrip: TripType,
    current: Pick<TripType, "origin" | "destination" | "departureTime" | "type" | "details">
): boolean {
    const initialSnapshot = {
        origin: initialTrip.origin,
        destination: initialTrip.destination,
        departureTime: initialTrip.departureTime,
        type: initialTrip.type,
        details: initialTrip.details ?? "",
    };
    const currentSnapshot = {
        origin: current.origin,
        destination: current.destination,
        departureTime: current.departureTime,
        type: current.type,
        details: current.details ?? "",
    };

    return hasFormChanges(initialSnapshot, currentSnapshot, {
        origin: normalizeTrimmedText,
        destination: normalizeTrimmedText,
        departureTime: normalizeDateTimeMinute,
        type: normalizeTrimmedText,
        details: normalizeTrimmedText,
    });
}

interface TripFormProps {
    trip?: TripType;
    isSubmitting?: boolean;
    onSubmit?: (trip: TripType) => void | Promise<void>;
}

const ERROR_TEXT_CLASS = "mt-1 text-sm font-medium text-red-700 dark:text-red-300";

const TripForm = ({ trip, isSubmitting = false, onSubmit }: TripFormProps) => {
    const [id] = useState<number | undefined>(trip?.id);
    const [origin, setOrigin] = useState(trip?.origin || "");
    const [destination, setDestination] = useState(trip?.destination || "");
    const [departureTime, setDepartureTime] = useState(trip?.departureTime || "");
    const [type, setType] = useState(trip?.type || "");
    const [details, setDetails] = useState(trip?.details || "");
    const [errors, setErrors] = useState<FormErrors>({});

    const clearFieldError = (field: string): void => {
        setErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const isEditMode = Boolean(trip);
    const isDirty = trip
        ? hasTripChanges(trip, {
              origin,
              destination,
              departureTime,
              type,
              details,
          })
        : true;

    const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isSubmitting || (isEditMode && !isDirty)) {
            return;
        }

        const newErrors: FormErrors = {};

        if (!origin.trim()) {
            newErrors.origin = "Por favor, informe a origem.";
        }
        if (!destination.trim()) {
            newErrors.destination = "Por favor, informe o destino.";
        }
        if (!departureTime) {
            newErrors.departureTime = "Por favor, informe o horário de saída.";
        }
        if (!type) {
            newErrors.type = "Por favor, selecione o tipo.";
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        if (onSubmit) {
            const tripData: TripType = {
                id,
                origin: origin.trim(),
                destination: destination.trim(),
                departureTime,
                type,
                details,
            };
            await onSubmit(tripData);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <div className="mb-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                <div>
                    <label
                        htmlFor="origin"
                        className="mb-2.5 block text-sm font-semibold text-heading"
                    >
                        Origem
                    </label>
                    <input
                        type="text"
                        id="origin"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.origin)}
                        aria-describedby={errors.origin ? "origin-error" : undefined}
                        className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-medium px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body disabled:opacity-60 ${
                            errors.origin
                                ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                                : "border-default-medium focus:border-brand focus:ring-brand"
                        }`}
                        value={origin}
                        onChange={(e) => {
                            setOrigin(e.target.value);
                            clearFieldError("origin");
                        }}
                    />
                    {errors.origin && (
                        <p id="origin-error" className={ERROR_TEXT_CLASS}>
                            {errors.origin}
                        </p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="destination"
                        className="mb-2.5 block text-sm font-semibold text-heading"
                    >
                        Destino
                    </label>
                    <input
                        type="text"
                        id="destination"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.destination)}
                        aria-describedby={errors.destination ? "destination-error" : undefined}
                        className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-medium px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body disabled:opacity-60 ${
                            errors.destination
                                ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                                : "border-default-medium focus:border-brand focus:ring-brand"
                        }`}
                        value={destination}
                        onChange={(e) => {
                            setDestination(e.target.value);
                            clearFieldError("destination");
                        }}
                    />
                    {errors.destination && (
                        <p id="destination-error" className={ERROR_TEXT_CLASS}>
                            {errors.destination}
                        </p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="departure_time"
                        className="mb-2.5 block text-sm font-semibold text-heading"
                    >
                        Horário de saída
                    </label>
                    <input
                        type="datetime-local"
                        id="departure_time"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.departureTime)}
                        aria-describedby={errors.departureTime ? "departure_time-error" : undefined}
                        className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-medium px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body disabled:opacity-60 ${
                            errors.departureTime
                                ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                                : "border-default-medium focus:border-brand focus:ring-brand"
                        }`}
                        value={departureTime}
                        onChange={(e) => {
                            setDepartureTime(e.target.value);
                            clearFieldError("departureTime");
                        }}
                    />
                    {errors.departureTime && (
                        <p id="departure_time-error" className={ERROR_TEXT_CLASS}>
                            {errors.departureTime}
                        </p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="type"
                        className="mb-2.5 block text-sm font-semibold text-heading"
                    >
                        Tipo
                    </label>
                    <select
                        name="type"
                        id="type"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.type)}
                        aria-describedby={errors.type ? "type-error" : undefined}
                        className={`block min-h-11 w-full rounded-base border bg-neutral-secondary-medium px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body disabled:opacity-60 ${
                            errors.type
                                ? "border-red-500 focus:border-red-500 focus:ring-red-500"
                                : "border-default-medium focus:border-brand focus:ring-brand"
                        }`}
                        value={type}
                        onChange={(e) => {
                            setType(e.target.value);
                            clearFieldError("type");
                        }}
                    >
                        <option value="">-- Selecione o tipo --</option>
                        <option value="EMPRESA">Empresa</option>
                        <option value="PREFEITURA">Prefeitura</option>
                    </select>
                    {errors.type && (
                        <p id="type-error" className={ERROR_TEXT_CLASS}>
                            {errors.type}
                        </p>
                    )}
                </div>

                <div className="md:col-span-2 lg:col-span-2">
                    <label
                        htmlFor="details"
                        className="mb-2.5 block text-sm font-semibold text-heading"
                    >
                        Detalhes
                    </label>
                    <textarea
                        id="details"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(errors.details)}
                        aria-describedby={errors.details ? "details-error" : undefined}
                        className="block min-h-11 w-full rounded-base border border-default-medium bg-neutral-secondary-medium px-3 py-2.5 text-sm text-heading shadow-xs placeholder:text-body focus:border-brand focus:ring-brand disabled:opacity-60"
                        value={details}
                        onChange={(e) => {
                            setDetails(e.target.value);
                            clearFieldError("details");
                        }}
                    />
                    {errors.details && (
                        <p id="details-error" className={ERROR_TEXT_CLASS}>
                            {errors.details}
                        </p>
                    )}
                </div>
            </div>

            <SaveChangesButton
                isDirty={isDirty}
                isSubmitting={isSubmitting}
                enforceDirty={isEditMode}
                label={isEditMode ? "Salvar Alterações" : "Cadastrar Viagem"}
                submittingLabel="Salvando..."
            />
        </form>
    );
};

export default TripForm;
