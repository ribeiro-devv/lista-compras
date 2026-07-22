/** Formatadores pt-BR compartilhados. Uma instancia so, reaproveitada. */
const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const DATA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long' });
const DATA_CURTA = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

export function formatarReais(valor: number): string {
  return MOEDA.format(valor);
}

export function formatarData(data: Date): string {
  return DATA.format(data);
}

export function formatarDataCurta(data: Date): string {
  return DATA_CURTA.format(data);
}

/** Quantidade sem casas decimais desnecessarias: 2 vira "2", 1.5 vira "1,5". */
export function formatarQuantidade(valor: number): string {
  return Number.isInteger(valor) ? String(valor) : valor.toString().replace('.', ',');
}
