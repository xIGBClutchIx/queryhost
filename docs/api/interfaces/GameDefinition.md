[**queryhost**](../README.md)

***

[queryhost](../README.md) / GameDefinition

# Interface: GameDefinition\<G\>

Static metadata for one supported game profile.

## Type Parameters

### G

`G` *extends* [`GameId`](../type-aliases/GameId.md) = [`GameId`](../type-aliases/GameId.md)

## Properties

### alternateSteamAppIds?

> `readonly` `optional` **alternateSteamAppIds?**: readonly `number`[]

Other App IDs this game's servers are seen advertising, such as a public test branch. A named
query accepts them as the same game; `detect()` maps them to this game too.

***

### auth?

> `readonly` `optional` **auth?**: `"required"` \| `"optional"`

Whether the game's status interface takes credentials through the query input's `auth`:
`required` when it answers nothing without them, `optional` when they add sources. Omitted for
games queried without credentials. `detect()` never probes a game that requires them.

***

### capabilities

> `readonly` **capabilities**: `Readonly`\<`Record`\<[`GameCapability`](../type-aliases/GameCapability.md), [`SupportLevel`](../type-aliases/SupportLevel.md)\>\>

***

### defaultPort?

> `readonly` `optional` **defaultPort?**: `number`

Default game or service port; omitted when the profile cannot infer one.

***

### defaultQueryPort?

> `readonly` `optional` **defaultQueryPort?**: `number`

Conventional query port corresponding to `defaultPort` when the protocol uses a separate
destination. Custom game ports preserve the offset unless `queryPortStrategy` is `fixed`.

***

### id

> `readonly` **id**: `G`

***

### name

> `readonly` **name**: `string`

***

### protocol

> `readonly` **protocol**: [`GameProtocolMap`](GameProtocolMap.md)\[`G`\]

Protocol the profile queries. A game with no game-specific interpretation is queried through
its protocol's shared profile, so an A2S game can be added with only its definition.

***

### queryPortStrategy?

> `readonly` `optional` **queryPortStrategy?**: `"offset"` \| `"fixed"`

Whether a custom game port shifts the conventional query port or leaves it fixed.

***

### steamAppId?

> `readonly` `optional` **steamAppId?**: `number`

Steam App ID a server of this game advertises in A2S Info, which lets `detect()` tell games
apart that share a protocol and port. Omitted for games that are not identified on Steam.
