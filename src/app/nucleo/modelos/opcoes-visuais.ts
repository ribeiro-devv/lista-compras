/**
 * Paletas de cor e icones oferecidos para personalizar listas.
 *
 * O app e "altamente configuravel" — mas configuravel nao pode virar tela em
 * branco pedindo um codigo hexadecimal. Damos um conjunto curado, bonito e com
 * contraste garantido, em vez de um seletor livre que a maioria das pessoas
 * nao sabe usar.
 */
export interface OpcaoCor {
  nome: string;
  valor: string;
}

export const CORES_LISTA: readonly OpcaoCor[] = [
  { nome: 'Verde feira', valor: '#2dd36f' },
  { nome: 'Azul', valor: '#3880ff' },
  { nome: 'Roxo', valor: '#6030ff' },
  { nome: 'Rosa', valor: '#d63384' },
  { nome: 'Laranja', valor: '#fd7e14' },
  { nome: 'Vermelho', valor: '#eb445a' },
  { nome: 'Turquesa', valor: '#17a2b8' },
  { nome: 'Grafite', valor: '#495057' },
];

export const ICONES_LISTA: readonly string[] = [
  'basket-outline',
  'cart-outline',
  'home-outline',
  'restaurant-outline',
  'fast-food-outline',
  'wine-outline',
  'gift-outline',
  'paw-outline',
  'construct-outline',
  'flower-outline',
  'calendar-outline',
  'sparkles-outline',
];
