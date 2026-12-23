[**queryhost**](../README.md)

***

[queryhost](../README.md) / QueryError

# Interface: QueryError

Stable public failure information; implementation exceptions are never exposed here.

## Properties

### actualGame?

> `readonly` `optional` **actualGame?**: keyof GameDataMap

With `WRONG_GAME`, the registered game whose Steam App ID the server advertised, when exactly
one matches. Omitted when the advertised game is not registered or is ambiguous.

***

### code

> `readonly` **code**: `"ABORTED"` \| `"AUTH_FAILED"` \| `"AUTH_REQUIRED"` \| `"CONNECTION_FAILED"` \| `"DNS_FAILED"` \| `"INTERNAL_ERROR"` \| `"INVALID_INPUT"` \| `"MALFORMED_RESPONSE"` \| `"RESPONSE_TOO_LARGE"` \| `"TARGET_BLOCKED"` \| `"TIMEOUT"` \| `"WRONG_GAME"`

***

### message

> `readonly` **message**: `string`

***

### source?

> `readonly` `optional` **source?**: `"a2s-info"` \| `"a2s-player"` \| `"a2s-rules"` \| `"minecraft-srv"` \| `"minecraft-slp"` \| `"minecraft-legacy-ping"` \| `"minecraft-query"` \| `"minecraft-bedrock-raknet"` \| `"minecraft-bedrock-nethernet"` \| `"fivem-info"` \| `"fivem-dynamic"` \| `"fivem-players"` \| `"redm-info"` \| `"redm-dynamic"` \| `"redm-players"` \| `"satisfactory-lightweight"` \| `"satisfactory-health"` \| `"satisfactory-state"` \| `"vintage-story-query"` \| `"eco-frontpage"` \| `"project-reclaimer-status"` \| `"palworld-info"` \| `"palworld-metrics"` \| `"palworld-players"`
