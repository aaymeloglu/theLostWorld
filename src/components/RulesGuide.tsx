import { useId, useRef, useState } from 'react'
import { RULES_TOPICS } from './rulesContent'
import styles from './RulesGuide.module.css'

interface RulesGuideProps {
  label?: string
  className?: string
}

/** Native modal keeps keyboard focus in the guide and restores it on dismissal. */
export function RulesGuide({ label = 'Rules', className }: RulesGuideProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const contentRef = useRef<HTMLElement>(null)
  const [topicIndex, setTopicIndex] = useState(0)
  const id = useId()
  const topic = RULES_TOPICS[topicIndex]

  return (
    <>
      <button
        className={className}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={`${id}-title`}
      >
        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>The expedition field guide</p>
            <h2 id={`${id}-title`}>Rules of the Lost World</h2>
          </div>
          <button
            className={styles.closeButton}
            onClick={() => dialogRef.current?.close()}
            aria-label="Close rules"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className={styles.body}>
          <nav className={styles.navigation} aria-label="Rules topics">
            {RULES_TOPICS.map((entry, index) => (
              <button
                key={entry.title}
                className={`${styles.topicButton} ${index === topicIndex ? styles.active : ''}`}
                aria-current={index === topicIndex ? 'true' : undefined}
                aria-controls={`${id}-content`}
                onClick={() => {
                  setTopicIndex(index)
                  if (contentRef.current) contentRef.current.scrollTop = 0
                }}
              >
                <span className={styles.topicNumber} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                {entry.title}
              </button>
            ))}
          </nav>
          <section
            ref={contentRef}
            id={`${id}-content`}
            className={styles.content}
            aria-labelledby={`${id}-topic`}
            tabIndex={0}
          >
            <p className={styles.eyebrow}>Field notes · {String(topicIndex + 1).padStart(2, '0')}</p>
            <h3 id={`${id}-topic`}>{topic.title}</h3>
            {topic.content}
          </section>
        </div>
        <footer className={styles.footer}>
          A playing guide to the 1987 Avalon Hill game.
          <span>Press Esc to return.</span>
        </footer>
      </dialog>
    </>
  )
}
