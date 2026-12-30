export type FieldNormalizers<T extends object> = {
    [K in keyof T]?: (value: T[K]) => string | number | boolean | null | undefined;
};

export function normalizeTrimmedText(value: string | null | undefined): string {
    return (value ?? "").trim();
}

export function normalizeCollapsedText(value: string | null | undefined): string {
    return (value ?? "").trim().replace(/\s+/g, " ");
}

export function normalizeDateTimeMinute(value: string | null | undefined): string {
    const trimmed = (value ?? "").trim();
    return trimmed.replace(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}):00(?:\.0+)?$/, "$1");
}

export function getChangedFields<T extends object>(
    initial: T,
    current: T,
    normalizers?: FieldNormalizers<T>
): Array<keyof T> {
    const changed: Array<keyof T> = [];
    const keys = Object.keys(initial) as Array<keyof T>;

    for (const key of keys) {
        const normalizer = normalizers?.[key];
        const initialValue = normalizer ? normalizer(initial[key]) : initial[key];
        const currentValue = normalizer ? normalizer(current[key]) : current[key];

        if (!Object.is(initialValue, currentValue)) {
            changed.push(key);
        }
    }

    return changed;
}

export function hasFormChanges<T extends object>(
    initial: T,
    current: T,
    normalizers?: FieldNormalizers<T>
): boolean {
    return getChangedFields(initial, current, normalizers).length > 0;
}
