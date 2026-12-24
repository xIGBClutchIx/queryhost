# Changelog

QueryHost records user-visible package changes in this file.

## [Unreleased]

## [2.0.0] - 2026-12-24

2.0 makes named queries check which game answered, gives every A2S game one data shape, makes `rawData` opt-in, and adds credentialed queries (Palworld returns through its REST API, and Satisfactory takes an optional API token). It also adds Hell Let Loose, Mordhau, Insurgency, and Day of Infamy.

### Migrating from 1.x

- **Handle the new error codes.** `QueryErrorCode` gains `WRONG_GAME`, `AUTH_REQUIRED`, and `AUTH_FAILED`. Add them to any exhaustive `switch` or `Record<QueryErrorCode, …>`. A named A2S query that reached a different game now fails with `WRONG_GAME` instead of succeeding; `error.actualGame` names the game the server advertises when it is registered. Query that game, or use `game: "a2s"` to skip the check.
- **Pass `raw: true` where you read `rawData`.** Successful results omit `rawData` unless the input sets `raw: true` (or the CLI gets `--raw`).
- **Replace per-game A2S player types with `SteamA2sPlayer`.** `A2sPlayer`, `RustPlayer`, `ProjectZomboidPlayer`, `SevenDaysToDiePlayer`, `DontStarveTogetherPlayer`, and `ValheimPlayer` are gone; the fields are unchanged.
- **Check A2S data fields you depend on.** Rust, Project Zomboid, 7 Days to Die, DayZ, Valheim, and Don't Starve Together data now extends `SteamA2sData`, so those games gain the shared Info fields. Don't Starve Together no longer has `protocol` or `steamGameId`. `appId` on Generic A2S and Don't Starve Together is the full App ID when the server sends the 64-bit game ID, not the 16-bit field.
- **Cover the new games and sources.** `GameId` gains `palworld`, `hell-let-loose`, `mordhau`, `insurgency`, and `day-of-infamy`, and `QuerySourceName` gains `palworld-info`, `palworld-metrics`, `palworld-players`, and `satisfactory-state`. Exhaustive maps over either need the new entries.
- **Palworld needs its admin password.** `query({ game: "palworld", host, auth: { password } })`. Without `auth` it fails with `AUTH_REQUIRED` before any network work, and `auth` on a game that takes none is `INVALID_INPUT`. Never echo the input you pass to `query()` or `queryMany()` back to an untrusted caller, because it holds the credential.

### Changed

- **Breaking:** a named A2S query fails with the new `WRONG_GAME` error code when the server advertises a different Steam App ID than the game's registry `steamAppId`, instead of returning the other game's data under the requested type. The comparison uses the full App ID when Info carries the 64-bit game ID and the low 16 bits otherwise; App ID 0, a zero 64-bit game ID, the 16-bit placeholder 65534, and the generic `a2s` profile are never checked. Player and Rules are not queried after a mismatch. `QueryError` gains `actualGame`, the registered game the server advertises when exactly one matches, and `QUERY_ERROR_GUIDANCE` gains a `WRONG_GAME` entry.

- **Breaking:** every A2S game's data now extends `SteamA2sData`. Rust, Project Zomboid, 7 Days to Die, DayZ, Valheim and Don't Starve Together gain the shared Info fields (`game`, `folder`, `bots`, `serverType`, `environment`, `vac`, `appId`, `gamePort`, `serverSteamId`, `tags`, `sourceTv`) where the server sends them. Don't Starve Together drops `protocol` and `steamGameId`. `appId` on Generic A2S and Don't Starve Together is now the full App ID from the 64-bit game ID when present, instead of the truncated 16-bit field; Generic A2S keeps `protocol` and `steamGameId`.

- **Breaking:** `rawData` is opt-in. Successful results include it only when the query input sets the new `raw: true`; without it, `rawData` is omitted. Its contents are diagnostic and not covered by semantic versioning. The CLI gains `--raw`.

### Removed

- **Breaking:** `A2sPlayer`, `RustPlayer`, `ProjectZomboidPlayer`, `SevenDaysToDiePlayer`, `DontStarveTogetherPlayer` and `ValheimPlayer`. Every A2S player row is a `SteamA2sPlayer`, which has the same fields.

### Added

- Password-protected queries. `QueryInput` gains `auth`, typed per game by the new `GameAuthMap` (with `PasswordAuth` and `RequiredAuthGameId`), and `GameDefinition` gains `auth: "required" | "optional"`. Credentials go only to the validated destination for fixed read-only requests and never appear in results, errors, or warnings. New error codes: `AUTH_REQUIRED` (credentials missing, returned before any network work) and `AUTH_FAILED` (the server rejected them). `auth` on a game that takes none is `INVALID_INPUT`. The CLI reads a password from `QUERYHOST_PASSWORD`.
- Palworld (`palworld`, `PalworldData`, `PalworldPlayer`) is back, through Pocketpair's REST API with the server's admin password on TCP 8212: `/v1/api/info` is required, and `/v1/api/metrics` and `/v1/api/players` are optional sources (`palworld-info`, `palworld-metrics`, `palworld-players`). Player IPs, account IDs, and positions are never returned. `detect()` does not probe it.
- Satisfactory takes an optional API token as `auth: { token }` (`TokenAuth`). In full mode it adds the `satisfactory-state` source, `QueryServerState`, which fills `server.players` and `data.game` (`SatisfactoryGameState`: session name, tech tier, active milestone, game phase, running and paused flags, save duration, tick rate). A rejected token fails with `AUTH_FAILED`. The CLI reads it from `QUERYHOST_TOKEN`.
- Hell Let Loose (`hell-let-loose`, aliases `hll` and `hellletloose`; game port 7777, query 7778), Mordhau (`mordhau`; 7777 with fixed query port 27015), Insurgency (`insurgency`, alias `insurgency2014`; 27015), and Day of Infamy (`day-of-infamy`, aliases `doi` and `dayofinfamy`; 27015) as Steam A2S games, with `HellLetLooseData`, `MordhauData`, `InsurgencyData`, and `DayOfInfamyData`.
- `GameDefinition.alternateSteamAppIds`: other App IDs a game's servers advertise, accepted by named queries and `detect()`. DayZ lists DayZ Experimental (1024020) and Counter-Strike 2 lists the CS:GO legacy build (4465480).

### Fixed

- DayZ Rules on servers running a DLC map such as Sakhal no longer fail as `MALFORMED_RESPONSE`: the decoder now skips the 32-bit hash that follows each set bit of the DLC mask, and reads only the low nibble of a mod's Workshop ID length byte.

## [1.13.0] - 2026-12-22

### Removed

- **Breaking:** Palworld (`palworld`, `PalworldData`, `PalworldPlayer`). Current Palworld servers no longer register with Steam or answer A2S, and Pocketpair's only status interface is an authenticated REST API. See "Palworld support boundary" in `docs/Internals.md`.

### Fixed

- Minecraft: Java Edition MOTDs containing 1.21.9+ object components (sprites such as `{"atlas":"minecraft:items","sprite":"..."}` and player heads) or unresolved `score` and `nbt` components no longer fail the status source; those components render as their `fallback` text, or nothing. Affected servers previously lost their favicon and player sample and fell back to the legacy ping.
- A2S strings that are not valid UTF-8, such as Windows-1251 hostnames and player names on Russian Source servers, decode as Latin-1 instead of failing Info, Player, or Rules as `MALFORMED_RESPONSE`.
- Unturned reports its Rules `GameVersion` as `server.version` instead of the fixed `1.0.0.0` from A2S Info.
- Starbound queries no longer fail as `MALFORMED_RESPONSE`: A2S Info server type and environment letters are matched case-insensitively, since Starbound sends `D` and `W`.
- Servers that tie an A2S challenge to the client's source port (seen on Counter-Strike: Source and Conan Exiles servers) are answered: a second challenge is echoed once more on the socket it was issued to instead of failing.
- An A2S Player list containing a negative duration (SourceTV reports -1) no longer fails; that player's `durationSeconds` is omitted.
- Enshrouded's registry `steamAppId` is 1203620, the App ID its servers advertise, so `detect()` identifies Enshrouded servers.

### Changed

- `durationSeconds` is optional on every A2S-derived player type.
- Enshrouded and Sons of the Forest report Rules as `unsupported` without querying it; their servers answer the Rules challenge but never send Rules.

## [1.12.0] - 2026-10-31

### Added

- `resolveQueryPort(game, { port?, queryPort? })` and the `QueryPortInput` type from the package root and `queryhost/registry`, returning the port `query()` contacts, or `undefined` when the input cannot produce a valid port.
- CLI `--compact` for single-line JSON and `--list-games` to print every game ID, name, and alias.

### Changed

- The `players` capability now means a player list can be returned; player counts belong to `summary`. Minecraft: Java Edition is now `conditional` (the list comes from the optional Query source), and Minecraft: Bedrock Edition and Vintage Story are now `unsupported`.
- `GAME_REGISTRY`, its entries, `GAME_IDS`, and the `listGames()` array are deeply frozen.
- Hosts in non-canonical numeric forms (`127.1`, `0x7f.1`, `1.2.3`, `8.8.2056`), hosts containing `%`, and bracketed non-IPv6 hosts now fail with `INVALID_INPUT` instead of being rewritten to an IP address.
- A Minecraft Java SRV lookup that fails (rather than finding no records) still falls back to port 25565, but now reports `minecraft-srv` as `failed` with warnings and marks the result partial. More than four SRV records fails with `DNS_FAILED` instead of `TARGET_BLOCKED`.
- `detect()` gives each probe a fair share of the timeout, so later protocols such as Project Reclaimer and the second Steam query port are still tried when earlier hosts stay silent. Cancelling during the final query now returns a `DetectFailure` with `ABORTED`.
- `queryMany()` yields an `ABORTED` entry for every input that had not started when the batch was cancelled, instead of dropping it.
- Minecraft: Bedrock Edition RakNet results report the level name as `server.map`, matching NetherNet.
- The CLI reports usage errors with exit code 2 and usage on stderr before querying, accepts `--query-port` for `a2s`, and exits with 130 when interrupted.
- The package no longer ships source maps or maintainer documents, cutting the unpacked size by about 40%.

### Fixed

- A2S Player responses where every player has the same index (common on Source servers) are accepted instead of failing as malformed.
- Server and player names that the game truncated mid-character no longer fail the query; only the incomplete trailing character is dropped.
- Minecraft Java favicons containing line breaks are accepted. A malformed favicon is omitted and an unknown MOTD color renders unstyled, instead of failing the status source. Later MOTD array items inherit the first item's style.
- Minecraft Query strings are decoded as UTF-8, falling back to Latin-1.
- Minecraft Bedrock pongs with a negative server ID and names with escaped semicolons are accepted.
- A2S Info from The Ship decodes correctly.
- Minecraft Query stays on the address that answered SLP instead of merging data from another server behind the same name.
- Team Fortress 2 omits inferred settings when its tags may have been truncated at Steam's limit instead of reporting defaults.
- Responses delivered in many small TCP segments or QUIC frames no longer cause repeated full-buffer copies.
- HTTP requests use a fixed 16 KiB header limit regardless of Node.js flags.

## [1.11.0] - 2026-10-29

### Added

- `QUERY_ERROR_GUIDANCE`, `DETECT_ERROR_GUIDANCE`, and `QUERY_WARNING_GUIDANCE` from the package root and `queryhost/registry`, giving every error and warning code a deeply frozen `CodeGuidance` entry with its `meaning` and typical `response`. Detection codes shared with query failures reuse the same entries. Consumers can render code tables without hand-keeping text that breaks when a release adds a code.
- The `CodeGuidance` type.

## [1.10.0] - 2026-10-29

### Added

- Runtime result vocabulary from the package root and `queryhost/registry`: `GAME_PROTOCOLS`, `GAME_CAPABILITIES`, `SUPPORT_LEVELS`, `QUERY_SOURCE_NAMES`, `QUERY_SOURCE_STATUSES`, `QUERY_ERROR_CODES`, `QUERY_WARNING_CODES`, and `DETECT_ERROR_CODES`, each a frozen tuple of every member of its union in declaration order. Consumers can build schemas and exhaustive tables from them instead of keeping copies that break when a release adds a member.
- `QUERY_SOURCE_LABELS`, a short display label for each query source, such as `Front page` for `eco-frontpage`.

### Changed

- `GameProtocol`, `GameCapability`, `SupportLevel`, `QuerySourceName`, `QuerySourceStatus`, `QueryErrorCode`, `QueryWarningCode`, and `DetectErrorCode` are now derived from those tuples. Their members are unchanged.

## [1.9.0] - 2026-10-29

### Added

- Project Reclaimer (Halo 3) queries as `project-reclaimer` (alias `reclaimer`), over the server-browser status exchange on the dedicated server's UDP game port (49176 by default). Results include the server name, map, version, password state, and player counts, plus the host name, game type, game and map variants, readiness, VPN blocking, ping limit, connected player names, listed mods with their maps and sizes, and Halo 3: ODST settings, as `ProjectReclaimerData`, `ProjectReclaimerMod`, `ProjectReclaimerModMap`, and `ProjectReclaimerOdst`.
- `project-reclaimer` in the `GameProtocol` union and a `project-reclaimer-status` query source.
- A bounded QUIC v1 client transport with a TLS 1.3 handshake built on `node:crypto`, adding no dependency, for game protocols that answer over QUIC.

### Changed

- `detect()` now probes at most 9 protocol and port pairs by default (`maxProbes`, still up to 16), up from 8, so the default budget still reaches the shared Steam query ports after every protocol family's own pair.

## [1.8.0] - 2026-10-16

### Added

- NetherNet HTTP status support for `minecraft-bedrock`, tried before RakNet in summary, full, and auto detection. Queries fall back to RakNet on the same endpoint when NetherNet is unavailable.
- `data.transport` identifies the responding Bedrock transport; NetherNet also reports its numeric `gameType`. Capability-only responses leave unavailable metadata omitted.

## [1.7.0] - 2026-10-10

### Added

- `queryMany(inputs, options)`, which queries many servers with bounded concurrency (8 by default, at most 64) and yields `{ index, input, result }` entries as each settles. A failed target is a failure entry, never a rejected batch, and a batch `signal` stops starting new inputs and cancels those in flight. Breaking out of the loop early cancels outstanding queries and waits for their cleanup.
- A Minecraft Java legacy ping fallback for pre-1.7 servers (Beta 1.8 through 1.6). When a server closes or rejects the modern status handshake, the query retries once with the `FE 01` ping and reports it as the new `minecraft-legacy-ping` source; SLP timeouts do not fall back. Legacy results have no favicon, and Beta 1.8 through 1.3 servers report no version or protocol, so those fields are omitted.
- `detect({ host, port? })`, which identifies the game a server runs without the caller naming it, then returns that game's typed query result. It probes the protocol and port pairs the registry's conventions allow, at most 8 by default (`maxProbes`, up to 16) and four at a time within one `timeoutMs` deadline, resolves the host once, and cancels the remaining probes as soon as one answers. A2S games are told apart by their advertised Steam App ID, Cfx servers by `gamename`, and the result says which `evidence` decided it and lists every planned probe and its outcome. The CLI runs it as `queryhost auto <host> [port]`.
- `steamAppId` on registry definitions of named A2S games.
- `steamGameId` on generic A2S data, the full 64-bit Steam game ID when the server advertises it, since the 16-bit `appId` truncates larger App IDs.
- An `onSource` callback on `QueryInput` that reports each source as it starts and completes, with the exported `QuerySourceEvent` type. The completed reports match the result's `sources`, nothing is reported after the query resolves, and a callback that throws cannot change the result.
- A `crossplay` hint on Minecraft Java and Bedrock data, with the exported `MinecraftCrossplayHint` type, when a server advertises a Geyser bridge for players of the other edition: a Geyser or Floodgate plugin in Java Query's plugin list, or Geyser's default sub-MOTD in a Bedrock pong. It costs no extra requests, and its absence does not mean the server is single-edition.

## [1.6.0] - 2026-10-09

### Added

- Eco queries over the dedicated server's unauthenticated web `/frontpage` status page (web port 3001, game port `+1`), with the server name stripped of Unity rich-text tags, online player names, total and active player counts, and world facts such as the meteor countdown, laws, animals, and plants. The name and description as served stay under `rawData`.
- `eco` in the `GameProtocol` union and an `eco-frontpage` query source.
- VEIN (game port 7777, query `+1`) and Avorion (game port 27000, fixed Steam query port 27020) through Steam A2S.

## [1.5.1] - 2026-10-08

### Fixed

- Send FiveM, RedM, and Satisfactory HTTP queries through a dedicated built-in agent, so a host application's global or proxy HTTP agent can no longer carry the connection away from the validated, pinned address.

### Changed

- Load the HTTP stacks and the bzip2 decoder only when a query needs them, cutting the package-root import time by more than half.

## [1.5.0] - 2026-10-08

### Added

- A `protocol` field on every `GAME_REGISTRY` definition naming the game's query protocol family (`a2s`, `a2s-unreal`, `minecraft-java`, `minecraft-bedrock`, `cfx`, `satisfactory`, or `vintage-story`), with the exported `GameProtocol` type and a `GameProtocolMap` that types each game's protocol literally.
- Arma Reforger, Starbound, Space Engineers, HumanitZ, and V Rising queries through Steam A2S, with each game's query-port rule, an explicit unsupported Player source for Arma Reforger, and Unreal Engine session data for HumanitZ. Each server must enable queries with a setting; the README names it.

## [1.4.2] - 2026-10-08

### Fixed

- Accept hostnames with more than four DNS answers instead of reporting `TARGET_BLOCKED`. Up to 64 answers are validated, any unsafe answer still rejects the whole set, and four are pinned, alternating address families when both are present.
- Report one round trip in `server.queryRttMs` and A2S source `rttMs` when a server requires a challenge, instead of the sum of the challenge and data exchanges.

### Changed

- Start the next validated address 250 ms after the previous one, or as soon as it fails, for required A2S, Minecraft, Satisfactory, and Vintage Story sources. A silent first address no longer costs its full 2 s budget, and later addresses now get tried within the default deadline.

## [1.4.1] - 2026-10-06

### Fixed

- Return an `INVALID_INPUT` failure instead of throwing when JavaScript callers pass an unregistered game ID, an inherited key such as `"__proto__"`, a non-object input, a non-string host, or a signal that is not an `AbortSignal`.
- Fail a UDP query to a closed port as `CONNECTION_FAILED` in about one round trip instead of waiting out the timeout, by connecting each UDP socket to its pinned peer.

### Changed

- Reduce per-query CPU by about 30% by reusing one abort reason when execution scopes end.

## [1.4.0] - 2026-10-06

### Added

- A browser-safe `queryhost/registry` entry point with the game registry, alias helpers, and their types, so client bundles can share the game list without the Node.js query runtime.

## [1.3.0] - 2026-09-30

### Added

- Counter-Strike 2, Counter-Strike: Source, Team Fortress 2, Left 4 Dead, Left 4 Dead 2, and Garry's Mod queries through a shared Source-engine A2S profile on the game port, with typed server, SourceTV, tag, and Player data plus unchanged Rules output.
- ARK: Survival Evolved, Conan Exiles, Killing Floor 2, Day of Dragons, Soulmask, Sons of the Forest, Icarus, and Abiotic Factor queries through their fixed Steam query ports, with the same typed A2S data, Soulmask's real build version, and an explicit unsupported Player source for Conan Exiles.
- Arma 3, American Truck Simulator, Euro Truck Simulator 2, The Forest, Unturned, Enshrouded, and Insurgency: Sandstorm queries through Steam A2S, with each game's documented query-port rule, plus Arma 3's decoded difficulty, DLC, Creator DLC, mods, and signatures from its binary Rules pages and its typed server-browser keyword fields.
- Team Fortress 2 game modes and friendly fire, random crits, Highlander, and Medieval settings from its automatic tags.
- Garry's Mod gamemode, gamemode Workshop ID, category, location, and build from its space-separated keywords.
- Unreal Engine 4 build ID, open public slots, and session flags for ARK, Conan Exiles, Day of Dragons, Soulmask, Icarus, Abiotic Factor, and Insurgency: Sandstorm, plus Conan's full server name and Abiotic Factor's join code and lock.
- ARK: Survival Evolved session Rules, Workshop mods, and its real build from the server name suffix.
- Insurgency: Sandstorm game mode, coop, lighting, ranked status, mutators, and mod IDs from its Rules.
- Killing Floor 2 game mode, difficulty, wave progress, and match state from its Rules.
- Unturned server-browser flags, full description, Workshop IDs, links, changed gameplay config, and RocketMod plugins from its keywords and chunked Rules.
- Game description, advertised game port, server Steam ID, and the full App ID from the 64-bit game ID in the data of every game above.

## [1.2.1] - 2026-09-15

### Fixed

- Preserve the HTTP transport error when a Satisfactory HTTPS health check is cancelled or reaches the global deadline.

## [1.2.0] - 2026-09-15

### Added

- RedM queries through the shared Cfx FXServer HTTP endpoints, with typed server data, player lists, and game-specific source provenance.
- Palworld dedicated-server queries through Steam A2S, with typed server and Player data plus unchanged Rules output.
- Satisfactory dedicated-server queries using the authentication-free lightweight UDP state and optional HTTPS health APIs.
- Direct Vintage Story server queries with stock-server liveness detection and typed richer status data when the server provides it.
- DayZ dedicated-server queries with typed Info and Rules data, an explicit unsupported Player source, and separate game/query-port defaults.
- Don't Starve Together shard queries through the independently configured Steam A2S port, with typed Info and Player data plus unchanged Rules output.
- Valheim dedicated-server queries for the direct Steam backend, with default game/query ports, typed network and Player data, and explicit unsupported provenance for Rules.

## [1.1.0] - 2026-09-12

### Added

- Generic Source and GoldSource A2S queries with explicit query-port input, typed Info and Player data, and unchanged Rules output.

## [1.0.0] - 2026-09-02

### Added

- Typed game-server queries for Rust, Project Zomboid, 7 Days to Die, Minecraft Java, Minecraft Bedrock, and FiveM.
- Bounded UDP, TCP, and fixed-path HTTP transports with validated and pinned destinations.
- Source provenance, stable failures, partial-result warnings, and game-specific TypeScript data.
- A command-line query tool for local and real-server testing.

### Security

- Public-address enforcement, DNS and SRV answer validation, global deadlines, operation budgets, byte and collection limits, and deterministic transport cleanup.

[2.0.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v2.0.0
[1.13.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.13.0
[1.12.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.12.0
[1.11.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.11.0
[1.10.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.10.0
[1.9.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.9.0
[1.8.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.8.0
[1.7.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.7.0
[1.6.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.6.0
[1.5.1]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.5.1
[1.5.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.5.0
[1.4.2]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.4.2
[1.4.1]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.4.1
[1.4.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.4.0
[1.3.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.3.0
[1.2.1]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.2.1
[1.2.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.2.0
[1.1.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.1.0
[1.0.0]: https://github.com/xIGBClutchIx/queryhost/releases/tag/v1.0.0
