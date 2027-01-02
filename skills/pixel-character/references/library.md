# Adding a character to Jeff FX

**English** | [中文](library_CN.md)

Only finished data goes into the library. Pictures, tables and previews stay outside the repository.

1. **`src/figures/`**: `<id>_art.js`, `<id>_<size>_moves.js` and `<id>_actions.js` from `art.mjs`, `moves.mjs` and `actions.mjs`; `<id>.js` modelled on
   `lili.js`, with the setup from `role.mjs`; then register the character in `index.js`.
2. **`src/schema/figure.js`**: add it to `figure`, new actions to `action`, and a `<material>_hue` for each material that can be recolored. The labels are
   written for a mage so far (staff, gem, robe): make them general, and show a hue only for characters that have the material, with
   `show_if: ["figure", [...]]`.
3. **`src/presets/figures.js`**: builds presets for Lili only so far. Turn `SIZES`, `ACTIONS` and the texts into one entry per character. Each preset needs
   `character`, `action`, `action_name`, `round` and `step`; each character in `CHARACTERS` needs `card_box` (the room all its actions take, see `box()` in
   `scripts/lib.mjs`), `room_scale` and, if wanted, `open_zoom`.
4. **`tools/golden.json`**: run `node tools/check.mjs` first, then with `--update`. The diff may only add lines.
5. **Documentation** in both languages: README (numbers, table, ids, news), CHANGELOG, NOTICE (where the design comes from), version, and
   `node tools/readme_media.mjs figures`.

The showcase needs no changes: it builds one card per character from `CHARACTERS`, plays all actions in the training room and moves the floor by `step`.

Before a pull request:

```bash
node tools/check.mjs
node tools/build_site.mjs
```

Compare the library's frames with those of the character's folder, they must be identical. Move every parameter to both ends and look for clipped
frames. Then open the showcase on a wide and a narrow screen, in both languages, with the console open.
