# Font licenses

The `.woff2` files in this folder are unmodified Latin subsets from Google Fonts, bundled so renders never need the network:

| Family | Upstream |
|---|---|
| Fraunces | https://github.com/undercasetype/Fraunces |
| Outfit | https://github.com/Outfitio/Outfit-Fonts |
| Newsreader | https://github.com/productiontype/Newsreader |
| DM Sans | https://github.com/googlefonts/dm-fonts |
| JetBrains Mono | https://github.com/JetBrains/JetBrainsMono |
| Caveat | https://github.com/googlefonts/caveat |

Each is licensed under the SIL Open Font License, Version 1.1, by its copyright holders. The full license text is at https://openfontlicense.org. The fonts are not covered by this repository's MIT license.

`npm run fonts` (in `engine/`) re-downloads the same files with `@remotion/google-fonts` and rewrites `manifest.json`.
