# utkarshkherwal.github.io

Portfolio website of Utkarsh Kherwal. Plain HTML, CSS and JavaScript, with no build step.

- `site/index.html`: all the text and sections
- `site/style.css`: colours, layout and the day and dusk themes
- `site/script.js`: theme switch, project pop-outs, spending illustration, scroll animations and the walking mini (its drawing code is in `index.html`, so the loading screen can use it)
- `site/images/`: photographs

## Publishing

Every push to `main` publishes the `site` folder through `.github/workflows/publish.yml`.
One-time setup: in the repository's Settings, open Pages and set Source to "GitHub Actions".

This repository is public. Keep unpublished reports and any document with a phone number out of it.
