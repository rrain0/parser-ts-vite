


export type Equalitier<A, B = A> = (a: A, b: B) => boolean



export function eq3(a: any, b: any) {
  return a === b
}

export function eqJson(a: any, b: any) {
  return JSON.stringify(a) === JSON.stringify(b)
}
