[**queryhost**](../README.md)

***

[queryhost](../README.md) / GameAuthMap

# Interface: GameAuthMap

Credentials each credentialed game accepts through `auth`. They are sent only to the validated
query destination for that query's fixed, read-only status requests, and never appear in a
result, error, or warning.

## Properties

### palworld

> `readonly` **palworld**: [`PasswordAuth`](PasswordAuth.md)

***

### satisfactory

> `readonly` **satisfactory**: [`TokenAuth`](TokenAuth.md)
