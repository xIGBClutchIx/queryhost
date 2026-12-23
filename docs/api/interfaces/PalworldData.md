[**queryhost**](../README.md)

***

[queryhost](../README.md) / PalworldData

# Interface: PalworldData

Palworld facts from the dedicated server's REST API. Player IP addresses, platform account IDs,
and map positions are never included.

## Properties

### baseCamps?

> `readonly` `optional` **baseCamps?**: `number`

Base camps in the world.

***

### days?

> `readonly` `optional` **days?**: `number`

In-game days elapsed in the world.

***

### description?

> `readonly` `optional` **description?**: `string`

***

### frameTimeMs?

> `readonly` `optional` **frameTimeMs?**: `number`

Server frame time in milliseconds.

***

### players?

> `readonly` `optional` **players?**: readonly [`PalworldPlayer`](PalworldPlayer.md)[]

Omitted when Players is skipped or unavailable; empty means the server confirmed none.

***

### serverFps?

> `readonly` `optional` **serverFps?**: `number`

Server frames per second; omitted when Metrics is skipped or unavailable.

***

### uptimeSeconds?

> `readonly` `optional` **uptimeSeconds?**: `number`

***

### worldGuid?

> `readonly` `optional` **worldGuid?**: `string`

Identifier of the loaded world.
