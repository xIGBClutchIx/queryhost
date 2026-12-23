[**queryhost**](../README.md)

***

[queryhost](../README.md) / PalworldPlayer

# Interface: PalworldPlayer

One connected player from Palworld's REST `/players` endpoint.

## Properties

### buildingCount?

> `readonly` `optional` **buildingCount?**: `number`

Buildings the player owns.

***

### level?

> `readonly` `optional` **level?**: `number`

In-game level; omitted when the server does not report one.

***

### name

> `readonly` **name**: `string`

***

### pingMs?

> `readonly` `optional` **pingMs?**: `number`

Round-trip time the server measured to the player, in milliseconds.
