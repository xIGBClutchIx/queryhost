[**queryhost**](../README.md)

***

[queryhost](../README.md) / DayZData

# Interface: DayZData

DayZ-specific data collected from its Steam A2S endpoint.

## Extends

- [`SteamA2sData`](SteamA2sData.md)

## Properties

### allowedBuild?

> `readonly` `optional` **allowedBuild?**: `number`

***

### appId?

> `readonly` `optional` **appId?**: `number`

Steam App ID for modern Source-style Info responses. It comes from the 64-bit game ID when
the server sends one, because the base Info field is 16 bits and truncates larger IDs.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`appId`](SteamA2sData.md#appid)

***

### bots

> `readonly` **bots**: `number`

Bots A2S Info reports; they are also counted in `server.players.online`.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`bots`](SteamA2sData.md#bots)

***

### clientPort?

> `readonly` `optional` **clientPort?**: `number`

Game connection port advertised by the server; never followed as a query destination.

***

### dedicated?

> `readonly` `optional` **dedicated?**: `boolean`

***

### description?

> `readonly` `optional` **description?**: `string`

***

### environment

> `readonly` **environment**: `"linux"` \| `"windows"` \| `"macos"`

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`environment`](SteamA2sData.md#environment)

***

### folder

> `readonly` **folder**: `string`

Game content directory, such as `tf` or `garrysmod`, which also identifies Source mods.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`folder`](SteamA2sData.md#folder)

***

### game

> `readonly` **game**: `string`

Game description advertised by the server, such as a mode, mission, or product name.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`game`](SteamA2sData.md#game)

***

### gamePort?

> `readonly` `optional` **gamePort?**: `number`

Game port the server advertises, which may differ from the queried Steam port.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`gamePort`](SteamA2sData.md#gameport)

***

### island?

> `readonly` `optional` **island?**: `string`

Terrain identifier advertised by DayZ's optional Rules response.

***

### language?

> `readonly` `optional` **language?**: `number`

Raw numeric language flags reported by DayZ.

***

### mods?

> `readonly` `optional` **mods?**: readonly [`DayZMod`](DayZMod.md)[]

Omitted when Rules metadata is unavailable; empty means the server confirmed no mods.

***

### platform?

> `readonly` `optional` **platform?**: `"linux"` \| `"windows"`

Operating-system identifier advertised by DayZ's optional Rules response.

***

### players?

> `readonly` `optional` **players?**: readonly [`SteamA2sPlayer`](SteamA2sPlayer.md)[]

Omitted when Player is skipped or unavailable; empty means the server confirmed no players.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`players`](SteamA2sData.md#players)

***

### requiredBuild?

> `readonly` `optional` **requiredBuild?**: `number`

***

### requiredVersion?

> `readonly` `optional` **requiredVersion?**: `number`

***

### rulesProtocol?

> `readonly` `optional` **rulesProtocol?**: `number`

Server-browser metadata format version, when paged metadata is available.

***

### serverSteamId?

> `readonly` `optional` **serverSteamId?**: `string`

Server's 64-bit Steam ID as decimal text, when advertised.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`serverSteamId`](SteamA2sData.md#serversteamid)

***

### serverType

> `readonly` **serverType**: `"dedicated"` \| `"listen"` \| `"proxy"`

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`serverType`](SteamA2sData.md#servertype)

***

### signatures?

> `readonly` `optional` **signatures?**: readonly `string`[]

Omitted when Rules metadata is unavailable; empty means the server confirmed no keys.

***

### sourceTv?

> `readonly` `optional` **sourceTv?**: [`SourceTvEndpoint`](SourceTvEndpoint.md)

SourceTV relay advertised by the server; never followed as a query destination.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`sourceTv`](SteamA2sData.md#sourcetv)

***

### tags?

> `readonly` `optional` **tags?**: readonly `string`[]

Comma-delimited A2S Info keywords split in server order, when present.

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`tags`](SteamA2sData.md#tags)

***

### timeLeft?

> `readonly` `optional` **timeLeft?**: `number`

Raw numeric `timeLeft` value reported by DayZ.

***

### vac

> `readonly` **vac**: `boolean`

#### Inherited from

[`SteamA2sData`](SteamA2sData.md).[`vac`](SteamA2sData.md#vac)
