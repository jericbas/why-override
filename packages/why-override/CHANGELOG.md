# Changelog

## [1.4.0](https://github.com/jericbas/why-override/compare/v1.3.1...v1.4.0) (2026-12-30)


### Features

* **cli:** add configurable reviewDays/expiresAt, --json/--markdown output, init, and doctor --check ([#70](https://github.com/jericbas/why-override/issues/70)) ([d6023a4](https://github.com/jericbas/why-override/commit/d6023a45378c46a1355fd2af800ea3c37f6d35d6))
* **pkg:** add CommonJS entry point and TypeScript declarations ([#67](https://github.com/jericbas/why-override/issues/67)) ([64ca879](https://github.com/jericbas/why-override/commit/64ca87979ece8b05412450f0b2127d481925feea))
* **prompt:** default timeout to 20s and support custom question ([#68](https://github.com/jericbas/why-override/issues/68)) ([5e7f00e](https://github.com/jericbas/why-override/commit/5e7f00ede4ac7142b0b2fa87d08110ab2ab8e50d))


### Bug Fixes

* **cli:** handle early flags, table range targets, and selector/color edge cases ([#71](https://github.com/jericbas/why-override/issues/71)) ([02b4650](https://github.com/jericbas/why-override/commit/02b4650a11b42284fb16f98e2bc7ca1d53064a00))
* **doctor:** handle dot selectors, zero-major ranges, and multi-pm dependents ([#66](https://github.com/jericbas/why-override/issues/66)) ([f0f4b06](https://github.com/jericbas/why-override/commit/f0f4b060fe6b2767c18d0c0858c03f25b8cea997))
* **store:** guard refresh writes and parse jsonc reason stores ([#69](https://github.com/jericbas/why-override/issues/69)) ([7be5b27](https://github.com/jericbas/why-override/commit/7be5b276dd9831a7ddd0250dbdd401bc616bf4ad))

## [1.3.1](https://github.com/jericbas/why-override/compare/v1.3.0...v1.3.1) (2026-10-22)


### Bug Fixes

* **security:** trigger patch release for supply chain and provenance updates ([518f24f](https://github.com/jericbas/why-override/commit/518f24ff04a52faa30cbe6386913dc99b445d6b0))
* **security:** trigger patch release for supply chain and provenance updates ([77af05e](https://github.com/jericbas/why-override/commit/77af05e083c547704f8221b8cb2bad7a3d70664e))

## [1.3.0](https://github.com/jericbas/why-override/compare/v1.2.0...v1.3.0) (2026-10-22)


### Features

* **cli:** add check, prune, doctor commands and multi-pm support ([cf8bbb0](https://github.com/jericbas/why-override/commit/cf8bbb06975bcb0924ca21dab570102ce58b0b9e))
* **cli:** add check, prune, doctor commands and multi-pm support ([8cbe189](https://github.com/jericbas/why-override/commit/8cbe189eadbcb19e3079b7b1c3ecca1c1b816034))

## [1.2.0](https://github.com/jericbas/why-override/compare/v1.1.0...v1.2.0) (2026-10-22)


### Features

* **cli:** switch to standard .override-reasons.json and zero dependencies ([f1b71a2](https://github.com/jericbas/why-override/commit/f1b71a2a3456005af113f003281918fd7582e165))
* **cli:** switch to standard .override-reasons.json and zero dependencies ([61fb214](https://github.com/jericbas/why-override/commit/61fb2148b2074e57bf7ed529bcd4d2b7027c78a8)), closes [#39](https://github.com/jericbas/why-override/issues/39)

## [1.1.0](https://github.com/jericbas/why-override/compare/v1.0.0...v1.1.0) (2026-10-22)


### Features

* **cli:** add interactive refresh package selection and enforce 200-line limit ([9838755](https://github.com/jericbas/why-override/commit/9838755840d7b48ec152a1091e7b99b9fb08e878))
* **cli:** add interactive refresh selection and enforce max lines rule ([e4ccdcd](https://github.com/jericbas/why-override/commit/e4ccdcda6b4154cc771ffccfb5b11f2feec59e82))
* **cli:** highlight selector with color and display manual edit note after editing ([49cefe3](https://github.com/jericbas/why-override/commit/49cefe3351fcf5bc5fc3f61a4a386606f17236e2))
* **cli:** reset prompt timer on input with debounce and allow selecting existing reasons ([aa4b50f](https://github.com/jericbas/why-override/commit/aa4b50fc86fbc26f6a9bbc86db4ebff89fdc8c1c))
* **cli:** reset prompt timer on input with debounce and allow selecting existing reasons ([5b80013](https://github.com/jericbas/why-override/commit/5b800135017589aa4a4422341751574fc494ffbc))

## 1.0.0 (2026-10-21)


### Features

* **cli:** add --reenter flag and refresh --all command ([f5f3290](https://github.com/jericbas/why-override/commit/f5f3290660bc106f26bb862b2f947d119924a86e))
* **cli:** add --reenter flag and refresh --all command ([d166a99](https://github.com/jericbas/why-override/commit/d166a99d7eee6160928a24a20d726d7000fe7bec))
* **cli:** display override table with color and countdown interactive prompt ([b4fe903](https://github.com/jericbas/why-override/commit/b4fe9039706bf902a37620b65930fdf16bd93822))
* **cli:** display override table with color and countdown interactive prompt ([5255c74](https://github.com/jericbas/why-override/commit/5255c741d69ca1c84ec2238f9fad7c3b8214115c))
* **cli:** rename reason store to .override-reasons.jsonc with legacy fallback ([5150052](https://github.com/jericbas/why-override/commit/515005203bbc4eae0005e144cb1e7ff09900229a))
* complete override reason enforcement ([a0fd616](https://github.com/jericbas/why-override/commit/a0fd616f00912e637c83b8c0e788b1b176110c21))
* **diagnostics:** warn on aged and invalid override reasons ([db0f3d0](https://github.com/jericbas/why-override/commit/db0f3d071a07fdee15671a32b75ad7d052fd9beb))
* **prompt:** save undocumented override reasons ([ca9ce6c](https://github.com/jericbas/why-override/commit/ca9ce6c69f08e4b3c8f66099611ef6d07837e654))
* **refresh:** update saved override rationale ([b0091e7](https://github.com/jericbas/why-override/commit/b0091e7611d649888df120dcebcc0b64d2b5c8b8))
* release initial why-override CLI and workspace ([9ae4338](https://github.com/jericbas/why-override/commit/9ae4338c39d397de37cca8abd60ee6bc3b17d191))
* **selectors:** match exact nested override paths ([9347ea3](https://github.com/jericbas/why-override/commit/9347ea38853efe4d7606ef246cc82323246eb323))
* **timeout:** bound interactive override prompts ([9fd4a25](https://github.com/jericbas/why-override/commit/9fd4a255d4ff1c8b75ebc3247a353f06ea31c390))


### Bug Fixes

* **cli:** handle missing reason store, nested install paths, and refresh edge cases ([429273c](https://github.com/jericbas/why-override/commit/429273ce7690f699bd23d270efef313aa2a70852))
* **cli:** handle missing reason store, nested install paths, and refresh edge cases ([b14d036](https://github.com/jericbas/why-override/commit/b14d036f8bd96a8477a8d97c0a04171ab3f03fcc))
