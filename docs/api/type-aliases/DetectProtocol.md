[**queryhost**](../README.md)

***

[queryhost](../README.md) / DetectProtocol

# Type Alias: DetectProtocol

> **DetectProtocol** = `Exclude`\<[`GameProtocol`](GameProtocol.md), `"a2s-unreal"` \| `"palworld"`\>

Protocol a probe speaks. Unreal Engine A2S games answer the same A2S request, so `a2s-unreal`
is probed as `a2s`. Palworld's REST API answers nothing without credentials, so it is never probed.
