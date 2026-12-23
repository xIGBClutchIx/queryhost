[**queryhost**](../README.md)

***

[queryhost](../README.md) / SatisfactoryData

# Interface: SatisfactoryData

Satisfactory-specific facts from its dedicated-server status APIs.

## Properties

### game?

> `readonly` `optional` **game?**: [`SatisfactoryGameState`](SatisfactoryGameState.md)

Game state from the token-authenticated `QueryServerState` call. Omitted without a token, in
summary mode, while loading, or when that source fails.

***

### health?

> `readonly` `optional` **health?**: `"healthy"` \| `"slow"`

Omitted in summary mode, while loading, or when the optional HTTPS source fails.

***

### modded

> `readonly` **modded**: `boolean`

***

### serverNetCl

> `readonly` **serverNetCl**: `number`

Dedicated server network changelist.

***

### state

> `readonly` **state**: [`SatisfactoryServerState`](../type-aliases/SatisfactoryServerState.md)
