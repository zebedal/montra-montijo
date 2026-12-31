import {
  EMPTY_SERVICE_REQUEST,
  type ServiceRequestDraft
} from "@/lib/service-request";

export type ReceivedExample = {
  id: string;
  received: string;
  request: ServiceRequestDraft;
  isClosed?: boolean;
};

const base = {
  ...EMPTY_SERVICE_REQUEST,
  service: "limpezas",
  phone: "210 000 000"
};

/** Pedidos inventados, para experimentar a lista de quem os recebe. */
export const RECEIVED_EXAMPLES: ReceivedExample[] = [
  {
    id: "exemplo-1",
    received: "Hoje, 10:20",
    request: {
      ...base,
      details: "Casa, Todas as semanas",
      locality: "Montijo",
      timing: "this_week",
      name: "Rita (exemplo)"
    }
  },
  {
    id: "exemplo-2",
    received: "Ontem, 17:45",
    request: {
      ...base,
      description: "Limpeza de um escritório com duas salas, ao fim do dia",
      details: "Escritório",
      locality: "Sarilhos Grandes",
      timing: "this_month",
      name: "Paulo (exemplo)",
      contactMode: "choose"
    }
  },
  {
    id: "exemplo-3",
    received: "Há 3 dias",
    request: {
      ...base,
      details: "Depois de obras, Uma vez",
      locality: "Montijo",
      timing: "as_soon_as_possible",
      name: "Inês (exemplo)"
    },
    isClosed: true
  }
];
