[**queryhost**](../README.md)

***

[queryhost](../README.md) / QueryAuthField

# Type Alias: QueryAuthField\<C\>

> **QueryAuthField**\<`C`\> = \[`C`\] *extends* \[[`RequiredAuthGameId`](RequiredAuthGameId.md)\] ? `object` : \[`C`\] *extends* \[`Exclude`\<[`GameId`](GameId.md), keyof [`GameAuthMap`](../interfaces/GameAuthMap.md)\>\] ? `object` : `object`

The `auth` field a query for the given canonical game IDs accepts.

## Type Parameters

### C

`C` *extends* [`GameId`](GameId.md)
