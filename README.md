<p align="center">
  <img src="docs/media/logo.svg" width="80" alt="Tabline logo">
</p>

<h1 align="center">Tabline</h1>

<p align="center">
  <b>Close your tabs, keep your reading</b><br>
  a local-first reading queue for links and RSS feeds, with automatic topics, keyboard triage and a daily digest.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-E2B858?style=for-the-badge" alt="License MIT"></a>
  <img src="https://img.shields.io/badge/Node.js-20%2B-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20 or newer">
  <img src="https://img.shields.io/badge/Frontend-Vanilla_JS-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="Vanilla JavaScript">
  <img src="https://img.shields.io/badge/Dependencies-0-18212A?style=for-the-badge" alt="Zero dependencies">
  <img src="https://img.shields.io/badge/Data-Stays_local-2F3C49?style=for-the-badge" alt="Data stays local">
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> ·
  <a href="#features">Features</a> ·
  <a href="#how-to-use-it">Usage</a> ·
  <a href="#local-ai-assist">Local AI</a> ·
  <a href="#project-layout">Layout</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="docs/screenshots/hero.png" width="880" alt="Tabline with the reading queue on the left and an article open in the reader">
</p>

Tabline is for the articles, changelogs and blog posts that pile up in browser tabs. Paste a link or an
RSS feed, read the clean text in the app, and decide what to do with it: save it, archive it or move on.
Everything is stored in your browser. A tiny Node server only exists to fetch pages that the browser
cannot fetch on its own.

## Features

### A queue you can clear in minutes

Every link becomes a row with its source, topic and reading time. The small bar on the right is the
reading time at a glance, so you can pick a five minute read or skip a twenty minute one. Inbox, Saved
and Archived keep the state of each item, and `j` and `k` move through the list.

![Reading queue](docs/screenshots/triage.png)

### Clean text, ready to read

Navigation, banners and ads are stripped and the article is shown in a calm reader with a serif body.
Duplicates are merged and tracking parameters such as `utm_*`, `fbclid` and `gclid` are removed from URLs.

### Topics without the busywork

Items are filed by deterministic rules: the feed default, then known domains, then keywords. The built-in
topics are `engineering`, `security`, `design`, `ai`, `changelogs` and `uncategorized`. You can change the
topic of any item from the reader.

### Optional local AI

Switch on **Local AI assist** and a local Ollama model labels the items that rules could not place and
writes a one or two sentence takeaway. It is off by default, runs only on your machine and falls back to
the rules when Ollama is not reachable.

![Local AI assist](docs/screenshots/local-ai.png)

### Daily digest

One screen with everything unread, grouped by topic. **Copy Markdown** puts it on your clipboard, ready
for your notes.

![Daily digest](docs/screenshots/digest.png)

### Feeds and backup

Subscribe to RSS and Atom feeds, set a default topic for each, and refresh them on demand. Feed refreshes
are throttled to one per minute. Export your whole queue to a JSON file and import it on another machine.

![Feeds and backup](docs/screenshots/feeds.png)

<details>
<summary>On a phone</summary>

![Mobile layout](docs/screenshots/mobile.png)

</details>

## Quickstart

### Prerequisites

- Node.js 20 or newer
- Optional: [Ollama](https://ollama.com) with the `llama3.2` model for the local AI mode

### Run it

```sh
git clone https://github.com/0xBrdn/Tabline.git
cd Tabline
npm start
```

Open `http://127.0.0.1:4173`. There is nothing to install: the project has no dependencies.

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `4173` | Port of the local server |
| `HOST` | `127.0.0.1` | Interface to bind. Keep it on loopback unless you add authentication |
| `OLLAMA_URL` | `http://localhost:11434` | Where the local Ollama server listens |

### Try it with sample data

```sh
npm run demo:data
```

Then open **Feeds and backup**, choose **Import JSON** and select `demo/tabline-demo.json`. You get a
filled queue with feeds, saved items and a few local summaries.

### Tests

```sh
npm test
```

## How to use it

1. **Add a link.** Press `/`, paste an article URL and press Enter. The page is fetched, cleaned and
   added to the Inbox.
2. **Add a feed.** Paste an RSS or Atom URL the same way. Tabline subscribes and pulls the latest
   entries. If you paste an article from a site that advertises a feed, it tells you.
3. **Triage.** Move with `j` and `k`, open an item with `Enter`, then `s` to save it or `e` to archive it.
4. **Filter.** Click a topic on the left to narrow the queue, and switch between Inbox, Saved and
   Archived.
5. **Wrap up.** Open the **Daily digest**, copy it as Markdown and paste it where you keep your notes.

| Key | Action |
| :--- | :--- |
| `/` | Focus the URL field |
| `j` / `k` or arrows | Move down and up |
| `Enter` | Open the item in the reader |
| `s` | Save the item |
| `e` | Archive the item |
| `o` | Open the original page |
| `Esc` | Close the reader or a dialog |

## Local AI assist

1. Install Ollama and pull the model: `ollama pull llama3.2`.
2. Start Tabline and flip **Local AI assist** in the left column.
3. The status line under the switch shows whether Ollama answered.

Only unclassified or newly fetched items are processed. Results use a strict JSON schema, are cached per
content hash so an item is never processed twice, and fall back silently to the rules when Ollama is
offline or slow. The browser never talks to Ollama directly: requests go through the local server.

## Architecture

```text
+---------------------------+       +------------------------------+
|        Browser UI         |       |        Local server          |
|  vanilla JS, no framework |       |  node server/index.mjs       |
|                           |       |                              |
|  ingest -> extract        |  GET  |  /api/fetch    page proxy    |
|  classify (rules)         +------>+  /api/ai/health              |
|  store + localStorage     |  POST |  /api/ai/generate  -> Ollama |
|  reader, digest, feeds    |       |  static files from public/   |
+---------------------------+       +------------------------------+
```

The server rejects loopback and private addresses, limits responses to 2 MB and times out after 8 seconds.

## Project layout

| Path | Contents |
| :--- | :--- |
| `server/` | Static server, fetch proxy and Ollama proxy |
| `public/index.html`, `public/styles.css` | Interface shell and theme |
| `public/src/main.js` | Wiring between the store, services and views |
| `public/src/ingest/` | Link and feed ingestion, refresh throttling |
| `public/src/extract/` | HTML readability, feed parsing, text helpers, feed discovery |
| `public/src/triage/` | Rule-based topic classifier |
| `public/src/ai/` | Ollama adapter and enrichment queue |
| `public/src/store/` | State, selectors, schema and persistence |
| `public/src/ui/` | Reader, digest and feeds dialogs, icons, keyboard, toasts |
| `demo/` | Sample data generator |
| `tests/` | Unit tests for the core logic |

## Contributing

Issues and pull requests are welcome. Keep the project dependency-free, keep each change small and run
`npm test` before opening a pull request.

## License

Tabline is released under the [MIT License](LICENSE).
