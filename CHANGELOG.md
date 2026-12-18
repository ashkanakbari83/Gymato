# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- **Home (desktop)**: the launcher now uses the full width. The four main services get bigger icons, and the "My tools" and "Moves by type" tiles became cards (icon beside label) on the same four columns, so every edge lines up. Phones are unchanged.

## [1.0.1] - 2026-12-17

### Fixed
- **Access**: Existing buyers of paid general programs now retain access when a trainer unpublishes the program (`hasGeneralAccess`), and `chatState` safely handles missing request records.
- **Catalog & Coaching Validation**: Rejected blank `price` values (`''`) and fractional `daysPerWeek`/`durationWeeks` in `validateGeneralProgram`; validated `level`, `goals`, and text length bounds; prevented `saveCustomProgram` from crashing when saving a draft with omitted `exercises`; added null-safety in `rejectRequest` and `sendMessage`; and prevented non-object/empty/boolean coercion in `updateSettings`.
- **Payments & Gateway Security**: Rejected relative, protocol-relative, and empty `redirectUrl` values in `httpGateway` (`isHttps`); froze general-program price and blocked deletion while a buyer is at the gateway; froze `renewalPrice` alongside initial price/duration while a coaching payment is in progress; enforced `gatewayRef` verification on `already_paid` replays; and blocked duplicate activation of already-owned general purchases.
- **Storage & Backups**: Validated array shapes and non-empty `users` in `needsSeed`/`loadState` and `useBackup.importData`; defaulted all core collections in `withDefaults` and clamped invalid `commissionRate` settings; included live `activeWorkout` in JSON exports; and delayed `URL.revokeObjectURL` cleanup during export.
- **Notifications & i18n**: Fixed ISO-8601 `createdAt` timestamp sorting in `pickNewNotifications`, and added missing translations for `error.not_trainer`, `error.no_province`, and `error.already_active`.

## [1.0.0] - 2026-12-17

### Added
- Initial local-first release of Jimato / Gymato fitness marketplace, workout player, nutrition log, trainer analytics, admin panel, and PWA shell.
