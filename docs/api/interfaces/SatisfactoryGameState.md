[**queryhost**](../README.md)

***

[queryhost](../README.md) / SatisfactoryGameState

# Interface: SatisfactoryGameState

Session facts from Satisfactory's authenticated `QueryServerState` function.

## Properties

### activeSchematic?

> `readonly` `optional` **activeSchematic?**: `string`

Schematic set as the active milestone; omitted when none is set.

***

### durationSeconds

> `readonly` **durationSeconds**: `number`

Seconds the current save has been loaded.

***

### gamePhase

> `readonly` **gamePhase**: `string`

Current game phase; `"None"` when no game is running.

***

### paused

> `readonly` **paused**: `boolean`

***

### running

> `readonly` **running**: `boolean`

***

### sessionName

> `readonly` **sessionName**: `string`

Name of the loaded session.

***

### techTier

> `readonly` **techTier**: `number`

Highest tech tier of the unlocked schematics.

***

### tickRate

> `readonly` **tickRate**: `number`

Server ticks per second.
