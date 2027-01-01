# CNIT Solutions website

A static site with no build step. The 3D scene uses JavaScript modules, so serve the folder instead of opening the file directly:

    python3 -m http.server 8000

- `config.js`: company name, logo, contact details and featured program. Fill these in before going live; the enquiry form opens an email to this address.
- `index.html`: all page text, trainings and solutions.
- `assets/world.js`: the 3D journey (three.js). `assets/main.js`: scrolling, finder, terminal and form.
- `assets/vendor/`: three.js 0.180.0 (MIT). `assets/fonts/`: Archivo (SIL Open Font License).

Without WebGL the journey is shown as plain text. Visitors who prefer reduced motion get still scenes. Any static host works; all paths are relative.
