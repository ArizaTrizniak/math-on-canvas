'use client'

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { track } from '@/common/analytics/track'

/** Same breakpoint as the one-column layout in LandingPoster.css. */
const PHONE = '(max-width: 720px)'
const cover = (version: 'wide' | 'vertical') => `/images/poster-from-sheets-${version}.webp`

interface PosterVideoProps {
    label: string
    playLabel: string
}

/** The cover of the video. The video itself (3 MB) loads only after a click. */
export function PosterVideo({ label, playLabel }: PosterVideoProps) {
    const videoRef = useRef<HTMLVideoElement>(null)
    const [version, setVersion] = useState<'wide' | 'vertical' | null>(null)

    const start = () => {
        // Safari on iPhone plays sound only when play() is called inside the click itself.
        flushSync(() => setVersion(window.matchMedia(PHONE).matches ? 'vertical' : 'wide'))
        track({ name: 'video_play', location: 'poster' })
        videoRef.current?.focus()
        // Refused by the browser: the controls stay, the person can press play there.
        videoRef.current?.play().catch(() => {})
    }

    if (version) {
        return (
            <video
                ref={videoRef}
                className={`landing__poster-video landing__poster-video--${version}`}
                src={`/videos/poster-from-sheets-${version}.mp4`}
                poster={cover(version)}
                aria-label={label}
                controls
                playsInline
            />
        )
    }

    return (
        <button type="button" className="landing__poster-play" aria-label={`${playLabel}: ${label}`} onClick={start}>
            <span className="landing__poster-cover">
                <picture>
                    <source media={PHONE} srcSet={cover('vertical')} width={720} height={1280} />
                    <img src={cover('wide')} alt="" width={1280} height={720} loading="lazy" decoding="async" />
                </picture>
                <svg className="landing__poster-play-icon" viewBox="0 0 56 56" aria-hidden="true">
                    <circle cx="28" cy="28" r="28" />
                    <path d="M22 17.5v21a1.5 1.5 0 0 0 2.3 1.27l16.5-10.5a1.5 1.5 0 0 0 0-2.54L24.3 16.23A1.5 1.5 0 0 0 22 17.5Z" fill="white" />
                </svg>
            </span>
            <span className="landing__poster-play-label">{playLabel}</span>
        </button>
    )
}
