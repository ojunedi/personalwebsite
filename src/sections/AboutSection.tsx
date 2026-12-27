import type { ReactNode } from 'react'
import FadeIn from '../components/shared/FadeIn'
// Your "Currently Reading" shelf on Fable, pulled in at build time by
// scripts/fetch-fable-reading.mjs. Update the shelf on Fable, not this file.
import READING from '../data/reading.json'

const NOW: { label: string; value: ReactNode }[] = [
  { label: 'Role', value: 'Forward Deployed Engineer at Accenture' },
  { label: 'Based', value: 'Chicago, IL' },
  { label: 'Building', value: 'Agentic systems, ML tooling, internal infra' },
  {
    label: 'Reading',
    value: READING.map((book) => (
      <span key={book.title} className="block [&+&]:mt-1">
        <span className="serif-italic">{book.title}</span>
        {' '}<span className="text-ink-soft whitespace-nowrap">— {book.author}</span>
      </span>
    )),
  },
]

export default function AboutSection() {
  return (
    <section id="about" className="max-w-[860px] mx-auto py-20 md:py-28 border-t rule">
      <FadeIn y={20}>
        <p
          className="font-mono-ui uppercase tracking-[0.22em] text-ink-mute mb-10 md:mb-14 text-label"
        >
          §1 — On record
        </p>
      </FadeIn>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-y-10 md:gap-x-10">
        <div className="md:col-span-7">
          <FadeIn delay={0.05} y={20}>
            <h2
              className="font-serif font-light leading-[1.15] tracking-[-0.01em] text-ink text-statement"
            >
              I&apos;m drawn to{' '}
              <span className="serif-italic">hard</span> problems
              sitting at the intersection of math and computer science
            </h2>
          </FadeIn>

          <FadeIn delay={0.18} y={18}>
            <p
              className="mt-8 md:mt-10 font-serif text-ink-soft leading-[1.6] max-w-[560px] text-body"
            >
              Over the last few years I&apos;ve shipped software across ML,
              full-stack, and systems.
            </p>
          </FadeIn>
        </div>

        <div className="md:col-span-5 md:pt-2">
          <FadeIn delay={0.2} y={16}>
            <figure className="mb-8 md:mb-10">
              <img
                src="/headshot.jpg"
                alt="Omer Junedi"
                className="block w-[180px] h-[180px] object-cover grayscale"
                style={{ border: '1px solid var(--rule)' }}
              />
              <figcaption
                className="mt-2 font-mono-ui uppercase tracking-[0.18em] text-ink-mute text-label-sm"
              >
                Fig. 1 — The author
              </figcaption>
            </figure>
          </FadeIn>

          <FadeIn delay={0.25} y={16}>
            <p
              className="font-mono-ui uppercase tracking-[0.22em] text-ink-mute mb-5 text-label-sm"
            >
              Now
            </p>
            <dl className="flex flex-col">
              {NOW.map((row, i) => (
                <div
                  key={row.label}
                  className={`flex justify-between gap-6 py-2.5 ${i === 0 ? '' : 'border-t rule'}`}
                >
                  <dt
                    className="font-mono-ui uppercase tracking-[0.18em] text-ink-mute shrink-0 text-label-sm"
                  >
                    {row.label}
                  </dt>
                  <dd
                    className="font-serif text-ink text-right text-small leading-[1.4]"
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </FadeIn>
        </div>
      </div>
    </section>
  )
}
