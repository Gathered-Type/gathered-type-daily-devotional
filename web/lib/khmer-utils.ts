export function containsKhmerCharacters(text: string): boolean {
  return /\p{Script=Khmer}/u.test(text)
}
