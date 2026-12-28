import { REQUIRED_DOCUMENT_CODES, mergeDocumentsWithGhosts } from "@/lib/documents";
import { DocumentType } from "@/types/document";
import {
    MunicipalNotice,
    PassEligibilitySummary,
    ShiftFilter,
    ShiftFilterOption,
    StudentPassProfile,
    TripShift,
} from "@/types/home";
import { TripType } from "@/types/trip";

/**
 * Placeholder student profile used on /home and the digital pass modal
 * until authentication/profile context is connected to the backend.
 */
export const HOME_STUDENT_PROFILE: StudentPassProfile = {
    name: "Estudante",
    institution: "UFRN",
    shift: "Noturno",
    validity: "2026.2",
    registrationCode: "BP-2026-0001",
    verificationCode: "BP-2026-0001-OK",
};

/**
 * Static municipal notices structured to mirror a future Spring Boot endpoint.
 */
export const MUNICIPAL_NOTICES: readonly MunicipalNotice[] = [
    {
        id: "notice-renewal",
        category: "Prazo",
        dateLabel: "Semestre 2026.2",
        title: "Renovação da declaração de vínculo",
        body: "Estudantes com passe escolar ativo devem enviar uma declaração de vínculo atualizada da instituição de ensino antes do início do próximo período.",
    },
    {
        id: "notice-boarding",
        category: "Embarque",
        dateLabel: "Transporte Escolar",
        title: "Apresente a carteirinha digital no embarque",
        body: "Após a aprovação dos 3 documentos obrigatórios, utilize o QR Code da carteirinha estudantil para validação rápida com o motorista.",
    },
    {
        id: "notice-docs",
        category: "Documentos",
        dateLabel: "Dica",
        title: "Evite rejeições no envio de arquivos",
        body: "Envie fotos nítidas ou PDFs legíveis de até 5 MB, com todas as bordas e dados visíveis para agilizar a análise da secretaria.",
    },
];

export const SHIFT_LABELS: Record<TripShift, string> = {
    MORNING: "Manhã",
    AFTERNOON: "Tarde",
    EVENING: "Noite",
};

export const SHIFT_FILTER_OPTIONS: readonly ShiftFilterOption[] = [
    { value: "ALL", label: "Todos" },
    { value: "MORNING", label: "Manhã" },
    { value: "AFTERNOON", label: "Tarde" },
    { value: "EVENING", label: "Noite" },
];

const LOCAL_DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;

interface ParsedLocalDateTime {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
}

function parseLocalDateTime(raw: string): ParsedLocalDateTime | null {
    const match = LOCAL_DATETIME_PATTERN.exec(raw.trim());
    if (!match) {
        return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);

    if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        return null;
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        return null;
    }

    return { year, month, day, hour, minute };
}

export function computePassEligibility(uploaded: DocumentType[]): PassEligibilitySummary {
    const requiredCodes = new Set(REQUIRED_DOCUMENT_CODES);
    const requiredCards = mergeDocumentsWithGhosts(uploaded).filter((card) =>
        requiredCodes.has(card.code)
    );

    const totalRequired = REQUIRED_DOCUMENT_CODES.length;
    const approvedCount = requiredCards.filter((card) => card.status === "APROVADO").length;
    const pendingCount = requiredCards.filter((card) => card.status === "PENDENTE").length;
    const rejectedCount = requiredCards.filter((card) => card.status === "REJEITADO").length;
    const missingCount = requiredCards.filter((card) => card.status === "NÃO ENVIADO").length;
    const progressPercent = Math.round((approvedCount / totalRequired) * 100);

    if (rejectedCount > 0) {
        return {
            state: "REJECTED",
            tone: "rejected",
            totalRequired,
            approvedCount,
            pendingCount,
            rejectedCount,
            missingCount,
            progressPercent,
            badgeLabel: "Ação Necessária",
            title:
                rejectedCount === 1
                    ? "1 documento precisa ser reenviado"
                    : `${rejectedCount} documentos precisam ser reenviados`,
            description:
                "Revise os arquivos marcados como rejeitados e envie uma nova versão legível para liberar seu passe escolar.",
            ctaLabel: "Corrigir Documentos",
            quickActionBadge:
                rejectedCount === 1 ? "1 rejeitado" : `${rejectedCount} rejeitados`,
        };
    }

    if (approvedCount === totalRequired) {
        return {
            state: "APPROVED",
            tone: "approved",
            totalRequired,
            approvedCount,
            pendingCount,
            rejectedCount,
            missingCount,
            progressPercent: 100,
            badgeLabel: "Carteirinha Estudantil Liberada",
            title: "Seu passe escolar está ativo",
            description:
                "Todos os documentos obrigatórios foram aprovados. Apresente o QR Code ao motorista no embarque.",
            ctaLabel: "Ver Carteirinha Digital",
            quickActionBadge: `${approvedCount}/${totalRequired} aprovados`,
        };
    }

    if (missingCount > 0) {
        return {
            state: "MISSING",
            tone: "pending",
            totalRequired,
            approvedCount,
            pendingCount,
            rejectedCount,
            missingCount,
            progressPercent,
            badgeLabel: "Cadastro em Andamento",
            title:
                missingCount === 1
                    ? "Falta enviar 1 documento obrigatório"
                    : `Faltam enviar ${missingCount} documentos obrigatórios`,
            description:
                "Envie RG ou CPF, comprovante de residência e declaração de vínculo para solicitar sua carteirinha estudantil.",
            ctaLabel: "Gerenciar Documentos",
            quickActionBadge:
                missingCount === 1 ? "1 pendente de envio" : `${missingCount} pendentes`,
        };
    }

    return {
        state: "PENDING_REVIEW",
        tone: "pending",
        totalRequired,
        approvedCount,
        pendingCount,
        rejectedCount,
        missingCount,
        progressPercent,
        badgeLabel: "Documentos em Análise",
        title:
            pendingCount === 1
                ? "1 documento aguardando validação"
                : `${pendingCount} documentos aguardando validação`,
        description:
            "Todos os arquivos foram enviados e estão em análise pela equipe da secretaria.",
        ctaLabel: "Gerenciar Documentos",
        quickActionBadge: `${pendingCount} em análise`,
    };
}

export function getTripShift(departureTime: string): TripShift | null {
    const parsed = parseLocalDateTime(departureTime);
    if (!parsed) {
        return null;
    }

    if (parsed.hour < 11) { // Considerando que o ônibus da tarde sai por volta das 11h30
        return "MORNING";
    }
    if (parsed.hour < 17) { // Noturno sai às 17h30
        return "AFTERNOON";
    }
    return "EVENING";
}

function toSortTimestamp(departureTime: string): number {
    const parsed = parseLocalDateTime(departureTime);
    if (!parsed) {
        return Number.POSITIVE_INFINITY;
    }
    return Date.UTC(parsed.year, parsed.month - 1, parsed.day, parsed.hour, parsed.minute);
}

export function selectMunicipalTrips(trips: TripType[]): TripType[] {
    const municipal = trips.filter((trip) => trip.type?.trim().toUpperCase() === "PREFEITURA");
    const selected =
        municipal.length > 0
            ? municipal
            : trips.filter((trip) => trip.type?.trim().toUpperCase() !== "EMPRESA");

    return [...selected].sort(
        (a, b) => toSortTimestamp(a.departureTime) - toSortTimestamp(b.departureTime)
    );
}

export function filterTripsByShift(trips: TripType[], shift: ShiftFilter): TripType[] {
    if (shift === "ALL") {
        return trips;
    }

    return trips.filter((trip) => getTripShift(trip.departureTime) === shift);
}

export function formatTripDeparture(departureTime: string): string {
    const parsed = parseLocalDateTime(departureTime);
    if (!parsed) {
        return "Horário a confirmar";
    }

    const day = String(parsed.day).padStart(2, "0");
    const month = String(parsed.month).padStart(2, "0");
    const hour = String(parsed.hour).padStart(2, "0");
    const minute = String(parsed.minute).padStart(2, "0");

    return `${day}/${month}/${parsed.year} • ${hour}:${minute}`;
}

const QR_SIZE = 21;

function fnv1a32(input: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

function nextXorShift32(state: number): number {
    let x = state >>> 0;
    if (x === 0) {
        x = 0x9e3779b9;
    }
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return x >>> 0;
}

/**
 * Decorative MVP QR matrix placeholder (non-ISO/IEC 18004, not scannable by
 * standard readers). Replace with a backend-issued signed payload and real QR
 * encoder before production boarding verification.
 */
export function generateQrMatrix(seed: string): boolean[][] {
    const matrix: boolean[][] = Array.from({ length: QR_SIZE }, () =>
        Array.from({ length: QR_SIZE }, () => false)
    );
    const reserved: boolean[][] = Array.from({ length: QR_SIZE }, () =>
        Array.from({ length: QR_SIZE }, () => false)
    );

    const placeFinder = (startRow: number, startCol: number): void => {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const r = startRow + dr;
                const c = startCol + dc;
                if (r < 0 || r >= QR_SIZE || c < 0 || c >= QR_SIZE) {
                    continue;
                }
                reserved[r][c] = true;
                if (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) {
                    const isOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                    const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                    matrix[r][c] = isOuter || isCenter;
                } else {
                    matrix[r][c] = false;
                }
            }
        }
    };

    placeFinder(0, 0);
    placeFinder(0, QR_SIZE - 7);
    placeFinder(QR_SIZE - 7, 0);

    for (let i = 8; i <= QR_SIZE - 9; i++) {
        reserved[6][i] = true;
        matrix[6][i] = i % 2 === 0;
        reserved[i][6] = true;
        matrix[i][6] = i % 2 === 0;
    }

    reserved[13][8] = true;
    matrix[13][8] = true;

    let rngState = fnv1a32(seed || "BusPass");
    for (let r = 0; r < QR_SIZE; r++) {
        for (let c = 0; c < QR_SIZE; c++) {
            if (reserved[r][c]) {
                continue;
            }
            rngState = nextXorShift32(rngState);
            matrix[r][c] = (rngState & 1) === 1;
        }
    }

    return matrix;
}
