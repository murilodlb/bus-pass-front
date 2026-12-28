import { FaqItem, ModalityItem, StepItem } from "@/types/about";

export const HOW_IT_WORKS_STEPS: readonly StepItem[] = [
    {
        stepNumber: 1,
        id: "digital-upload",
        title: "Envio Digital",
        description:
            "O estudante envia os 3 documentos obrigatórios diretamente pela plataforma em formato PDF, JPG ou PNG, com tamanho máximo de 5 MB por arquivo.",
        highlights: ["RG ou CPF", "Comprovante de residência", "Declaração de vínculo"],
        icon: "upload",
    },
    {
        stepNumber: 2,
        id: "municipal-review",
        title: "Validação pela Prefeitura",
        description:
            "A equipe municipal analisa cada comprovante de forma digital e atualiza o status para Em Análise, Aprovado ou Rejeitado (liberando o reenvio).",
        highlights: ["Em Análise", "Aprovado", "Rejeitado"],
        icon: "review",
    },
    {
        stepNumber: 3,
        id: "digital-pass",
        title: "Carteirinha Digital com QR Code",
        description:
            "Com a documentação aprovada, o estudante passa a contar com uma carteirinha digital contendo dados de universidade/turno e QR Code para conferência do motorista no embarque.",
        highlights: ["Dados de turno", "QR Code único", "Verificação rápida"],
        icon: "qrcode",
    },
];

export const PLATFORM_MODALITIES: readonly ModalityItem[] = [
    {
        id: "prefeitura",
        title: "Transporte Municipal",
        subtitle:
            "Voltado a universitários que utilizam ônibus da prefeitura para estudar em cidades vizinhas, sem necessidade de filas presenciais.",
        badgeLabel: "Ativo",
        badgeTone: "approved",
        features: [
            "Rotas universitárias recorrentes cadastradas pela equipe municipal.",
            "Fluxo digital de envio e aprovação de documentos.",
            "Carteirinha estudantil digital com QR Code para verificação no embarque.",
            "Sem necessidade de reserva de assento ou pagamento.",
            "Acompanhamento de demanda por universidade e turno.",
        ],
    },
    {
        id: "empresa",
        title: "Passagens Comerciais",
        subtitle:
            "Fase futura para empresas de ônibus intermunicipais, eliminando gargalos de atendimento via WhatsApp em horários de pico.",
        badgeLabel: "Em breve",
        badgeTone: "pending",
        features: [
            "Compra de passagens online com atualização em tempo real.",
            "Reserva de assento específico diretamente no mapa do veículo.",
            "Sincronização com vendas presenciais no guichê para evitar overbooking.",
            "Bilhete digital com QR Code por viagem para embarque.",
        ],
    },
];

export const FAQ_ITEMS: readonly FaqItem[] = [
    {
        id: "file-formats",
        question: "Quais formatos e tamanho máximo de arquivo são aceitos?",
        answer:
            "A plataforma aceita arquivos nos formatos PDF, JPG ou PNG, com limite máximo de 5 MB por arquivo enviado.",
    },
    {
        id: "required-documents",
        question: "Quais documentos são obrigatórios para o transporte universitário?",
        answer:
            "Todo estudante deve enviar três comprovantes obrigatórios: RG ou CPF, Comprovante de residência e Declaração de vínculo com a instituição de ensino. Também é possível anexar arquivos adicionais na categoria Outros, se necessário.",
    },
    {
        id: "rejected-document",
        question: "O que fazer se um documento for marcado como Rejeitado?",
        answer:
            "Acesse a página Meus Documentos, localize o comprovante marcado como Rejeitado, clique no botão Reenviar e envie um novo arquivo legível e atualizado para uma nova análise da equipe municipal.",
    },
    {
        id: "seat-reservation",
        question: "Preciso reservar assento no ônibus da prefeitura e como funciona o embarque?",
        answer:
            "Não há reserva de assento nem pagamento na modalidade municipal. Assim que seus documentos forem aprovados, basta apresentar a carteirinha digital com QR Code ao motorista quando solicitado no momento do embarque.",
    },
];

export function toggleFaqId(currentOpenId: string | null, clickedId: string): string | null {
    return currentOpenId === clickedId ? null : clickedId;
}
