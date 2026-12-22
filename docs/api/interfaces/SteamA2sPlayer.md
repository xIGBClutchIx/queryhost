[**queryhost**](../README.md)

***

[queryhost](../README.md) / SteamA2sPlayer

# Interface: SteamA2sPlayer

One player reported by a Steam game server's optional A2S Player source.

## Properties

### durationSeconds?

> `readonly` `optional` **durationSeconds?**: `number`

Seconds connected; omitted when the server reports a negative time, as SourceTV does.

***

### index

> `readonly` **index**: `number`

***

### name

> `readonly` **name**: `string`

Some games, such as Counter-Strike 2, commonly leave names empty for privacy.

***

### score

> `readonly` **score**: `number`
