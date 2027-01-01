import { getRequestService } from "@/lib/service-request";

/**
 * Opções para tocar em vez de escrever. Em cada linha escolhe-se uma. Os
 * serviços que não estão aqui mostram só o campo de texto.
 */
const DETAIL_OPTIONS: Record<string, string[][]> = {
  "construcao-remodelacoes": [
    ["Casa de banho", "Cozinha", "Casa toda", "Telhado", "Exterior"],
    ["Obra pequena", "Obra grande"]
  ],
  limpezas: [
    ["Casa", "Escritório", "Loja", "Depois de obras"],
    ["Uma vez", "Todas as semanas", "De 15 em 15 dias"]
  ],
  canalizacao: [
    ["Fuga de água", "Entupimento", "Torneira", "Autoclismo", "Esquentador"]
  ],
  eletricidade: [
    ["Avaria", "Tomadas ou luzes", "Quadro elétrico", "Instalação nova"]
  ],
  eventos: [
    ["Aniversário", "Casamento", "Batizado", "Festa de empresa"],
    ["Espaço", "Comida", "Bolo", "Animação", "Música"]
  ],
  mudancas: [
    ["Casa", "Escritório", "Só alguns móveis"],
    ["Com elevador", "Sem elevador"]
  ],
  "engomar-lavandaria": [
    ["Passar a ferro", "Lavar e passar", "Tapetes ou edredões"],
    ["Uma vez", "Todas as semanas"]
  ],
  "apoio-idosos-criancas": [
    ["Crianças", "Idosos"],
    ["Algumas horas", "Todos os dias", "Noites"]
  ],
  pintura: [["Uma divisão", "Casa toda", "Exterior", "Portas ou janelas"]],
  jardinagem: [
    ["Cortar relva", "Podar", "Limpar terreno"],
    ["Uma vez", "Todos os meses"]
  ],
  "janelas-estores": [["Arranjar", "Substituir", "Instalar"]],
  "serralharia-chaves": [
    ["Porta trancada", "Mudar fechadura", "Cópia de chaves", "Portão"]
  ],
  "carpintaria-moveis": [
    ["Móvel à medida", "Arranjar", "Montar móveis", "Portas"]
  ],
  "ar-condicionado": [["Instalar", "Arranjar", "Limpeza e manutenção"]],
  desinfestacao: [
    ["Baratas", "Ratos", "Formigas", "Outra praga"],
    ["Casa", "Negócio"]
  ],
  eletrodomesticos: [
    ["Máquina de lavar", "Frigorífico", "Forno ou placa", "Outro"]
  ],
  "informatica-telemoveis": [
    ["Telemóvel", "Computador", "Tablet"],
    ["Ecrã partido", "Bateria", "Não liga", "Está lento"]
  ],
  oficinas: [["Revisão", "Avaria", "Chapa e pintura", "Preparar inspeção"]],
  pneus: [["Dois pneus", "Quatro pneus", "Furo", "Alinhar a direção"]],
  explicacoes: [
    ["1.º ciclo", "2.º ciclo", "3.º ciclo", "Secundário", "Adultos"],
    ["Matemática", "Português", "Inglês", "Outra disciplina"]
  ],
  animais: [
    ["Cão", "Gato", "Outro animal"],
    ["Passear", "Banho e tosquia", "Ficar com o animal"]
  ],
  costura: [["Bainhas", "Apertar ou alargar", "Fecho", "Roupa à medida"]],
  fotografia: [["Casamento", "Batizado", "Família", "Para um negócio"]],
  "graficas-publicidade": [
    ["Cartões de visita", "Panfletos", "Letreiro", "Autocolantes"]
  ],
  contabilidade: [["Empresa", "Recibos verdes", "IRS"]],
  "advogados-solicitadores": [["Casa", "Família", "Trabalho", "Heranças"]],
  seguros: [["Carro", "Casa", "Negócio"]],
  "cabelo-maquilhagem": [
    ["Cabelo", "Maquilhagem", "Unhas"],
    ["No dia a dia", "Para uma festa", "Para uma noiva"]
  ]
};

const SEPARATOR = ", ";

export function getDetailOptions(service: string) {
  return DETAIL_OPTIONS[service] ?? [];
}

/** Escolhe, troca ou tira uma opção. Guarda-as pela ordem das linhas. */
export function toggleDetail(service: string, details: string, option: string) {
  const selected = details.split(SEPARATOR);
  return getDetailOptions(service)
    .map((row) =>
      row.includes(option)
        ? selected.includes(option)
          ? undefined
          : option
        : row.find((item) => selected.includes(item))
    )
    .filter(Boolean)
    .join(SEPARATOR);
}

export function hasDetail(details: string, option: string) {
  return details.split(SEPARATOR).includes(option);
}

const PROPER_NAMES = ["Português", "Inglês", "IRS"];

/** "Casa, todas as semanas": só a primeira opção começa por maiúscula. */
export function formatDetails(details: string) {
  return details
    .split(SEPARATOR)
    .map((option, index) =>
      index === 0 || PROPER_NAMES.includes(option)
        ? option
        : option.charAt(0).toLocaleLowerCase("pt-PT") + option.slice(1)
    )
    .join(SEPARATOR);
}

/** Uma frase para identificar o pedido, mesmo quando a pessoa não escreveu. */
export function getRequestTitle(request: {
  description: string;
  details: string;
  service: string;
}) {
  return (
    request.description.trim() ||
    formatDetails(request.details) ||
    getRequestService(request.service)?.label ||
    ""
  );
}
