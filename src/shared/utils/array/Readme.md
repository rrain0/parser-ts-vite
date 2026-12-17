
Array operations naming prototype

Template: `arr<Operation><Quantity><ItemOrFilter><SameOrNewArr><SameOrNewType>`

Examples: `arrReplaceOneTo`, `arrReplaceOneToif`, `arrReplaceOneItemTo`

`<Operation>` - `Replace/Map`, `Drop/Remove/Filter`, ...

`<Quantity>` - `One`, `All/Any/-`, `First`, `Last`, ...

`<ItemOrFilter>` - `Item`, `By/-` - `it`, `el => el === it` - use item equality or filter function

`<SameOrNewArr>` - `Same/-`, `To`, `ToIf/Toif` - change inplace or create new array or new array if there is actual changes

`<SameOrNewType>` - `-`, `T` - include new elem type as result arr type or consider it an error

??? Same array if no actual changes, new array if any change


