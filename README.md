# CNIT Solutions website

A static site with no build step. Open `index.html` in a browser, or serve the folder:

    python3 -m http.server 8000

- `config.js`: email, phone, WhatsApp and location. Fill these in before going live; the enquiry form opens an email to this address.
- `index.html`: all page text, including each training's syllabus.
- `assets/`: styles, script, icon and the self-hosted Overpass font (SIL Open Font License).

Any static host works, including GitHub Pages and Vercel. All paths are relative.
