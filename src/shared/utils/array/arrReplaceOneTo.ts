


export function arrReplaceOneTo<T>(
  arr: T[],
  filter: ArrFilter<T>,
  replacement: T
): T[] {
  const newArr = [...arr]
  const len = newArr.length
  for (let i = 0; i < len; i++) {
    if (filter(newArr[i], i, newArr)) {
      newArr[i] = replacement
      return newArr
    }
  }
  return newArr
}


export type ArrFilter<T> = (el: T, i: number, arr: T[]) => boolean
