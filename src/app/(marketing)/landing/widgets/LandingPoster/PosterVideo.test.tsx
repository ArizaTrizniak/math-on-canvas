// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const track = vi.hoisted(() => vi.fn())
vi.mock('@/common/analytics/track', () => ({ track }))

import { PosterVideo } from './PosterVideo'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('PosterVideo', () => {
    let root: Root
    let host: HTMLElement
    const play = vi.fn()

    beforeEach(() => {
        track.mockClear()
        play.mockReset().mockResolvedValue(undefined)
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
        host = document.body.appendChild(document.createElement('div'))
        root = createRoot(host)
        act(() => root.render(<PosterVideo label="How it works" playLabel="Watch" />))
    })

    afterEach(() => {
        act(() => root.unmount())
        host.remove()
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    const start = (isPhone: boolean) => {
        vi.stubGlobal('matchMedia', () => ({ matches: isPhone }))
        act(() => host.querySelector('button')!.click())
        return host.querySelector('video')!
    }

    it.each([[false, 'wide'], [true, 'vertical']])('a click plays the video (phone: %s, %s)', (isPhone, version) => {
        const video = start(isPhone)
        expect(video.getAttribute('src')).toBe(`/videos/poster-from-sheets-${version}.mp4`)
        expect(play).toHaveBeenCalledTimes(1)
        expect(host.querySelector('button')).toBeNull()
        expect(document.activeElement).toBe(video)
        expect(track).toHaveBeenCalledExactlyOnceWith({ name: 'video_play', location: 'poster' })
    })

    it('keeps the player when the browser refuses to start the video', async () => {
        play.mockRejectedValue(new DOMException('blocked', 'NotAllowedError'))
        const video = start(false)
        await act(async () => {})
        expect(host.contains(video)).toBe(true)
        expect(video.controls).toBe(true)
    })
})
