# Sand editor

A web editor for sand table designs. Draw, add shapes, import SVG files, pictures and `.thr` files, watch a simulation, then download a `.thr` file and upload it on the table's page.

There are two copies, built from the same source:

| Copy | Where | Difference |
|---|---|---|
| Website | [pedram.online/sand](https://pedram.online/sand/), from `dist/index.html`, made by `npm run build` here | Download the `.thr` file and upload it to the table |
| The table | `http://sandroid.local/editor`, part of the firmware | Also has **Save to table** and **Draw in sand** |

**Save to table** keeps the design in the table's list under a name you choose. **Draw in sand** saves the design on the table as “From editor” (replacing the last one), starts drawing and opens the table's page.

## Made for sand

- **Grooves have a width.** Set it under **Sand**. The simulation draws it, and lines that are too close together turn orange. 4 mm is a guess until it is measured on a finished table.
- **The ball can't be lifted.** Ways between shapes go over lines that are there anyway, or along the edge.
- **The line can start and end in the centre or on the edge.** That is where the ball is after clearing the sand, so its way to the start doesn't show.
- **Patterns** are single lines without breaks, and **Text** uses letters made of single lines.

The website copy is one static file. Put it on any web server. It needs no backend, and imported files stay in the browser.

To show it inside another page:

```html
<iframe src="/sand-editor/index.html" style="width:100%;height:85vh;border:0" allow="fullscreen" allowfullscreen></iframe>
```

If you add a `sandbox` attribute to the iframe, it needs `allow-scripts allow-same-origin allow-downloads allow-modals`.

## Changing it

The source is in `src/`. It shares the pattern, SVG and arm geometry code with the table's page in `../web/src`, so both read files the same way.

Run `npm --prefix ../web ci` once, then:

```bash
npm run build
```

```bash
npm test
```
