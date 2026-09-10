import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './CardArtThumbnail.module.css'

const PREVIEW_MAX_WIDTH = 256
const PREVIEW_ASPECT_RATIO = 2 / 3
const VIEWPORT_GAP = 12

interface PreviewPosition {
  left: number
  top: number
  width: number
}

interface CardArtThumbnailProps {
  src: string
  alt: string
}

export function CardArtThumbnail({ src, alt }: CardArtThumbnailProps) {
  const thumbnailRef = useRef<HTMLImageElement>(null)
  const tooltipId = useId()
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const [position, setPosition] = useState<PreviewPosition>({ left: 0, top: 0, width: 0 })
  const isPreviewVisible = isHovered || isFocused

  const updatePosition = useCallback(() => {
    const thumbnail = thumbnailRef.current
    if (!thumbnail) return

    const rect = thumbnail.getBoundingClientRect()
    const availableWidth = Math.max(0, window.innerWidth - VIEWPORT_GAP * 2)
    const availableHeight = Math.max(0, window.innerHeight - VIEWPORT_GAP * 2)
    const width = Math.min(
      PREVIEW_MAX_WIDTH,
      availableWidth,
      availableHeight * PREVIEW_ASPECT_RATIO,
    )
    const height = width / PREVIEW_ASPECT_RATIO

    let left = rect.right + VIEWPORT_GAP
    if (left + width > window.innerWidth - VIEWPORT_GAP) {
      left = rect.left - VIEWPORT_GAP - width
    }
    left = Math.max(VIEWPORT_GAP, Math.min(left, window.innerWidth - VIEWPORT_GAP - width))

    const centeredTop = rect.top + rect.height / 2 - height / 2
    const top = Math.max(
      VIEWPORT_GAP,
      Math.min(centeredTop, window.innerHeight - VIEWPORT_GAP - height),
    )

    setPosition({ left, top, width })
  }, [])

  useEffect(() => {
    if (!isPreviewVisible) return

    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [isPreviewVisible, updatePosition])

  return (
    <>
      <img
        ref={thumbnailRef}
        className={styles.thumbnail}
        src={src}
        alt={alt}
        loading="lazy"
        tabIndex={0}
        title="Hover or focus to enlarge"
        aria-describedby={isPreviewVisible ? tooltipId : undefined}
        onMouseEnter={() => {
          updatePosition()
          setIsHovered(true)
        }}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => {
          updatePosition()
          setIsFocused(true)
        }}
        onBlur={() => setIsFocused(false)}
      />
      {isPreviewVisible && createPortal(
        <div
          id={tooltipId}
          className={styles.preview}
          role="tooltip"
          style={position}
        >
          <span className={styles.visuallyHidden}>Larger preview of {alt}</span>
          <img className={styles.previewImage} src={src} alt="" />
        </div>,
        document.body,
      )}
    </>
  )
}
