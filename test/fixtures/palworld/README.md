# Palworld REST fixtures

Synthetic bodies shaped after Pocketpair's REST API reference (`/v1/api/info`, `/v1/api/metrics`, `/v1/api/players`, docs version 1.1.0). No public server exposes its REST API, so no live capture was available. The player row keeps every documented field, including `ip`, `accountName`, `playerId`, `userId`, and coordinates, so tests can prove the profile drops them.
