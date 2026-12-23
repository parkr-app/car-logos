# Add or fix a car logo

You need Node.js 20 or newer. One command does the resizing, cleaning, contour and metadata.

## Add a missing brand

1. Fork and clone the repository, then install:

   ```sh
   npm install --ignore-scripts
   ```

2. Find the logo. In order of preference: the brand's press or media page, [Wikimedia Commons](https://commons.wikimedia.org), another source you can link to. A real SVG is best. A transparent PNG of 512 px or larger also works.

3. Add it:

   ```sh
   npm run add -- "Rimac" --svg ~/Downloads/rimac.svg --source https://www.rimac-automobili.com/media --country HR
   ```

   This trims the logo, centres it on the 512 × 512 square, draws the black and white contour and updates `brands.json`.

4. Look at `logos/color/rimac.svg` and `logos/mono/rimac.svg`. If the contour lost parts of the logo, run the command again with another tracing mode, or bring your own contour:

   | Option | Use it when |
   | --- | --- |
   | `--trace auto` | Default. Dark parts become ink |
   | `--trace light` | Pale or colourful parts went missing |
   | `--trace dark` | The logo has black line art on strong colours, like Abarth |
   | `--trace silhouette` | The logo is chrome or has gradients, and its holes are transparent |
   | `--mono contour.svg` | You have a proper one-colour version |
   | `--trace off` | None of them look right. The brand then ships in colour only |

5. Check and open a pull request:

   ```sh
   npm run build && npm test
   ```

## Improve an existing brand

Run the same command with the same name. For example, replace a bitmap with a vector:

```sh
npm run add -- "NIO" --svg nio.svg --source https://www.nio.com/media
```

Most brands have a colour logo only as PNG and WebP. Turning one into a colour SVG is the most useful thing you can do.

## Make a small version

Very detailed logos turn muddy at 48 px and below. [`logos/small.json`](logos/small.json) holds a short recipe for each one, and the build draws the small version from the normal logo. All numbers are in units of the 512 × 512 square.

| Key | What it does |
| --- | --- |
| `clip` | SVG shapes to keep. Everything outside is cut away, and the rest is enlarged to fill the square |
| `color`, `mono` | SVG shapes drawn on top of the colour logo and the contour, for example to cover tiny text |
| `close` | Fills gaps narrower than twice this number, such as wing feathers |
| `protect` | SVG shapes that `close` leaves alone |
| `thicken`, `open` | Makes lines, or the gaps between them, wider on each side |
| `despeckle` | Removes spots smaller than this area |
| `tint` | For one-colour logos: use the simplified contour in this colour as the colour version |

Only simplify. The logo must still be recognisable as the same logo, so do not remove its main shape or letter. Compare both at 32 px before you open a pull request.

## Wanted

**Missing brands**, where we found no usable image: Brooke, Elva, Mastretta, MEV, Omoda, SEV, Singer, Ultima, ZAP.

**Missing contours**: Aurus, Berkeley, BharatBenz, Borgward, Dartz, DeSoto, Elfin, Englon, Franklin, Gumpert, Haval, HSV, IC Bus, International, Italdesign, JAC, Kaiser, Keating, Lister, Lobini, Mazzanti, Toyota Crown, Tucker, Venturi, Wartburg.

**Cleaner artwork**, where we only have a cut-out photo of a badge: Berkeley, Cisitalia, OSCA, Venturi.

**Missing colour SVG**: run `npx car-logos list` and pick any brand without `svg`.

## Rules

- Use the brand's current logo, or the last one if the brand no longer exists.
- Do not redesign, recolour or combine logos. Leave out slogans.
- Emblem only. If the brand has an emblem, leave out the name next to it. Text that is part of the emblem stays, and brands that only have a wordmark keep it.
- Slugs and font codepoints never change, because people link to them.
- No bitmaps inside SVG files.
- Never edit `dist`, it is generated.

## Releasing

For maintainers. GitHub Actions does the build, the tests, the GitHub release and the npm publish:

```sh
npm version minor
git push --follow-tags
```
