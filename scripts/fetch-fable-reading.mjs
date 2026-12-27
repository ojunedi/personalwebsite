// Pulls your "Currently Reading" shelf from Fable and saves it to
// src/data/reading.json, which the About section's "Reading" row displays.
//
// Runs automatically before every build (`npm run build`), and the deploy
// workflow rebuilds daily, so changes on Fable show up within a day.
// Run it by hand with:  npm run fetch:reading
//
// If Fable can't be reached or returns something unexpected, the existing
// reading.json is left alone, so the site keeps the last good list and the
// build never fails because of Fable.
import { readFile, writeFile } from 'node:fs/promises'

const FABLE_USER_ID = '2b250b46-c535-48a5-a562-b4577aaa46a8' // Omer Junedi on fable.co
const API = 'https://api.fable.co/api'
const OUT = new URL('../src/data/reading.json', import.meta.url)

async function get(path) {
  const res = await fetch(`${API}${path}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'omerjunedi.com reading-list' },
    redirect: 'follow',
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${path}`)
  return res.json()
}

async function fetchCurrentlyReading() {
  // Find the built-in "Currently Reading" shelf rather than hard-coding its id.
  const lists = await get(`/v2/users/${FABLE_USER_ID}/book_lists/`)
  const shelves = Array.isArray(lists) ? lists : lists.results ?? []
  const shelf = shelves.find((l) => l.system_type === 'current_reading')
  if (!shelf) throw new Error('no "Currently Reading" shelf found')

  const books = []
  let page = `/v2/users/${FABLE_USER_ID}/book_lists/${shelf.id}/books/`
  while (page) {
    const data = await get(page)
    for (const { book } of data.results ?? []) {
      if (!book?.title) continue
      books.push({
        title: book.title,
        author: (book.authors ?? []).map((a) => a.name).filter(Boolean).join(', '),
      })
    }
    // `next` is a full URL; keep only the part after /api
    page = data.next ? data.next.slice(data.next.indexOf('/api') + 4) : null
  }
  return books
}

try {
  const books = await fetchCurrentlyReading()
  const json = JSON.stringify(books, null, 2) + '\n'
  const previous = await readFile(OUT, 'utf8').catch(() => '')
  if (json !== previous) await writeFile(OUT, json)
  console.log(`[fable] Currently Reading: ${books.map((b) => b.title).join(' · ') || '(empty)'}`)
} catch (err) {
  console.warn(`[fable] Could not update reading list, keeping the saved one. ${err.message}`)
}
