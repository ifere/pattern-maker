# Pattern Maker

A Mac app that turns an outfit photo and your measurements into a printable sewing pattern.

## Install

1. Open **Releases** on this page and download the newest file ending in `.dmg`.
2. Open it and drag **Pattern Maker** into **Applications**.
3. Open Pattern Maker. The Mac will block it the first time, because the app has no paid Apple certificate.
4. Go to **System Settings > Privacy & Security**, scroll down to Security and press **Open Anyway**. You do this once.

## Match a picture

Open **Settings** in the app and paste your own Anthropic API key. Set a monthly spending limit on it at platform.claude.com. The key stays in a file on your Mac. Never put a key in this repository.

## Updates

The app looks for a new release when it opens. Press **Quit and relaunch** and it downloads, checks and swaps itself, then opens again. Your saved patterns are kept.

## How it is built

A push to `main` runs the tests in `test/`, builds the app, installs it from its own DMG, tries it, and publishes a release. See `.github/workflows/build.yml`. To run it from the code: `npm install`, then `npm start`.
