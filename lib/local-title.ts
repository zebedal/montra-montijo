/** Junta "no Montijo" a um nome, exceto quando o nome já refere o Montijo. */
export function getLocalTitle(name: string): string {
  const cleanName = name.replace(/\s+/g, " ").trim();

  return /(?<!\p{L})montijo(?!\p{L})/iu.test(cleanName)
    ? cleanName
    : `${cleanName} no Montijo`;
}
