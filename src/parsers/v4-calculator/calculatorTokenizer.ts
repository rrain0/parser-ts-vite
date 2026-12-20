
export const tupleContext = {
  type: "TUPLE",
  sequence: [
    { type: "TUPLE_START" },
    { type: "TUPLE_CONTENT" },
    { type: "TUPLE_END" },
  ],
}


export const tupleStartContext = {
  type: "TUPLE_START",
  sequence: [
    { templates: ["("] },
  ],
}
export const tupleContentContext = {
  type: "TUPLE_CONTENT",
  select: [
    { type: "TUPLE_END", bubble: true },
    { type: "TUPLE_DIVIDER" },
    { type: "TUPLE_ITEM" },
  ],
}
export const tupleEndContext = {
  type: "TUPLE_END",
  sequence: [
    { templates: [")"] },
  ],
}


export const tupleItemContext = {
  type: "TUPLE_ITEM",
  sequence: [
    { type: "GENERIC_EXPRESSION" },
  ],
}
export const tupleDividerContext = {
  type: "TUPLE_DIVIDER",
  sequence: [
    { templates: [","] },
  ],
}
